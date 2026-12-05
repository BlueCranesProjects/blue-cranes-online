// Backup encryption (Stage 1 specification v3.6): tests E1–E8, E10, E12 and piece tests P1–P12.
// E9 (other devices) is a manual check; E11 (nothing secret left behind) is in admin-backup.test.js.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/backup-crypto.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const results = [];
  const check = (n, ok, x) => { ok ? pass++ : fail++; results.push({ n, ok }); console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + String(x).slice(0, 300) : '')); };
  const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B + 'tests/crypto/'); await p.addScriptTag({ url: B + 'shared/backup-crypto.js' });
  await p.evaluate(async u => { await BCCrypto.loadWords(u); }, B + 'shared/bip39-english.txt');
  const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/crypto', f), 'utf8'));

  // ---------------- E1: published test values ----------------
  const pb = await p.evaluate(async () => { const { pbkdf2Bits, util } = BCCrypto, t = s => new TextEncoder().encode(s);
    return [util.hex(await pbkdf2Bits(t('passwd'), t('salt'), 1, 64)), util.hex(await pbkdf2Bits(t('Password'), t('NaCl'), 80000, 64)), util.hex(await pbkdf2Bits(t('password'), t('saltsaltsaltsalt'), 600000, 32))]; });
  check('E1 PBKDF2-HMAC-SHA-256, RFC 7914 §11 vector 1 (P=passwd, S=salt, c=1, dkLen=64)', pb[0] === '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783', pb[0]);
  check('E1 PBKDF2-HMAC-SHA-256, RFC 7914 §11 vector 2 (P=Password, S=NaCl, c=80000, dkLen=64)', pb[1] === '4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56a1d425a1225833549adb841b51c9b3176a272bdebba1d078478f62b397f33c8d', pb[1]);
  check('E1 PBKDF2 at our setting (600 000 iterations) equals Python hashlib', pb[2] === '3257cf76e56a9cc4e3afa561c3fd4daa6952b61e91c4e365955121042cfb94a2', pb[2]);
  const hk = await p.evaluate(async () => { const { hkdfBits, util } = BCCrypto, h = util.unhex, r = (a, z) => { const o = []; for (let i = a; i < z; i++) o.push(i); return new Uint8Array(o); };
    return [util.hex(await hkdfBits(h('0b'.repeat(22)), h('000102030405060708090a0b0c'), h('f0f1f2f3f4f5f6f7f8f9'), 42)), util.hex(await hkdfBits(r(0, 0x50), r(0x60, 0xb0), r(0xb0, 0x100), 82)), util.hex(await hkdfBits(h('0b'.repeat(22)), new Uint8Array(0), new Uint8Array(0), 42))]; });
  check('E1 HKDF-SHA-256, RFC 5869 test case 1', hk[0] === '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865', hk[0]);
  check('E1 HKDF-SHA-256, RFC 5869 test case 2', hk[1] === 'b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c59045a99cac7827271cb41c65e590e09da3275600c2f09b8367793a9aca3db71cc30c58179ec3e87c14c01d5c1f3434f1d87', hk[1]);
  check('E1 HKDF-SHA-256, RFC 5869 test case 3', hk[2] === '8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8', hk[2]);
  const gcm = await p.evaluate(async V => { const S = crypto.subtle, h = BCCrypto.util.unhex, hx = BCCrypto.util.hex; let ok = 0, bad = [];
    for (const t of V.tests) { const k = await S.importKey('raw', h(t.key), 'AES-GCM', false, ['encrypt', 'decrypt']), prm = { name: 'AES-GCM', iv: h(t.iv), additionalData: h(t.aad), tagLength: 128 };
      if (t.result === 'valid') { const c = hx(new Uint8Array(await S.encrypt(prm, k, h(t.msg)))); let m = null; try { m = hx(new Uint8Array(await S.decrypt(prm, k, h(t.ct + t.tag)))); } catch (e) {}
        if (c === t.ct + t.tag && m === t.msg) ok++; else bad.push(t.tcId); }
      else { try { await S.decrypt(prm, k, h(t.ct + t.tag)); bad.push(t.tcId); } catch (e) { ok++; } } }
    return { ok, n: V.tests.length, bad }; }, J('aes-gcm-vectors.json'));
  check(`E1 AES-256-GCM, Wycheproof: ${gcm.n} cases with 96-bit IV and 128-bit tag (valid ones encrypt and decrypt exactly; invalid ones are refused)`, gcm.ok === gcm.n, JSON.stringify(gcm));
  const oaep = await p.evaluate(async V => { const S = crypto.subtle, h = BCCrypto.util.unhex, hx = BCCrypto.util.hex; let ok = 0, n = 0, bad = [];
    for (const g of V.groups) { const k = await S.importKey('pkcs8', h(g.privateKeyPkcs8), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      for (const t of g.tests) { n++; let m = null; try { m = hx(new Uint8Array(await S.decrypt({ name: 'RSA-OAEP', label: h(t.label) }, k, h(t.ct)))); } catch (e) {}
        if (t.result === 'valid' ? m === t.msg : m === null) ok++; else bad.push(t.tcId); } }
    return { ok, n, bad }; }, J('rsa-oaep-vectors.json'));
  check(`E1 RSA-OAEP 4096 / SHA-256 / MGF1-SHA-256, Wycheproof: ${oaep.n} decrypt cases (valid open, invalid refused)`, oaep.ok === oaep.n, JSON.stringify(oaep));
  const bv = await p.evaluate(async V => { let ok = 0; const bad = []; for (const v of V.vectors) { const w = (await BCCrypto.wordsFromEntropy(BCCrypto.util.unhex(v.entropy))).join(' '), e = BCCrypto.util.hex(await BCCrypto.entropyFromWords(v.mnemonic));
      if (w === v.mnemonic && e === v.entropy) ok++; else bad.push(v.entropy); } return { ok, n: V.vectors.length, bad }; }, J('bip39-vectors.json'));
  check(`E1 BIP-39, trezor/python-mnemonic: all ${bv.n} vectors with 32-byte entropy (entropy → words → entropy)`, bv.ok === bv.n && bv.n === 8, JSON.stringify(bv));

  // ---------------- one key pair + key file for the rest ----------------
  const PW = 'harbour lantern pebble violin', T0 = Date.now();
  const setup = await p.evaluate(async PW => { const ent = BCCrypto.util.rnd(32), words = await BCCrypto.wordsFromEntropy(ent), t = performance.now();
    const kf = await BCCrypto.makeKeyFile(PW, ent, { ownerName: 'Test Owner' }); window.KF = kf; window.WORDS = words; return { kf, words, ms: Math.round(performance.now() - t) }; }, PW);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bco-crypto-')); fs.writeFileSync(path.join(tmp, 'key.json'), JSON.stringify(setup.kf));
  check('key file: format, key ID BK-XXXX-XXXX, 600 000 PBKDF2 rounds, no password or words inside', setup.kf.format === 'bco-backup-key' && /^BK-[0-9A-F]{4}-[0-9A-F]{4}$/.test(setup.kf.keyId) && setup.kf.pw.iterations === 600000 && !JSON.stringify(setup.kf).includes('harbour') && !setup.words.some(w => JSON.stringify(setup.kf).includes('"' + w + '"')), setup.kf.keyId);
  // a plain test file: 9 MB, so it has 3 pieces
  const opened = await p.evaluate(async ([PW]) => { const plain = new Uint8Array(9 * 1048576); for (let i = 0; i < plain.length; i += 65536) crypto.getRandomValues(plain.subarray(i, i + 65536)); window.PLAIN = plain;
    const f = await BCCrypto.encryptFile(plain, KF); window.FILE = f; const want = await BCCrypto.util.sha256hex(plain);
    const a = await BCCrypto.openFile(f, await BCCrypto.unlockWithPassword(KF, PW)), c = await BCCrypto.openFile(f, await BCCrypto.unlockWithRecovery(KF, WORDS));
    return { want, pw: await BCCrypto.util.sha256hex(a), rc: await BCCrypto.util.sha256hex(c), b64: BCCrypto.util.b64(f) }; }, [PW]);
  check('E2 open with the password: contents identical (SHA-256)', opened.pw === opened.want);
  check('E3 open with the recovery code: contents identical (SHA-256)', opened.rc === opened.want);
  // ---------------- E4 independence ----------------
  const e4 = await p.evaluate(async PW => { const noPw = Object.assign({}, KF, { pw: Object.assign({}, KF.pw, { wrapped: '' }) }), noRc = Object.assign({}, KF, { rc: Object.assign({}, KF.rc, { wrapped: '' }) });
    const a = await BCCrypto.util.sha256hex(await BCCrypto.openFile(FILE, await BCCrypto.unlockWithRecovery(noPw, WORDS))), b = await BCCrypto.util.sha256hex(await BCCrypto.openFile(FILE, await BCCrypto.unlockWithPassword(noRc, PW)));
    let c = ''; try { await BCCrypto.unlockWithPassword(noPw, PW); } catch (e) { c = e.code; } return { a, b, c }; }, PW);
  check('E4 independence: password copy removed → recovery code still opens; recovery copy removed → password still opens', e4.a === opened.want && e4.b === opened.want && e4.c === 'no-copy', JSON.stringify(e4));
  // ---------------- E5 wrong inputs ----------------
  const e5 = await p.evaluate(async PW => { const out = {}; const t = async (k, f) => { try { await f(); out[k] = 'opened'; } catch (e) { out[k] = e.code; } };
    await t('pw', () => BCCrypto.unlockWithPassword(KF, PW + 'x'));
    const other = await BCCrypto.wordsFromEntropy(BCCrypto.util.rnd(32)); await t('rc', () => BCCrypto.unlockWithRecovery(KF, other));
    const kf2 = await BCCrypto.makeKeyFile('another long pass phrase here', BCCrypto.util.rnd(32)); await t('key', async () => BCCrypto.openFile(FILE, await BCCrypto.unlockWithPassword(kf2, 'another long pass phrase here')));
    await t('keyid', async () => BCCrypto.openFile(FILE, await BCCrypto.unlockWithPassword(KF, PW), { keyId: kf2.keyId })); return out; }, PW);
  check('E5 wrong password, wrong recovery code, wrong key file: all refused, nothing shown', e5.pw === 'wrong-secret' && e5.rc === 'wrong-secret' && e5.key === 'wrong-key' && e5.keyid === 'wrong-key', JSON.stringify(e5));
  // ---------------- E6 invalid recovery phrases ----------------
  const e6 = await p.evaluate(async () => { const r = {}; const code = async x => { try { await BCCrypto.unlockWithRecovery(KF, x); return 'opened'; } catch (e) { return e.code; } };
    const w = WORDS.slice(); r.unknown = await code(w.slice(0, 23).concat(['zzzzz'])); r.w23 = await code(w.slice(0, 23)); r.w25 = await code(w.concat([w[0]])); r.empty = await code(w.slice(0, 23).concat(['']));
    // a phrase whose checksum is wrong: change the last word to another word that fails the check
    const all = (await (await fetch('/shared/bip39-english.txt')).text()).split('\n').filter(Boolean); let badCs = null;
    for (const cand of all) { if (cand === w[23]) continue; try { await BCCrypto.entropyFromWords(w.slice(0, 23).concat([cand])); } catch (e) { if (e.code === 'bad-checksum') { badCs = cand; break; } } }
    r.checksum = await code(w.slice(0, 23).concat([badCs]));
    // 1 000 random one-word changes: every one refused (checksum, or wrong key at unlocking)
    const tally = { 'bad-checksum': 0, 'wrong-secret': 0, opened: 0, other: 0 };
    for (let i = 0; i < 1000; i++) { const v = w.slice(), k = Math.floor(Math.random() * 24); let n; do { n = all[Math.floor(Math.random() * 2048)]; } while (n === v[k]); v[k] = n;
      let c; try { await BCCrypto.entropyFromWords(v); c = await code(v); } catch (e) { c = e.code; } tally[c] = (tally[c] || 0) + 1; }
    r.tally = tally; r.caps = await code(w.map((x, i) => i % 2 ? ' ' + x.toUpperCase() + '  ' : x)); return r; });
  check('E6 invalid phrases refused: unknown word, 23 / 25 words, an empty box, a wrong checksum', e6.unknown === 'bad-word' && e6.w23 === 'word-count' && e6.w25 === 'word-count' && e6.empty === 'bad-word' && e6.checksum === 'bad-checksum', JSON.stringify(e6));
  check('E6 1 000 random one-word changes: none opens (refused at the checksum or at unlocking)', e6.tally.opened === 0 && e6.tally.other === 0 && e6.tally['bad-checksum'] + e6.tally['wrong-secret'] === 1000, JSON.stringify(e6.tally));
  check('E6 a valid phrase typed with capitals and extra spaces is accepted', e6.caps === 'opened', e6.caps);
  // ---------------- E7 password change ----------------
  const e7 = await p.evaluate(async PW => { const nk = await BCCrypto.changePassword(KF, PW, 'meadow copper whistle canyon'); const out = { rcSame: nk.rc.wrapped === KF.rc.wrapped && nk.rc.salt === KF.rc.salt, saltNew: nk.pw.salt !== KF.pw.salt && nk.pw.nonce !== KF.pw.nonce };
    out.newPw = await BCCrypto.util.sha256hex(await BCCrypto.openFile(FILE, await BCCrypto.unlockWithPassword(nk, 'meadow copper whistle canyon')));
    out.rc = await BCCrypto.util.sha256hex(await BCCrypto.openFile(FILE, await BCCrypto.unlockWithRecovery(nk, WORDS)));
    try { await BCCrypto.unlockWithPassword(nk, PW); out.old = 'opened'; } catch (e) { out.old = e.code; } return out; }, PW);
  check('E7 password change: old backups open with the new password and the recovery code; the old password is refused; only the password copy changed', e7.newPw === opened.want && e7.rc === opened.want && e7.old === 'wrong-secret' && e7.rcSame && e7.saltNew, JSON.stringify(e7));
  // ---------------- P1–P12 piece tests ----------------
  const P = await p.evaluate(async PW => { const priv = await BCCrypto.unlockWithPassword(KF, PW), MIB = BCCrypto.MIB, H = BCCrypto.HDR, T = BCCrypto.TAG, sh = BCCrypto.util.sha256hex;
    const tryOpen = async f => { try { await BCCrypto.openFile(f, priv); return 'opened'; } catch (e) { return e.code; } };
    const mk = n => { const a = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(a.subarray(i, Math.min(n, i + 65536))); return a; };
    const r = {};
    // P1 sizes
    r.p1 = []; for (const n of [0, 1, MIB, MIB + 1, 120 * 1048576]) { const a = mk(n), f = await BCCrypto.encryptFile(a, KF), o = await BCCrypto.openFile(f, priv); r.p1.push(n + ':' + ((await sh(o)) === (await sh(a)))); }
    const a3 = mk(3 * MIB + 100), f3 = await BCCrypto.encryptFile(a3, KF), piece = i => [H + i * (MIB + T), H + (i + 1) * (MIB + T)];
    const splice = (f, parts) => BCCrypto.util.cat(...parts.map(([s, e]) => f.slice(s, e)));
    const [p0, p1, p2] = [piece(0), piece(1), piece(2)], last = [H + 3 * (MIB + T), f3.length];
    r.p2 = await tryOpen(splice(f3, [[0, H], p0, p2, last]));                       // middle piece missing
    r.p3 = await tryOpen(f3.slice(0, last[0]));                                     // cut at a piece boundary: last piece missing
    r.p4a = await tryOpen(splice(f3, [[0, H], p0, p1, p1, last]));                  // piece 2 copied over piece 3
    r.p4b = await tryOpen(BCCrypto.util.cat(f3, f3.slice(p1[0], p1[1])));         // a copy of a piece added at the end
    r.p5 = await tryOpen(splice(f3, [[0, H], p0, p2, p1, last]));                   // pieces 1 and 2 swapped
    const flip = (f, i) => { const c = f.slice(); c[i] ^= 1; return c; };
    r.p6a = await tryOpen(flip(f3, p1[0] + 1000)); r.p6b = await tryOpen(flip(f3, p1[1] - 3));
    // P7: each header field changed in turn
    r.p7 = {}; for (const [k, at] of [['keyId', 8], ['time', 15], ['length', 30], ['pieceSize', 21], ['prefix', 548], ['lockedKey', 200]]) r.p7[k] = await tryOpen(flip(f3, at));
    // P8: a piece from another backup of the same size
    const g3 = await BCCrypto.encryptFile(mk(3 * MIB + 100), KF); r.p8 = await tryOpen(BCCrypto.util.cat(f3.slice(0, p1[0]), g3.slice(p1[0], p1[1]), f3.slice(p1[1])));
    // P9: cut off in the middle of a piece
    r.p9 = await tryOpen(f3.slice(0, p1[0] + 5000));
    // P10: the final piece re-made WITHOUT the last-piece mark (test-only encryptor that knows the file key)
    { const S = crypto.subtle, kid = await BCCrypto.keyIdBytes(BCCrypto.util.unb64(KF.pub)), pub = await BCCrypto.importPub(BCCrypto.util.unb64(KF.pub));
      const fk = await S.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), wr = new Uint8Array(await S.wrapKey('raw', fk, pub, { name: 'RSA-OAEP' })), pre = BCCrypto.util.rnd(7), L = 10;
      const hdr = BCCrypto.util.cat(new TextEncoder().encode('BCOENC'), new Uint8Array([1]), kid, BCCrypto.util.be(Date.now(), 8), BCCrypto.util.be(MIB, 4), BCCrypto.util.be(L, 8), BCCrypto.util.be(512, 2), wr, pre);
      const ct = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv: BCCrypto.util.cat(pre, BCCrypto.util.be(0, 4), new Uint8Array([0])), additionalData: hdr, tagLength: 128 }, fk, mk(L)));
      r.p10 = await tryOpen(BCCrypto.util.cat(hdr, ct));
      const ok = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv: BCCrypto.util.cat(pre, BCCrypto.util.be(0, 4), new Uint8Array([1])), additionalData: hdr, tagLength: 128 }, fk, mk(L)));
      r.p10control = await tryOpen(BCCrypto.util.cat(hdr, ok)); }
    // P11: nonce uniqueness over 10 000 files, every AES-GCM encryption recorded
    { const keys = new Set(), pairs = new Set(); let n = 0, dupKey = 0, dupPair = 0; let curKey = null;
      for (let i = 0; i < 10000; i++) { const seen = new Set(); await BCCrypto.encryptFile(mk(i % 3 === 0 ? MIB + 7 : 33), KF, { audit: x => { n++; seen.add(x.key); const pr = x.key + ':' + x.nonce; if (pairs.has(pr)) dupPair++; pairs.add(pr); } });
        for (const k of seen) { if (keys.has(k)) dupKey++; keys.add(k); } }
      r.p11 = { files: 10000, encryptions: n, keys: keys.size, dupKey, dupPair }; }
    return r; }, PW);
  check('P1 files of 0 bytes, 1 byte, exactly 4 MiB, 4 MiB + 1 byte and 120 MB open and match', P.p1.every(x => /:true$/.test(x)), JSON.stringify(P.p1));
  check('P2 a missing middle piece is refused', P.p2 === 'damaged', P.p2);
  check('P3 a missing last piece (cut at a piece boundary) is refused', P.p3 === 'damaged', P.p3);
  check('P4 a duplicated piece (copied over the next one, or added at the end) is refused', P.p4a === 'damaged' && P.p4b === 'damaged', P.p4a + ' ' + P.p4b);
  check('P5 reordered pieces are refused', P.p5 === 'damaged', P.p5);
  check('P6 one changed bit in a piece, and one changed bit in a tag, are refused', P.p6a === 'damaged' && P.p6b === 'damaged', P.p6a + ' ' + P.p6b);
  check('P7 every header field changed in turn is refused', Object.values(P.p7).every(v => v !== 'opened'), JSON.stringify(P.p7));
  check('P8 a piece from another backup of the same size is refused', P.p8 === 'damaged', P.p8);
  check('P9 a file cut off in the middle of a piece is refused', P.p9 === 'damaged', P.p9);
  check('P10 a final piece without the last-piece mark is refused (and the same file with the mark opens)', P.p10 === 'damaged' && P.p10control === 'opened', P.p10 + ' / ' + P.p10control);
  check('P11 10 000 files: every file has its own key, no nonce repeats under one key', P.p11.keys === 10000 && !P.p11.dupKey && !P.p11.dupPair, JSON.stringify(P.p11));
  check('E8 piece tests P1–P11 all pass (P12, a continued backup, is in data-export.test.js)', results.filter(r => /^P\d/.test(r.n)).every(r => r.ok));
  // ---------------- E10 independent Python check ----------------
  fs.writeFileSync(path.join(tmp, 'file.bcbackup'), Buffer.from(opened.b64, 'base64'));
  const py = path.join(ROOT, 'tests/crypto/independent_open.py');
  let o1 = '', o2 = ''; try { o1 = execFileSync('python3', [py, 'open', path.join(tmp, 'file.bcbackup'), path.join(tmp, 'key.json'), '--password', PW]).toString().trim(); } catch (e) { o1 = String(e.stderr || e); }
  try { o2 = execFileSync('python3', [py, 'open', path.join(tmp, 'file.bcbackup'), path.join(tmp, 'key.json'), '--recovery', setup.words.join(' ')]).toString().trim(); } catch (e) { o2 = String(e.stderr || e); }
  check('E10 independent Python program opens the browser\'s file with the password', o1 === opened.want, o1);
  check('E10 independent Python program opens the browser\'s file with the recovery code', o2 === opened.want, o2);
  fs.writeFileSync(path.join(tmp, 'py-plain.bin'), Buffer.from('Made by Python, opened by the browser. ' + 'x'.repeat(5 * 1048576)));
  execFileSync('python3', [py, 'make', path.join(tmp, 'py-plain.bin'), path.join(tmp, 'key.json'), path.join(tmp, 'py.bcbackup')]);
  const want3 = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(tmp, 'py-plain.bin'))).digest('hex');
  const got3 = await p.evaluate(async ([b64, PW]) => BCCrypto.util.sha256hex(await BCCrypto.openFile(BCCrypto.util.unb64(b64), await BCCrypto.unlockWithPassword(KF, PW))), [fs.readFileSync(path.join(tmp, 'py.bcbackup')).toString('base64'), PW]);
  check('E10 a file made by the Python program opens in the browser', got3 === want3, got3);
  // ---------------- E12 speed ----------------
  const sp = await p.evaluate(async PW => { let t = performance.now(); await BCCrypto.unlockWithPassword(KF, PW); const unlock = performance.now() - t;
    const a = new Uint8Array(120 * 1048576); t = performance.now(); const f = await BCCrypto.encryptFile(a, KF); const e = performance.now() - t; t = performance.now(); await BCCrypto.openFile(f, await BCCrypto.unlockWithRecovery(KF, WORDS)); const d = performance.now() - t;
    return { unlockMs: Math.round(unlock), encrypt120Ms: Math.round(e), open120Ms: Math.round(d) }; }, PW);
  check('E12 speed (this test computer): password unlock under 3 s; a 120 MB part encrypts and opens without running out of memory', sp.unlockMs < 3000, JSON.stringify(sp));
  check('no page errors', !errs.length, errs.join(' | '));
  fs.writeFileSync(path.join(os.tmpdir(), 'backup-crypto-results.json'), JSON.stringify({ when: new Date().toISOString(), pass, fail, results, speed: sp, keyFileMs: setup.ms }, null, 1));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
