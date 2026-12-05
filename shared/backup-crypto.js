// Blue Cranes Online – backup encryption (Stage 1 specification v3.6, section 1 "Encryption method").
// Browser Web Crypto only, no extra library. The same file is used by Admin and by tools/open-backup.html.
//
//  File contents   AES-256-GCM, 96-bit nonce, 128-bit tag, a new random 256-bit key for every file
//  Pieces          4 MiB; nonce = 7-byte random prefix + 4-byte piece number + 1-byte last-piece mark (STREAM);
//                  additional data (AAD) of every piece = the whole 552-byte header
//  File key lock   RSA-OAEP 4096, public exponent 65537, SHA-256, MGF1-SHA-256, empty label (512 bytes)
//  Password        PBKDF2-HMAC-SHA-256, 600 000 iterations, 16-byte salt -> AES-256-GCM key (password: NFC, UTF-8, not trimmed)
//  Recovery code   24 BIP-39 English words = 256 bits + 8-bit checksum; HKDF-SHA-256(entropy, 16-byte salt,
//                  "BCO backup recovery v1", 32 bytes) -> AES-256-GCM key. The BIP-39 "seed" step is NOT used.
//  Private key     locked twice, separately (password copy, recovery copy), AES-256-GCM, 12-byte random nonce,
//                  AAD = "BCOKEY1" + key ID (4 bytes) + "PW" | "RC"
//  Key ID          first 4 bytes of SHA-256(public key SPKI DER), shown as BK-XXXX-XXXX
//  All numbers big-endian, all text UTF-8.
(function (G) {
  'use strict';
  const C = (G.crypto && G.crypto.subtle) ? G.crypto : null;
  const S = C && C.subtle;
  const MIB = 4194304, HDR = 552, TAG = 16, WRAPLEN = 512, PBKDF2_ITER = 600000;
  const MAGIC = 'BCOENC', HKDF_INFO = 'BCO backup recovery v1';
  const WORDLIST_SHA256 = '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda';
  const enc = new TextEncoder(), dec = new TextDecoder();

  const fail = (code, msg) => Object.assign(new Error(msg || code), { code });
  const need = () => { if (!S) throw fail('no-crypto', 'This browser cannot do the encryption (Web Crypto is missing).'); };
  const u8 = x => x instanceof Uint8Array ? x : new Uint8Array(x);
  const rnd = n => C.getRandomValues(new Uint8Array(n));
  const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let k = 0; a.forEach(x => { o.set(x, k); k += x.length; }); return o; };
  const ascii = s => enc.encode(s);
  const hex = b => [...u8(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
  const b64 = b => { let s = ''; const a = u8(b); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; };
  const sha256 = async b => u8(await S.digest('SHA-256', u8(b)));
  const sha256hex = async b => hex(await sha256(b));
  const be = (n, len) => { const o = new Uint8Array(len); let v = BigInt(n); for (let i = len - 1; i >= 0; i--) { o[i] = Number(v & 255n); v >>= 8n; } return o; };
  const rbe = (b, off, len) => { let v = 0n; for (let i = 0; i < len; i++) v = (v << 8n) | BigInt(b[off + i]); return v; };
  const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  // ---------- key ID ----------
  async function keyIdBytes(spki){ return (await sha256(spki)).slice(0, 4); }
  const keyIdText = b => { const h = hex(b).toUpperCase(); return 'BK-' + h.slice(0, 4) + '-' + h.slice(4, 8); };
  const keyIdFromText = t => { const m = /^BK-([0-9A-F]{4})-([0-9A-F]{4})$/.exec(String(t || '')); if (!m) throw fail('bad-key', 'Not a backup key ID'); return unhex((m[1] + m[2]).toLowerCase()); };

  // ---------- RSA-OAEP key pair ----------
  const OAEP = { name: 'RSA-OAEP', hash: 'SHA-256' };
  async function makeKeyPair(){ need();
    const kp = await S.generateKey({ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']);
    const spki = u8(await S.exportKey('spki', kp.publicKey)), pkcs8 = u8(await S.exportKey('pkcs8', kp.privateKey));
    return { spki, pkcs8 }; }
  const importPub = spki => S.importKey('spki', u8(spki), OAEP, false, ['wrapKey', 'encrypt']);
  const importPriv = pkcs8 => S.importKey('pkcs8', u8(pkcs8), OAEP, false, ['unwrapKey', 'decrypt']);

  // ---------- password and recovery code -> lock keys ----------
  async function pbkdf2Bits(pwBytes, salt, iter, lenBytes){ need(); const base = await S.importKey('raw', u8(pwBytes), 'PBKDF2', false, ['deriveBits']);
    return u8(await S.deriveBits({ name: 'PBKDF2', salt: u8(salt), iterations: iter, hash: 'SHA-256' }, base, lenBytes * 8)); }
  async function hkdfBits(ikm, salt, info, lenBytes){ need(); const base = await S.importKey('raw', u8(ikm), 'HKDF', false, ['deriveBits']);
    return u8(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: u8(salt), info: u8(info) }, base, lenBytes * 8)); }
  const passwordBytes = pw => enc.encode(String(pw).normalize('NFC'));   // NFC, UTF-8, nothing trimmed
  const aesKey = raw => S.importKey('raw', u8(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  async function passwordKey(pw, salt, iter){ return aesKey(await pbkdf2Bits(passwordBytes(pw), salt, iter || PBKDF2_ITER, 32)); }
  async function recoveryKey(entropy, salt){ return aesKey(await hkdfBits(entropy, salt, ascii(HKDF_INFO), 32)); }

  // ---------- BIP-39 English (entropy <-> 24 words) ----------
  let WORDS = null, INDEX = null;
  async function setWords(text){ const bytes = typeof text === 'string' ? enc.encode(text) : u8(text);
    if (await sha256hex(bytes) !== WORDLIST_SHA256) throw fail('wordlist', 'The recovery word list is not the official BIP-39 English list');
    WORDS = dec.decode(bytes).split('\n').map(w => w.trim()).filter(Boolean); if (WORDS.length !== 2048) throw fail('wordlist', 'Word list must have 2048 words');
    INDEX = new Map(WORDS.map((w, i) => [w, i])); return WORDS.length; }
  async function loadWords(url){ if (WORDS) return; const r = await fetch(url); if (!r.ok) throw fail('wordlist', 'Could not load the recovery word list'); await setWords(new Uint8Array(await r.arrayBuffer())); }
  const words = () => { if (!WORDS) throw fail('wordlist', 'Recovery word list not loaded'); return WORDS; };
  async function wordsFromEntropy(ent){ ent = u8(ent); if (ent.length !== 32) throw fail('bad-entropy', 'Recovery code needs 32 bytes');
    const cs = (await sha256(ent))[0]; let bits = 0n; for (const x of ent) bits = (bits << 8n) | BigInt(x); bits = (bits << 8n) | BigInt(cs);   // 264 bits
    const out = []; for (let i = 23; i >= 0; i--) out.push(words()[Number((bits >> BigInt(i * 11)) & 2047n)]); return out; }
  // step 1 normalise · 2 look up · 3 encode · 4 split · 5 validate (spec "Recovery code: from words back to the key")
  function normaliseWord(w){ return String(w == null ? '' : w).normalize('NFKD').toLowerCase().replace(/^\s+|\s+$/g, ''); }
  async function entropyFromWords(input){
    const list = Array.isArray(input) ? input.map(normaliseWord) : String(input || '').normalize('NFKD').toLowerCase().split(/\s+/).filter(Boolean);
    if (list.length !== 24) throw fail('word-count', 'The recovery code has 24 words (' + list.length + ' given)');
    let bits = 0n;
    list.forEach((w, i) => { if (!/^[a-z]+$/.test(w)) throw Object.assign(fail('bad-word', 'Word ' + (i + 1) + ' is not a recovery word'), { word: i + 1 });
      const n = (INDEX || (words(), INDEX)).get(w); if (n === undefined) throw Object.assign(fail('bad-word', 'Word ' + (i + 1) + ' is not a recovery word'), { word: i + 1 });
      bits = (bits << 11n) | BigInt(n); });
    const ent = be(bits >> 8n, 32), cs = Number(bits & 255n);
    if ((await sha256(ent))[0] !== cs) throw fail('bad-checksum', 'This recovery code is not valid');
    return ent; }
  // typing help: the first 4 letters pick the word (every English BIP-39 word has different first 4 letters)
  function completeWord(prefix){ const p = normaliseWord(prefix); if (p.length < 4) return null; const m = words().filter(w => w.startsWith(p.slice(0, 4))); return m.length === 1 && m[0].startsWith(p) ? m[0] : null; }

  // ---------- the key file ----------
  const lockAad = (kid, who) => cat(ascii('BCOKEY1'), kid, ascii(who));
  async function lockWith(key, kid, who, pkcs8){ const nonce = rnd(12);
    const wrapped = u8(await S.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: lockAad(kid, who), tagLength: 128 }, key, u8(pkcs8))); return { nonce: b64(nonce), wrapped: b64(wrapped) }; }
  async function makeKeyFile(password, entropy, opts){ need(); opts = opts || {};
    checkPassword(password, opts.ownerName);
    const kp = opts.keyPair || await makeKeyPair(), kid = await keyIdBytes(kp.spki);
    const pwSalt = rnd(16), rcSalt = rnd(16), iter = opts.iterations || PBKDF2_ITER;
    const pw = await lockWith(await passwordKey(password, pwSalt, iter), kid, 'PW', kp.pkcs8);
    const rc = await lockWith(await recoveryKey(entropy, rcSalt), kid, 'RC', kp.pkcs8);
    return { format: 'bco-backup-key', v: 1, keyId: keyIdText(kid), created: new Date().toISOString(), pub: b64(kp.spki),
      pw: Object.assign({ kdf: 'PBKDF2-HMAC-SHA-256', iterations: iter, salt: b64(pwSalt) }, pw),
      rc: Object.assign({ kdf: 'HKDF-SHA-256', info: HKDF_INFO, salt: b64(rcSalt) }, rc), tested: null }; }
  function checkKeyFile(kf){ if (!kf || kf.format !== 'bco-backup-key' || kf.v !== 1 || !kf.pub) throw fail('bad-key', 'Not a Blue Cranes backup key file'); return kf; }
  async function unlockCopy(kf, key, who){ const c = who === 'PW' ? kf.pw : kf.rc; if (!c || !c.wrapped) throw fail('no-copy', who === 'PW' ? 'This key file has no password copy' : 'This key file has no recovery copy');
    const kid = await keyIdBytes(unb64(kf.pub)); if (keyIdText(kid) !== kf.keyId) throw fail('bad-key', 'The key file is damaged (key ID)');
    let pkcs8; try { pkcs8 = await S.decrypt({ name: 'AES-GCM', iv: unb64(c.nonce), additionalData: lockAad(kid, who), tagLength: 128 }, key, unb64(c.wrapped)); }
    catch (e) { throw fail('wrong-secret', 'Wrong password or recovery code'); }
    return importPriv(pkcs8); }
  async function unlockWithPassword(kf, password){ need(); checkKeyFile(kf); return unlockCopy(kf, await passwordKey(password, unb64(kf.pw.salt), kf.pw.iterations), 'PW'); }
  async function unlockWithRecovery(kf, recovery){ need(); checkKeyFile(kf); const ent = await entropyFromWords(recovery); return unlockCopy(kf, await recoveryKey(ent, unb64(kf.rc.salt)), 'RC'); }
  // password change: only the password copy is locked again (new salt + nonce); the recovery copy is untouched
  async function changePassword(kf, oldPassword, newPassword, opts){ opts = opts || {}; checkPassword(newPassword, opts.ownerName);
    const kid = await keyIdBytes(unb64(kf.pub)), key = await passwordKey(oldPassword, unb64(kf.pw.salt), kf.pw.iterations);
    let pkcs8; try { pkcs8 = await S.decrypt({ name: 'AES-GCM', iv: unb64(kf.pw.nonce), additionalData: lockAad(kid, 'PW'), tagLength: 128 }, key, unb64(kf.pw.wrapped)); } catch (e) { throw fail('wrong-secret', 'Wrong password'); }
    const salt = rnd(16), iter = opts.iterations || kf.pw.iterations || PBKDF2_ITER;
    const pw = await lockWith(await passwordKey(newPassword, salt, iter), kid, 'PW', pkcs8);
    return Object.assign({}, kf, { pw: Object.assign({ kdf: 'PBKDF2-HMAC-SHA-256', iterations: iter, salt: b64(salt) }, pw), pwChanged: new Date().toISOString() }); }
  // the password rule (setup step 3)
  function checkPassword(pw, ownerName){ const p = String(pw == null ? '' : pw), l = p.toLowerCase().replace(/\s+/g, '');
    if (p.length < 16) throw fail('weak-password', 'The password needs at least 16 characters');
    if (/bluecranes/.test(l)) throw fail('weak-password', 'The password may not contain "Blue Cranes"');
    String(ownerName || '').toLowerCase().split(/\s+/).filter(x => x.length >= 3).forEach(n => { if (l.includes(n)) throw fail('weak-password', 'The password may not contain your name'); });
    if (/(.)\1{3,}/.test(p) || /(..+)\1{2,}/.test(l) || /0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf/.test(l)) throw fail('weak-password', 'The password may not contain a repeated pattern');
    return true; }

  // ---------- backup files ----------
  async function encryptFile(plain, keyFileOrSpki, opts){ need(); opts = opts || {}; plain = u8(plain);
    const spki = keyFileOrSpki && keyFileOrSpki.pub ? unb64(keyFileOrSpki.pub) : u8(keyFileOrSpki), kid = await keyIdBytes(spki), pub = await importPub(spki);
    const L = plain.length, N = Math.max(1, Math.ceil(L / MIB));
    if (N >= 0xFFFFFFFF) throw fail('too-big', 'File too large');
    // one key, one file: the key is made here, never saved unlocked, and forgotten when the file is finished
    const fileKey = await S.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const wrapped = u8(await S.wrapKey('raw', fileKey, pub, { name: 'RSA-OAEP' })); if (wrapped.length !== WRAPLEN) throw fail('wrap', 'Unexpected wrapped key length');
    const prefix = rnd(7), created = opts.created != null ? opts.created : Date.now();
    const header = cat(ascii(MAGIC), new Uint8Array([1]), kid, be(created, 8), be(MIB, 4), be(L, 8), be(WRAPLEN, 2), wrapped, prefix);
    if (header.length !== HDR) throw fail('header', 'Header length');
    const out = new Uint8Array(HDR + L + TAG * N); out.set(header, 0); let w = HDR;
    for (let i = 0; i < N; i++) {
      const nonce = cat(prefix, be(i, 4), new Uint8Array([i === N - 1 ? 1 : 0]));
      if (opts.audit) opts.audit({ key: hex(await sha256(u8(await S.exportKey('raw', fileKey)))), nonce: hex(nonce) });
      const ct = u8(await S.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: header, tagLength: 128 }, fileKey, plain.subarray(i * MIB, Math.min(L, (i + 1) * MIB))));
      out.set(ct, w); w += ct.length; }
    return out; }
  function readHeader(bytes){ bytes = u8(bytes); if (bytes.length < HDR) throw fail('damaged', 'This backup file is damaged or incomplete');
    const h = bytes.subarray(0, HDR);
    if (dec.decode(h.subarray(0, 6)) !== MAGIC) throw fail('not-backup', 'This is not a Blue Cranes backup file');
    if (h[6] !== 1) throw fail('damaged', 'Unknown backup file version');
    const kid = h.slice(7, 11), created = Number(rbe(h, 11, 8)), piece = Number(rbe(h, 19, 4)), L = Number(rbe(h, 23, 8)), wl = Number(rbe(h, 31, 2));
    if (piece !== MIB || wl !== WRAPLEN) throw fail('damaged', 'This backup file is damaged or incomplete');
    const N = Math.max(1, Math.ceil(L / MIB));
    return { header: h.slice(), keyId: keyIdText(kid), created, length: L, pieces: N, wrapped: h.slice(33, 33 + WRAPLEN), prefix: h.slice(545, 552) }; }
  // nothing from the file is used until every piece has passed
  async function openFile(bytes, privateKey, opts){ need(); opts = opts || {}; bytes = u8(bytes);
    const H = readHeader(bytes);
    if (opts.keyId && opts.keyId !== H.keyId) throw fail('wrong-key', 'This backup was made with key ' + H.keyId + ', not ' + opts.keyId);
    if (bytes.length !== HDR + H.length + TAG * H.pieces) throw fail('damaged', 'This backup file is damaged or incomplete');
    let fileKey; try { fileKey = await S.unwrapKey('raw', H.wrapped, privateKey, { name: 'RSA-OAEP' }, { name: 'AES-GCM' }, false, ['decrypt']); }
    catch (e) { throw fail('wrong-key', 'This backup cannot be opened with this key'); }
    const out = new Uint8Array(H.length); let r = HDR, w = 0;
    for (let i = 0; i < H.pieces; i++) {
      const plen = Math.min(MIB, H.length - i * MIB), nonce = cat(H.prefix, be(i, 4), new Uint8Array([i === H.pieces - 1 ? 1 : 0]));
      let pt; try { pt = u8(await S.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: H.header, tagLength: 128 }, fileKey, bytes.subarray(r, r + plen + TAG))); }
      catch (e) { throw fail('damaged', 'This backup file is damaged or incomplete'); }
      if (pt.length !== plen) throw fail('damaged', 'This backup file is damaged or incomplete');
      out.set(pt, w); w += plen; r += plen + TAG; }
    return out; }

  G.BCCrypto = { MIB, HDR, TAG, PBKDF2_ITER, HKDF_INFO, WORDLIST_SHA256,
    makeKeyPair, keyIdBytes, keyIdText, keyIdFromText, importPub, importPriv,
    pbkdf2Bits, hkdfBits, passwordKey, recoveryKey, passwordBytes,
    setWords, loadWords, wordsFromEntropy, entropyFromWords, normaliseWord, completeWord,
    makeKeyFile, checkKeyFile, unlockWithPassword, unlockWithRecovery, changePassword, checkPassword,
    encryptFile, readHeader, openFile,
    util: { b64, unb64, hex, unhex, sha256, sha256hex, rnd, cat, be } };
})(typeof window !== 'undefined' ? window : globalThis);
