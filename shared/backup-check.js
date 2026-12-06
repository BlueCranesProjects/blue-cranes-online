// Blue Cranes Online – "Check a backup file" (Stage 1, build step 1). Opens a backup with the password OR the
// recovery code and checks everything; writes nothing anywhere. Used by Admin and by tools/open-backup.html.
//   1. each encrypted file's size and SHA-256 against the summary (when the summary is given)
//   2. opens every part (all pieces must pass – backup-crypto.js), and that all parts of the run are there
//   3. every record: the photos are put back from their image files and the record's SHA-256 must equal the manifest
//   4. every photo / signature file's SHA-256, and the record counts against the manifest and the summary
(function (G) {
  'use strict';
  const dec = new TextDecoder();
  async function check(o) {
    const C = G.BCCrypto, U = C.util, lines = [], bad = [];
    const ok = t => lines.push({ ok: true, t }), no = t => { lines.push({ ok: false, t }); bad.push(t); }, warns = [], warn = t => { lines.push({ ok: true, warn: true, t }); warns.push(t); };
    const say = x => { if (o.onProgress) o.onProgress(x); };
    // 1. the summary (optional)
    let sum = null;
    if (o.summaryText) { sum = parseSummary(o.summaryText); ok('Summary read: run ' + (sum.runId || '?') + ', ' + sum.files.length + ' file(s)'); }
    const files = o.files.slice().sort((a, b) => a.name < b.name ? -1 : 1), hashes = {};
    for (const f of files) { const h = await U.sha256hex(f.bytes); hashes[f.name] = h;
      if (sum) { const s = sum.files.find(x => x.name === f.name);
        if (!s) no(f.name + ': not in the summary');
        else if (s.sha256 !== h || s.size !== f.bytes.length) no(f.name + ': SHA-256 or size differs from the summary (' + h.slice(0, 16) + '…)');
        else ok(f.name + ': ' + f.bytes.length + ' bytes, SHA-256 matches the summary (' + h.slice(0, 16) + '…)'); }
      else ok(f.name + ': ' + f.bytes.length + ' bytes, SHA-256 ' + h.slice(0, 16) + '…'); }
    if (sum) sum.files.forEach(s => { if (!files.some(f => f.name === s.name)) no(s.name + ': listed in the summary but not chosen'); });
    // 2. unlock and open
    say({ stage: 'unlock' });
    let priv; try { priv = o.password != null ? await C.unlockWithPassword(o.keyFile, o.password) : await C.unlockWithRecovery(o.keyFile, o.recovery); ok('Unlocked with the ' + (o.password != null ? 'password' : 'recovery code') + ' (key ' + o.keyFile.keyId + ')'); }
    catch (e) { no(e.message || 'Could not unlock'); return { pass: false, lines, bad }; }
    // each part is opened, its files checked by SHA-256 and then let go, so large backups fit in memory;
    // photos are kept (to rebuild every record exactly, byte for byte) only while the photos total less than 64 MB
    const JSZip = await G.BCBackup.loadZip(), FULL_MAX = 64 * 1048576; let runId = null, of = null, m = null; const seen = new Set();
    const parts = [], photoHash = {}, photoKeep = {}, recordsText = {}, allPhotos = o.keepAll ? {} : null; let keepBytes = 0, keep = true;
    for (const f of files) { say({ stage: 'open', name: f.name });
      let z; try { const h = C.readHeader(f.bytes); if (h.keyId !== o.keyFile.keyId) { no(f.name + ': made with key ' + h.keyId + ', not ' + o.keyFile.keyId); continue; }
        z = await JSZip.loadAsync(await C.openFile(f.bytes, priv)); }
      catch (e) { no(f.name + ': ' + (e.message || 'cannot be opened')); continue; }
      const pj = z.file('part.json'); if (!pj) { no(f.name + ': no part information inside'); continue; }
      const part = JSON.parse(await pj.async('string'));
      if (runId && part.runId !== runId) no(f.name + ': belongs to another backup run (' + part.runId + ')'); runId = runId || part.runId; of = part.of; seen.add(part.part);
      for (const name of part.entries) { const e = z.file(name); if (!e) { no(f.name + ': ' + name + ' is missing inside'); continue; }
        if (name === 'manifest.json') m = JSON.parse(await e.async('string'));
        else if (/^records\//.test(name)) recordsText[name] = await e.async('string');
        else { const bytes = await e.async('uint8array'); photoHash[name] = { sha256: await U.sha256hex(bytes), bytes: bytes.length }; if (allPhotos) allPhotos[name] = bytes;
          if (keep) { keepBytes += bytes.length; if (keepBytes > FULL_MAX) { keep = false; Object.keys(photoKeep).forEach(k => delete photoKeep[k]); } else photoKeep[name] = bytes; } } }
      parts.push(part.part); z = null;
      ok(f.name + ': opened – every piece passed (part ' + part.part + ' of ' + part.of + ', ' + part.entries.length + ' files inside)'); }
    if (of) { for (let i = 1; i <= of; i++) if (!seen.has(i)) no('Part ' + i + ' of ' + of + ' was not chosen'); }
    if (!m) { no('The manifest is missing (part 1 not opened)'); return { pass: false, lines, bad }; }
    ok('Backup run ' + m.runId + ' made ' + m.tStart + (m.createdBy ? ' by ' + m.createdBy : '') + ' – status ' + m.status + ', ' + m.passes + ' read passes' + (m.quiet ? '' : ' (still changing)'));
    if (sum && sum.runId && sum.runId !== m.runId) no('The summary is for another run (' + sum.runId + ')');
    say({ stage: 'photos' });
    let pOk = 0;
    for (const p of m.photos) { const h = photoHash[p.file]; if (!h) { no('Photo missing: ' + p.file); continue; } if (h.sha256 !== p.sha256 || h.bytes !== p.bytes) no('Photo changed: ' + p.file); else pOk++; }
    ok(pOk + ' of ' + m.photos.length + ' photos and signatures: image files present and SHA-256 identical');
    say({ stage: 'records' });
    let rOk = 0, rN = 0, full = 0; const counts = {};
    for (const c of m.collections) { const t = recordsText['records/' + c.path + '.json']; if (t == null) { no('Records missing: ' + c.path); continue; }
      const r = JSON.parse(t), ids = Object.keys(r.docs); counts[c.path] = ids.length;
      if (ids.length !== c.count) no(c.path + ': ' + ids.length + ' records, manifest says ' + c.count);
      for (const id of ids) { rN++; const key = c.path + '/' + id, doc = r.docs[id];
        // the stored record (with its photo references, each carrying the photo's SHA-256) must be unchanged
        let good = (await G.BCBackup.recHash(doc)) === (m.stored || {})[key];
        refs(doc).forEach(x => { const h = photoHash[x.$file]; if (!h || h.sha256 !== x.$sha256) good = false; });
        // and, when the photos are small enough to keep, the record rebuilt with its photos equals the original byte for byte
        if (good && keep) { good = (await G.BCBackup.recHash(putBack(doc, photoKeep))) === m.records[key]; if (good) full++; }
        if (good) rOk++; else no('Record differs from when it was backed up: ' + key); } }
    const total = Object.keys(m.records).length;
    if (rN !== total) no(rN + ' records found, the manifest lists ' + total);
    ok(rOk + ' of ' + total + ' records: SHA-256 identical to the moment they were backed up' + (keep ? ' (each rebuilt with its photos, byte for byte)' : ' (with the SHA-256 of every photo they name)'));
    if (sum) { let same = true; sum.counts.forEach(([p, n]) => { if (counts[p] !== n) { same = false; no('Count for ' + p + ' differs from the summary (' + counts[p] + ' / ' + n + ')'); } }); if (same) ok('Record counts match the summary for all ' + sum.counts.length + ' collections'); }
    // the backup's own status: INCOMPLETE fails; COMPLETE WITH WARNING (timestamps unverified) opens but is flagged
    if (m.status === 'COMPLETE WITH WARNING') warn('The backup was marked COMPLETE WITH WARNING: ' + ((m.time && m.time.warning) || 'timestamps unverified'));
    else if (m.status !== 'COMPLETE') no('The backup itself was marked ' + m.status + ': ' + (m.problems || []).join('; '));
    const cs = m.consistency;
    if (cs && cs.consistent) ok('Consistent: read passes ' + cs.comparedPasses.join(' and ') + ' were identical – the copy is the server as at ' + cs.consistentAt + (cs.consistentAtVerified ? ' (server time)' : ' (unverified time)') + '; not an atomic snapshot');
    // the Stage 1 acceptance gate needs verified server timestamps (an older backup without them does not count)
    const gate = { complete: m.status === 'COMPLETE' || m.status === 'COMPLETE WITH WARNING', consistent: !!(cs && cs.consistent), serverTimeVerified: !!(m.time && m.time.verified) };
    gate.met = !bad.length && gate.complete && gate.consistent && gate.serverTimeVerified;
    if (gate.met) ok('Stage 1 acceptance gate – this backup: COMPLETE, consistent, timestamps VERIFIED server time. (Do this check on a different device, from drive.google.com, with the password AND with the recovery code.)');
    else warn('Stage 1 acceptance gate – this backup does NOT count: ' + [!gate.complete && 'not complete', !gate.consistent && 'consistency not established', !gate.serverTimeVerified && 'timestamps UNVERIFIED (not server time)', bad.length && 'the check failed'].filter(Boolean).join(', ') + '.');
    return { pass: !bad.length, gate, warns, lines, bad, manifest: m, hashes, rebuilt: full, opened: allPhotos ? { records: recordsText, photos: allPhotos } : null };
  }
  function refs(v, out) { out = out || []; if (Array.isArray(v)) v.forEach(x => refs(x, out)); else if (v && typeof v === 'object') { if (typeof v.$file === 'string' && v.$sha256) out.push(v); else Object.keys(v).forEach(k => refs(v[k], out)); } return out; }
  function putBack(v, photos) {
    if (Array.isArray(v)) return v.map(x => putBack(x, photos));
    if (v && typeof v === 'object') {
      if (typeof v.$file === 'string' && v.$sha256 && v.$mime) { const b = photos[v.$file]; return b ? 'data:' + v.$mime + ';base64,' + G.BCCrypto.util.b64(b) : null; }
      const o = {}; Object.keys(v).forEach(k => { o[k] = putBack(v[k], photos); }); return o; }
    return v;
  }
  function parseSummary(t) {
    const files = [], counts = []; let runId = null, inCounts = false;
    String(t).split(/\r?\n/).forEach(l => { let m;
      if ((m = /^Run: (\S+)/.exec(l))) runId = m[1];
      if ((m = /^\s+(BC-DATA_\S+\.bcbackup)\s+(\d+) bytes\s+SHA-256 ([0-9a-f]{64})/.exec(l))) files.push({ name: m[1], size: +m[2], sha256: m[3] });
      if (/^Records per collection:/.test(l)) { inCounts = true; return; }
      if (inCounts) { if ((m = /^\s+(\S+): (\d+)/.exec(l))) counts.push([m[1], +m[2]]); else inCounts = false; } });
    return { runId, files, counts };
  }
  G.BCBackupCheck = { check, putBack, parseSummary };
})(typeof window !== 'undefined' ? window : globalThis);
