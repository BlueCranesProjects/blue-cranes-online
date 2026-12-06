// Blue Cranes Online – complete data backup (Stage 1, build step 1). READ-ONLY: it never writes to Firestore.
//
// Reads every record from the server (never from the phone's cache), page by page, in repeated passes until a pass
// finds no change (at most 4), so changes made while the backup runs are captured in their latest form and listed.
// Photos and signatures stored as image data are written as real image files (.jpg / .png), each with its SHA-256;
// the record names its file, so a restore puts back exactly the same bytes. Every record's SHA-256 is in the manifest.
// The ZIP (split into parts of at most 120 MB) is then encrypted with the owner's backup public key (backup-crypto.js).
(function (G) {
  'use strict';
  const TOP = ['jobs', 'office', 'settings', 'register', 'admins', 'users'];   // + users/{uid}/items for every person
  // collections that the specification adds in later build steps: not in use yet, so not read in step 1
  const LATER = ['jobs/{id}/history (build step 3)', 'restore (build step 4)'];
  const PART_MAX = 120 * 1048576, PAGE = 300, MAX_PASSES = 4;
  const IMG = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;
  const enc = new TextEncoder();
  const fail = (code, msg, extra) => Object.assign(new Error(msg || code), { code }, extra || {});
  const U = () => G.BCCrypto.util;

  // ---------- canonical form of a record (stable key order; Firestore types made plain) ----------
  function plain(v) {
    if (v === undefined) return null;
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(plain);
    if (typeof v.toMillis === 'function' && 'seconds' in v && 'nanoseconds' in v) return { $timestamp: { seconds: v.seconds, nanoseconds: v.nanoseconds } };
    if (typeof v.toBase64 === 'function') return { $bytes: v.toBase64() };
    if (typeof v.isEqual === 'function' && 'latitude' in v && 'longitude' in v) return { $geopoint: [v.latitude, v.longitude] };
    if (v.firestore && typeof v.path === 'string' && v.id) return { $ref: v.path };
    const o = {}; Object.keys(v).forEach(k => { o[k] = plain(v[k]); }); return o;
  }
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  const recHash = async data => U().sha256hex(enc.encode(canon(data)));

  // ---------- reading ----------
  async function readCollection(path, opts) {
    const out = []; let after = null, page = 0;
    for (;;) { const docs = await G.Cloud.readServerPage(path, after, opts.pageSize || PAGE); page++;
      docs.forEach(d => out.push(d)); if (opts.onProgress) opts.onProgress({ stage: 'read', path, read: out.length, pass: opts.pass });
      if (docs.length < (opts.pageSize || PAGE)) break; after = docs[docs.length - 1].id; }
    return out;
  }
  const offline = e => e && (e.code === 'unavailable' || /offline|network|failed to fetch/i.test(String(e.message || e)));
  // one complete read of everything: Map path -> { data (plain), hash, readAt }
  async function onePass(opts, pass) {
    const recs = new Map(), people = [], problems = [];
    const add = async (col, docs) => { for (const d of docs) { const data = plain(d.data); recs.set(col + '/' + d.id, { col, id: d.id, data, hash: await recHash(data), readAt: new Date().toISOString() }); } };
    for (const col of TOP) {
      let docs; try { docs = await readCollection(col, Object.assign({}, opts, { pass })); }
      catch (e) { throw fail(offline(e) ? 'offline' : 'refused', (offline(e) ? 'No connection to the server' : 'The server refused to give') + ' ' + col + ' (' + (e.code || e.message) + ')'); }
      await add(col, docs); if (col === 'users') docs.forEach(d => people.push({ uid: d.id, email: d.data.email || '', name: d.data.name || '' }));
    }
    for (const p of people) { const col = 'users/' + p.uid + '/items';
      let docs; try { docs = await readCollection(col, Object.assign({}, opts, { pass })); }
      catch (e) { if (offline(e)) throw fail('offline', 'No connection to the server while reading ' + (p.name || p.email || p.uid));
        problems.push('Could not read the records of ' + (p.name || p.email || p.uid) + ' (' + (e.code || e.message) + ')'); p.unreadable = true; continue; }
      await add(col, docs); }
    return { recs, people, problems };
  }
  // a: the previous pass as path -> hash only (its record contents are not kept, to save memory)
  function diff(a, b, pass) { const out = [];
    b.forEach((r, k) => { const o = a.get(k); if (o === undefined) out.push({ path: k, change: 'added', pass, readAt: r.readAt }); else if (o !== r.hash) out.push({ path: k, change: 'changed', pass, readAt: r.readAt }); });
    a.forEach((r, k) => { if (!b.has(k)) out.push({ path: k, change: 'removed', pass }); });
    return out; }

  // ---------- photos as real image files ----------
  async function splitPhotos(rec, photos) {
    const walk = async (v, ptr) => {
      if (typeof v === 'string') { const m = v.length > 200 && IMG.exec(v); if (!m) return v;
        const bytes = U().unb64(m[2]); if (U().b64(bytes) !== m[2]) return v;   // only canonical base64 is moved out, so it comes back byte for byte
        const ext = /png/.test(m[1]) ? 'png' : /webp/.test(m[1]) ? 'webp' : /gif/.test(m[1]) ? 'gif' : 'jpg';
        const file = 'photos/' + rec.col + '/' + safe(rec.id) + '/' + (safe(ptr.join('.')) || 'image') + '.' + ext, sha = await U().sha256hex(bytes);
        photos.push({ file, sha256: sha, bytes: bytes.length, mime: m[1], record: rec.col + '/' + rec.id, pointer: ptr.join('.'), data: bytes });
        return { $file: file, $sha256: sha, $mime: m[1] }; }
      if (Array.isArray(v)) { const o = []; for (let i = 0; i < v.length; i++) o.push(await walk(v[i], ptr.concat(String(i)))); return o; }
      if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = await walk(v[k], ptr.concat(k)); return o; }
      return v; };
    return walk(rec.data, []);
  }
  const safe = s => String(s).replace(/[^\w.\-]+/g, '_').slice(0, 120);
  const lastSaveOf = items => { let t = ''; items.forEach(r => { ['savedAt', 'updatedAt', 'date'].forEach(k => { const v = r.data && r.data[k]; if (typeof v === 'string' && v > t && /^\d{4}-\d{2}-\d{2}/.test(v)) t = v; }); }); return t; };

  // where the start and end times came from, for the manifest and the summary
  function timeInfo(s0, s1, notes, all) {
    const server = (all || [s0, s1]).every(x => x.src === 'server');
    const off = server ? Math.round((Date.parse(s0.pc) - Date.parse(s0.at)) / 1000) : null;
    return { source: server ? 'server time (Firestore read time, read-only)' : 'UNVERIFIED – this computer\'s clock; the server time could not be read',
      server, verified: server, pcStart: s0.pc, pcEnd: s1.pc, pcOffsetSeconds: off,
      pcOffsetText: off === null ? '' : Math.abs(off) < 2 ? 'right (within 2 seconds of the server)' : Math.abs(off) + ' seconds ' + (off > 0 ? 'fast' : 'slow'),
      warning: server ? '' : 'The timestamps are UNVERIFIED: they are from this computer\'s clock, not the server (' + (notes.join('; ') || 'not available') + '). The records themselves are not affected, but this backup cannot be the Stage 1 acceptance baseline – make another one when the server time can be read.' };
  }
  // ---------- the whole run ----------
  async function run(opts) {
    opts = opts || {}; const say = x => { if (opts.onProgress) opts.onProgress(x); };
    if (!G.Cloud || !G.Cloud.readServerPage) throw fail('no-cloud', 'Not connected to the server');
    if (!opts.keyFile) throw fail('no-key', 'Backup encryption is not set up on this computer');
    G.BCCrypto.checkKeyFile(opts.keyFile);
    // times: the server's own time (Firestore readTime, read-only) – this computer's clock is kept beside it to show any difference
    const clockNote = [], stamp = async (what) => { const pc = new Date().toISOString();
      if (G.Cloud.serverTime) { try { return { at: await G.Cloud.serverTime(), pc, src: 'server' }; } catch (e) { if (offline(e)) throw fail('offline', 'No connection to the server'); clockNote.push(what + ': ' + (e.message || e)); } }
      return { at: pc, pc, src: 'computer' }; };
    const s0 = await stamp('start'), tStart = s0.at;
    const runId = opts.runId || tStart.replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-') + '-' + U().hex(U().rnd(2));
    // STABLE TWO-PASS EXPORT (not a point-in-time snapshot): every pass reads every record again from the server. Pass k is
    // compared with pass k-1 record by record (SHA-256 of the record): only in pass k = added, only in pass k-1 = removed,
    // a different SHA-256 = changed. The run stops at the first pass that matches the one before it: two complete reads
    // found no difference. LIMITS: two matching passes cannot rule out a record changing and changing back (or being
    // created and deleted) between its two reads; changes after the matching pass are in the next backup.
    // No matching pair of passes within MAX_PASSES = not stable = INCOMPLETE.
    const changed = [], passStarts = [{ pass: 1, at: s0.at, src: s0.src }], stamps = [s0]; let passes = 1;
    say({ stage: 'pass', pass: 1 });
    let cur = await onePass(opts, 1), quiet = false;
    for (let k = 2; k <= (opts.maxPasses || MAX_PASSES); k++) {
      const prev = new Map(); cur.recs.forEach((r, p) => prev.set(p, r.hash)); cur = null;   // only the checksums of the earlier pass are kept
      const sk = await stamp('pass ' + k); stamps.push(sk); passStarts.push({ pass: k, at: sk.at, src: sk.src });
      say({ stage: 'pass', pass: k }); const nxt = await onePass(opts, k); passes = k;
      const d = diff(prev, nxt.recs, k); d.forEach(x => changed.push(x)); cur = nxt;
      if (!d.length) { quiet = true; break; }
    }
    const s1 = await stamp('end'), tEnd = s1.at; stamps.push(s1);
    const last = passStarts[passStarts.length - 1];
    const stability = { method: 'stable two-pass export', pointInTimeSnapshot: false,
      how: 'Every record is read again in each pass and compared with the pass before, record by record (SHA-256): added, changed, removed. The export is stable when two complete passes match.',
      passes, stable: quiet, matchedPasses: quiet ? [passes - 1, passes] : null,
      secondPassStartedAt: quiet ? last.at : null, secondPassStartVerified: quiet ? last.src === 'server' : false, passStarts,
      limits: 'Not a point-in-time snapshot. Two matching passes cannot rule out a record changing and changing back between its two reads, or a record being created and deleted between them; such changes are not detected. Changes after the matching pass are in the next backup.' };
    // counts: Firestore's own count for each collection and person, after the last pass
    say({ stage: 'count' });
    const byCol = new Map(); cur.recs.forEach(r => { byCol.set(r.col, (byCol.get(r.col) || []).concat([r])); });
    const cols = TOP.concat(cur.people.filter(p => !p.unreadable).map(p => 'users/' + p.uid + '/items')), collections = [], problems = cur.problems.slice();
    if (!quiet) problems.unshift('NOT STABLE: records were still changing in pass ' + passes + ' (the last allowed) – ' + changed.filter(x => x.pass === passes).length + ' change(s) in that pass, so no two passes matched. Make the backup again when fewer people are working.');
    for (const c of cols) { let n = null; try { n = await G.Cloud.countServer(c); } catch (e) { if (offline(e)) throw fail('offline', 'No connection to the server while counting'); }
      const got = (byCol.get(c) || []).length; collections.push({ path: c, count: got, serverCount: n });
      if (n !== null && n !== got) problems.push(c + ': ' + got + ' read but the server counts ' + n + (quiet ? '' : ' (records were still changing)')); }
    // build the files
    say({ stage: 'files' });
    const people = cur.people.map(p => { const items = byCol.get('users/' + p.uid + '/items') || []; return { uid: p.uid, email: p.email, name: p.name, records: items.length, lastSave: lastSaveOf(items), unreadable: !!p.unreadable }; });
    const photos = [], recordFiles = [], records = {}, stored = {};
    for (const c of cols) { const list = byCol.get(c) || [], docs = {};
      for (const r of list) { records[r.col + '/' + r.id] = r.hash; docs[r.id] = await splitPhotos(r, photos); stored[r.col + '/' + r.id] = await recHash(docs[r.id]); r.data = null; }
      recordFiles.push({ name: 'records/' + c + '.json', text: JSON.stringify({ path: c, count: list.length, docs }) }); }
    const time = timeInfo(s0, s1, clockNote, stamps);
    const status = problems.length ? 'INCOMPLETE' : time.verified ? 'COMPLETE' : 'COMPLETE WITH WARNING';
    // the Stage 1 acceptance gate needs: COMPLETE, a stable two-pass export, and verified server timestamps (plus the owner's real Drive check)
    const gate = { complete: !problems.length, stable: quiet, serverTimeVerified: time.verified, met: !problems.length && quiet && time.verified,
      note: 'The real Google Drive check by the owner is also needed (different device; password and recovery code).' };
    const manifest = { format: 'bco-data-backup', v: 1, app: 'Blue Cranes Online', runId, createdBy: opts.by || '', keyId: opts.keyFile.keyId,
      tStart, tEnd, time, stability, gate,
      passes, quiet, changedDuring: changed, collections, people, records, stored, photos: photos.map(({ data, ...x }) => x),
      status, problems, notInUseYet: LATER,
      note: 'Photos are as held on the server; some report photos are smaller than on the phones until build step 2 (R15).' };
    // parts of at most 120 MB: part 1 holds the manifest and every record; photos fill the parts in order
    const JSZip = await loadZip(), parts = [[]]; let size = 0;
    const first = [{ name: 'manifest.json', data: enc.encode(JSON.stringify(manifest)) }].concat(recordFiles.map(f => ({ name: f.name, data: enc.encode(f.text) })));
    first.forEach(e => { parts[0].push(e); size += e.data.length; });
    photos.forEach(ph => { if (size + ph.data.length > PART_MAX && parts[parts.length - 1].length) { parts.push([]); size = 0; } parts[parts.length - 1].push({ name: ph.file, data: ph.data, store: true }); size += ph.data.length; });
    const n = parts.length, date = tStart.slice(0, 10), files = [];
    for (let i = 0; i < n; i++) { say({ stage: 'encrypt', part: i + 1, of: n });
      const z = new JSZip(); parts[i].forEach(e => z.file(e.name, e.data, e.store ? { compression: 'STORE' } : { compression: 'DEFLATE' }));
      z.file('part.json', JSON.stringify({ runId, part: i + 1, of: n, entries: parts[i].map(e => e.name) }));
      const zipBytes = await z.generateAsync({ type: 'uint8array' });
      const bytes = await G.BCCrypto.encryptFile(zipBytes, opts.keyFile);
      const name = 'BC-DATA_' + date + '_' + runId + (n > 1 ? '_part' + (i + 1) + 'of' + n : '') + '.bcbackup';
      files.push({ name, bytes, size: bytes.length, sha256: await U().sha256hex(bytes) }); }
    const summary = summaryText(manifest, files);
    return { status, manifest, files, summary: { name: 'BC-DATA_' + date + '_' + runId + '-summary.txt', text: summary } };
  }
  function summaryText(m, files) {
    const L = [];
    L.push('Blue Cranes Online – complete data backup summary', '');
    L.push('Run: ' + m.runId, 'Status: ' + m.status + (m.problems.length ? ' – ' + m.problems.join('; ') : ''), 'Made by: ' + (m.createdBy || '–'), 'Key ID: ' + m.keyId);
    L.push('Started: ' + m.tStart + '   Finished: ' + m.tEnd + '   (UTC, ' + m.time.source + ')');
    L.push('Timestamps: ' + (m.time.verified ? 'VERIFIED server time' : 'UNVERIFIED'));
    if (m.time.warning) L.push('WARNING: ' + m.time.warning);
    const sb = m.stability;
    L.push('Export: ' + (sb.stable ? 'STABLE TWO-PASS EXPORT – read passes ' + sb.matchedPasses.join(' and ') + ' matched, record by record (pass ' + sb.matchedPasses[1] + ' started at ' + sb.secondPassStartedAt + (sb.secondPassStartVerified ? ', server time' : ', UNVERIFIED time') + ').'
      : 'NOT STABLE – still changing after ' + sb.passes + ' passes (INCOMPLETE).'));
    L.push('  Limits: ' + sb.limits);
    L.push('Stage 1 acceptance gate (this backup): ' + (m.gate.met ? 'MET for the backup itself' : 'NOT MET – ' + [!m.gate.complete && 'not complete', !m.gate.stable && 'not stable', !m.gate.serverTimeVerified && 'timestamps unverified'].filter(Boolean).join(', ')) + '. ' + m.gate.note);
    if (m.time.pcOffsetSeconds !== null) L.push('This computer\'s clock was ' + m.time.pcOffsetText + ' (computer clock at start: ' + m.time.pcStart + ').');
    L.push('Read passes: ' + m.passes + (m.quiet ? ' (the last pass matched the one before)' : ' (records were still changing – latest versions kept)'));
    L.push('Changed during the backup: ' + m.changedDuring.length + (m.changedDuring.length ? ' – ' + m.changedDuring.slice(0, 30).map(c => c.path + ' (' + c.change + ')').join(', ') + (m.changedDuring.length > 30 ? ' …' : '') : ''), '');
    L.push('Files (encrypted) – check these after downloading from drive.google.com:');
    files.forEach(f => L.push('  ' + f.name + '   ' + f.size + ' bytes   SHA-256 ' + f.sha256));
    L.push('', 'Records per collection:');
    m.collections.forEach(c => L.push('  ' + c.path + ': ' + c.count + (c.serverCount != null ? ' (server count ' + c.serverCount + ')' : '')));
    L.push('Total records: ' + Object.keys(m.records).length + '   Photos and signatures as image files: ' + m.photos.length, '');
    L.push('People (last save on the server):');
    m.people.forEach(p => L.push('  ' + (p.name || p.email || p.uid) + ': ' + p.records + ' records, last save ' + (p.lastSave || '–') + (p.unreadable ? '  ** COULD NOT BE READ **' : '')));
    L.push('', 'Not in use yet (added in later build steps): ' + m.notInUseYet.join(', '));
    L.push(m.note, 'Work saved on a phone but not yet sent to the server is not in any backup (R1).');
    L.push('', 'STILL TO DO BY THE OWNER (real Google Drive check – this backup only counts once done):',
      '  1. Upload the backup file(s), this summary and the key file to Blue Cranes backups on the business Google Drive.',
      '  2. On a different device, download them from drive.google.com.',
      '  3. Open them there with "Check a backup file" – once with the password and once with the recovery code. Both must PASS.',
      '  4. Write here: date ________  device ____________  password PASS / FAIL  recovery code PASS / FAIL  signed ________');
    return L.join('\r\n');
  }
  async function loadZip() { if (G.JSZip) return G.JSZip; const base = (document.currentScript && document.currentScript.src) || '';
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/jszip.min.js', G.BCBackup._base || location.href).href; s.onload = res; s.onerror = () => rej(fail('no-zip', 'Zip tool not loaded')); document.head.appendChild(s); });
    return G.JSZip; }

  G.BCBackup = { run, canon, plain, recHash, TOP, LATER, PART_MAX, IMG, loadZip,
    _base: (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || null };
})(typeof window !== 'undefined' ? window : globalThis);
