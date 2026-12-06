// Complete data backup (Stage 1, build step 1): read-only, every collection, repeated passes, photos as real files,
// encrypted parts, and "Check a backup file" with the password and with the recovery code.
// Tests F1–F6 (changes during the first backup), P12 (a stopped backup is made again, never continued) and the export checks.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/data-export.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..');
const JPG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'icons/logo-wide.jpg')).toString('base64');
const PNG = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/favicon-32.png')).toString('base64');
const PW = 'harbour lantern pebble violin';
function seed() { const U = 'users/u-tiaanbccoza', V = 'users/u-johanbccoza';
  const DB = {
    'admins/a@bc.co.za': { owner: true }, 'admins/b@bc.co.za': { owner: false },
    'settings/technicians': { list: [{ id: 't1', name: 'Tiaan van Tonder', email: 'tiaan@bc.co.za', lmi: 'LMI123', sig: PNG }], emails: ['tiaan@bc.co.za', 'johan@bc.co.za'] },
    'settings/email': { url: 'https://script.example/x' },
    'register/SPIER': { client: 'SPIER', items: [{ serial: 'SP1', desc: 'Chain block' }] },
    'office/eq-paper-1': { kind: 'equipment', paper: true, customer: 'PAPER CO', rows: [{ serial: 'P1' }] }, 'office/paper-deleted': { ids: {} },
    'users/u-abccoza': { email: 'a@bc.co.za', name: 'Office Admin' }, [U]: { email: 'tiaan@bc.co.za', name: 'Tiaan van Tonder' }, [V]: { email: 'johan@bc.co.za', name: 'Johan Smit' },
    'users/u-abccoza/items/profile': { kind: 'profile', name: 'Office Admin' },
    [U + '/items/profile']: { kind: 'profile', name: 'Tiaan van Tonder', signature: PNG, savedAt: '2026-12-04T15:00:00Z' },
    [U + '/items/sheet-2026-12-04']: { kind: 'sheet', date: '2026-12-04', jobs: [{ customer: 'SPIER', hrs: 3 }], savedAt: '2026-12-04T16:00:00Z' },
    [U + '/items/eq-2026-12-04_C1']: { kind: 'equipment', customer: 'SPIER', rows: [{ id: 'r1', serial: 'SP1', status: 'SAFE' }, { id: 'r2', serial: 'SP2', status: 'UNSAFE', reason: 'Hook worn' }], savedAt: '2026-12-04T14:00:00Z' },
    [U + '/items/eqp-ph1']: { kind: 'eqphoto', data: JPG },
    [U + '/items/cr-CR1.1']: { kind: 'crane', job: 'C1', state: { f: { customer: 'SPIER', docno: 'CR1.1' }, photo: { q3: { src: JPG, w: 900, h: 464 } }, sig: { sigEng: PNG } } },
    [V + '/items/profile']: { kind: 'profile', name: 'Johan Smit' },
    [V + '/items/sheet-2026-12-03']: { kind: 'sheet', date: '2026-12-03', jobs: [] } };
  for (let i = 1; i <= 7; i++) DB['jobs/J' + i] = { card: 'C' + i, customer: 'CLIENT ' + i, tech: 'tiaan@bc.co.za', date: '2026-12-0' + Math.min(i, 9), status: 'done' };
  return DB; }
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const results = [];
  const check = (n, ok, x) => { ok ? pass++ : fail++; results.push({ n, ok }); console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + String(x).slice(0, 400) : '')); };
  async function admin(DB, rules) { const ctx = await b.newContext({ serviceWorkers: 'block', acceptDownloads: true }); const ctl = await fake(ctx, DB, rules || {}); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
    for (const s of ['shared/backup-crypto.js', 'shared/backup-export.js', 'shared/backup-check.js']) await p.addScriptTag({ url: B + s });
    await p.evaluate(async u => { await BCCrypto.loadWords(u); }, B + 'shared/bip39-english.txt');
    return { p, ctl, ctx }; }
  // one key file for every run
  let DB = seed(); let { p, ctl } = await admin(DB); ctl.serverSkew = 90 * 1000;   // the server's clock is 90 s ahead of this computer
  const KS = await p.evaluate(async PW => { const ent = BCCrypto.util.rnd(32); const kf = await BCCrypto.makeKeyFile(PW, ent); return { kf, words: await BCCrypto.wordsFromEntropy(ent) }; }, PW);
  const RUN = async (page, extra) => page.evaluate(async ([kf, extra]) => { try { const r = await BCBackup.run(Object.assign({ keyFile: kf, by: 'a@bc.co.za' }, extra || {}));
      window.LAST = r; return { status: r.status, m: r.manifest, files: r.files.map(f => ({ name: f.name, size: f.size, sha256: f.sha256, b64: BCCrypto.util.b64(f.bytes) })), summary: r.summary }; }
    catch (e) { return { error: e.code || e.message, msg: e.message }; } }, [KS.kf, extra || null]);
  const CHECK = async (page, r, how, withSummary) => page.evaluate(async ([kf, files, how, sum, words, PW]) => {
      const res = await BCBackupCheck.check({ files: files.map(f => ({ name: f.name, bytes: BCCrypto.util.unb64(f.b64) })), keyFile: kf, summaryText: sum, password: how === 'pw' ? PW : undefined, recovery: how === 'rc' ? words : undefined });
      return { pass: res.pass, bad: res.bad, lines: res.lines.map(l => (l.ok ? '✓ ' : '✗ ') + l.t) }; }, [KS.kf, r.files, how, withSummary ? r.summary.text : null, KS.words, PW]);

  // ---------------- a quiet first backup ----------------
  const w0 = ctl.writes || 0; let r = await RUN(p);
  check('export: complete, no errors', r.status === 'COMPLETE' && !r.error, JSON.stringify(r.error || r.m.problems));
  check('export: READ-ONLY – nothing was written to the server', (ctl.writes || 0) === w0, 'writes ' + ((ctl.writes || 0) - w0));
  check('export: every record of every collection and every person (' + Object.keys(DB).length + ')', Object.keys(r.m.records).length === Object.keys(DB).length && Object.keys(DB).every(k => r.m.records[k]), Object.keys(r.m.records).length);
  check('export: 2 passes, the second found no changes', r.m.passes === 2 && r.m.quiet && !r.m.changedDuring.length, r.m.passes);
  check('stable two-pass export: passes 1 and 2 matched; manifest, summary and wording say "stable two-pass export", "not a point-in-time snapshot", with the limits (a change undone between two reads cannot be detected)', r.m.stability.stable && r.m.stability.method === 'stable two-pass export' && r.m.stability.pointInTimeSnapshot === false && r.m.stability.matchedPasses.join() === '1,2' && r.m.stability.secondPassStartedAt === r.m.stability.passStarts[1].at && r.m.stability.secondPassStartVerified && /changing and changing back/.test(r.m.stability.limits) && /Export: STABLE TWO-PASS EXPORT – read passes 1 and 2 matched/.test(r.summary.text) && /Limits: Not a point-in-time snapshot/.test(r.summary.text) && !/consisten|atomic|the copy is what the server held/i.test(r.summary.text + JSON.stringify(r.m.stability)), JSON.stringify(r.m.stability));
  check('gate: COMPLETE + stable two-pass export + verified server time → "MET for the backup itself" (the Drive check still needed)', r.m.gate.met && /Stage 1 acceptance gate \(this backup\): MET for the backup itself/.test(r.summary.text) && /real Google Drive check/.test(r.summary.text));
  check('export: counts per collection equal the server\'s own count', r.m.collections.every(c => c.count === c.serverCount), JSON.stringify(r.m.collections));
  check('export: photos and signatures are real image files (.jpg / .png)', r.m.photos.length === 5 && r.m.photos.some(f => /\.jpg$/.test(f.file)) && r.m.photos.some(f => /\.png$/.test(f.file)), JSON.stringify(r.m.photos.map(f => f.file)));
  const ident = await p.evaluate(async ([kf, PW, JPG, PNG]) => { const z = await (await BCBackup.loadZip()).loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW)));
      const out = []; for (const ph of LAST.manifest.photos) { const bytes = await z.file(ph.file).async('uint8array'); const src = ph.mime === 'image/png' ? PNG : JPG; out.push(BCCrypto.util.b64(bytes) === src.split(',')[1]); }
      const rec = JSON.parse(await z.file('records/users/u-tiaanbccoza/items.json').async('string')); return { out, ref: rec.docs['eqp-ph1'].data }; }, [KS.kf, PW, JPG, PNG]);
  check('export: each image file is byte-for-byte the photo held on the server; the record names its file', ident.out.length === 5 && ident.out.every(Boolean) && ident.ref && /^photos\/.+\.jpg$/.test(ident.ref.$file), JSON.stringify(ident));
  check('export: the backup file is encrypted (no readable names or photos inside)', !Buffer.from(r.files[0].b64, 'base64').toString('latin1').includes('Tiaan') && !Buffer.from(r.files[0].b64, 'base64').toString('latin1').includes('SPIER'));
  const sm = r.summary.text;
  check('summary: file name, size, SHA-256, counts per collection, last save per person; no photos or record contents', /SHA-256 [0-9a-f]{64}/.test(sm) && /jobs: 7 \(server count 7\)/.test(sm) && /Tiaan van Tonder: \d+ records, last save 2026-12-04/.test(sm) && !/Hook worn|base64/.test(sm), sm.slice(0, 300));
  // ---------------- the backup code can only read: every server call it makes ----------------
  { const calls = new Set(); ['shared/backup-export.js', 'shared/backup-check.js', 'shared/backup-crypto.js', 'shared/backup-ui.js', 'tools/open-backup.html'].forEach(f => (fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8').match(/Cloud\.[A-Za-z]+/g) || []).forEach(x => calls.add(x)));
    const allowed = ['Cloud.readServerPage', 'Cloud.countServer', 'Cloud.serverTime'];
    check('backup code: the only server functions it calls are the 3 read-only ones (readServerPage, countServer, serverTime)', [...calls].every(x => allowed.includes(x)), [...calls].join(', ')); }
  // ---------------- times: the server's own time, read-only ----------------
  { const tr = ctl.timeReads || [], db = 'projects/blue-cranes-timesheet/databases/(default)/documents';
    check('times: start and end are server time (Firestore read time), with this computer\'s clock beside them', r.m.time.server && Math.abs(Date.parse(r.m.tStart) - Date.parse(r.m.time.pcStart) - 90000) < 5000 && /Started: .+server time \(Firestore read time, read-only\)/.test(sm) && /90 seconds slow/.test(sm), JSON.stringify(r.m.time));
    check('times: read (start, each later pass, end) with a batchGet of the person\'s OWN users record only (a read, with their sign-in) – no write', tr.length === r.m.passes + 1 && tr.every(x => x.method === 'POST' && x.docs.length === 1 && x.docs[0] === db + '/users/u-abccoza' && x.auth === 'Bearer tok:a@bc.co.za') && (ctl.writes || 0) === w0, JSON.stringify(tr)); }
  { const { p: pt, ctl: ct, ctx: xt } = await admin(seed(), { timeDenied: true }); const rt = await RUN(pt);
    check('times: server time cannot be read but the export worked → COMPLETE WITH WARNING, timestamps marked UNVERIFIED', rt.status === 'COMPLETE WITH WARNING' && !rt.m.time.verified && /Status: COMPLETE WITH WARNING/.test(rt.summary.text) && /Timestamps: UNVERIFIED/.test(rt.summary.text) && /WARNING: The timestamps are UNVERIFIED/.test(rt.summary.text) && (ct.writes || 0) === 0, JSON.stringify(rt.m && rt.m.time));
    check('times: an unverified backup does NOT meet the Stage 1 acceptance gate (summary says so)', !rt.m.gate.met && !rt.m.gate.serverTimeVerified && /Stage 1 acceptance gate \(this backup\): NOT MET – timestamps unverified/.test(rt.summary.text), (rt.summary.text.match(/Stage 1 acceptance gate.*/) || [''])[0]);
    const ck = await pt.evaluate(async ([kf, files, sum, PW]) => { const res = await BCBackupCheck.check({ files: files.map(f => ({ name: f.name, bytes: BCCrypto.util.unb64(f.b64) })), keyFile: kf, summaryText: sum, password: PW }); return { pass: res.pass, gate: res.gate, warns: res.warns }; }, [KS.kf, rt.files, rt.summary.text, PW]);
    check('check of a COMPLETE WITH WARNING backup: the data PASSES, with a warning that it does NOT count for the Stage 1 gate (timestamps unverified)', ck.pass && !ck.gate.met && !ck.gate.serverTimeVerified && ck.warns.some(w => /COMPLETE WITH WARNING/.test(w)) && ck.warns.some(w => /does NOT count.*UNVERIFIED/.test(w)), JSON.stringify(ck));
    await xt.close(); }
  check('summary: ends with the owner\'s real Google Drive check still to do (upload, download on a different device, password AND recovery code)', /STILL TO DO BY THE OWNER/.test(sm) && /different device/.test(sm) && /password and once with the recovery code/.test(sm));
  // ---------------- Check a backup file ----------------
  let c = await CHECK(p, r, 'pw', true); check('check with the password and the summary: PASS', c.pass, c.bad.join(' | ') || c.lines.join(' | '));
  c = await CHECK(p, r, 'rc', true); check('check with the recovery code and the summary: PASS', c.pass, c.bad.join(' | '));
  const damaged = JSON.parse(JSON.stringify(r)); { const bb = Buffer.from(damaged.files[0].b64, 'base64'); bb[bb.length - 40] ^= 1; damaged.files[0].b64 = bb.toString('base64'); }
  c = await CHECK(p, damaged, 'pw', true); check('check: a damaged file FAILS (SHA-256 against the summary, and the file will not open)', !c.pass && c.bad.some(x => /SHA-256/.test(x)) && c.bad.some(x => /damaged or incomplete/.test(x)), c.bad.join(' | '));
  c = await p.evaluate(async ([kf, files]) => (await BCBackupCheck.check({ files: files.map(f => ({ name: f.name, bytes: BCCrypto.util.unb64(f.b64) })), keyFile: kf, password: 'wrong password but long' })).bad, [KS.kf, r.files]);
  check('check: a wrong password FAILS and nothing is opened', c.length === 1 && /Wrong password/.test(c[0]), c.join(' | '));

  const tamper = await p.evaluate(async ([kf, PW]) => { const Z = await BCBackup.loadZip(), out = {};
    for (const what of ['record', 'photo']) { const z = await Z.loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW)));
      if (what === 'record') { const j = JSON.parse(await z.file('records/jobs.json').async('string')); j.docs.J2.status = 'planned'; z.file('records/jobs.json', JSON.stringify(j)); }
      else { const f = LAST.manifest.photos.find(x => /eqp-ph1/.test(x.file)).file, b = await z.file(f).async('uint8array'); b[500] ^= 1; z.file(f, b); }
      const bytes = await BCCrypto.encryptFile(await z.generateAsync({ type: 'uint8array' }), kf);   // locked again with the right key
      const res = await BCBackupCheck.check({ files: [{ name: LAST.files[0].name, bytes }], keyFile: kf, password: PW }); out[what] = { pass: res.pass, bad: res.bad }; }
    return out; }, [KS.kf, PW]);
  check('check: a backup opened, changed and locked again FAILS – a changed record, a changed photo', !tamper.record.pass && tamper.record.bad.some(x => /Record differs.*jobs\/J2/.test(x)) && !tamper.photo.pass && tamper.photo.bad.some(x => /Photo changed/.test(x)), JSON.stringify(tamper));

  // ---------------- F1 + F2: changes during pass 1 ----------------
  DB = seed(); let lists = 0, f1 = false;
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { lists++;
    if (pth === 'users/u-tiaanbccoza/items' && !f1) { f1 = true;
      D['jobs/J1'] = Object.assign({}, D['jobs/J1'], { status: 'busy', note: 'changed in pass 1' });                       // a job (already read)
      D['users/u-tiaanbccoza/items/sheet-2026-12-04'] = Object.assign({}, D['users/u-tiaanbccoza/items/sheet-2026-12-04'], { jobs: [{ customer: 'SPIER', hrs: 5 }] });
      D['users/u-abccoza/items/profile'] = { kind: 'profile', name: 'Office Admin', changed: 1 };                          // read before this person
      D['office/eq-paper-1'] = Object.assign({}, D['office/eq-paper-1'], { rows: [{ serial: 'P1' }, { serial: 'P2' }] });  // a paper job
      D['settings/email'] = { url: 'https://script.example/y' };                                                           // a setting
      D['jobs/J0'] = { card: 'C0', customer: 'NEW JOB', tech: 'tiaan@bc.co.za', date: '2026-12-05', status: 'planned' };   // created
      delete D['jobs/J7'];                                                                                                 // removed
      } } }));
  r = await RUN(p);
  const chg = r.m.changedDuring.map(x => x.path + ':' + x.change);
  check('F1 a job, a time sheet, a paper job and a setting changed during pass 1: in their latest form and listed', ['jobs/J1:changed', 'users/u-abccoza/items/profile:changed', 'office/eq-paper-1:changed', 'settings/email:changed'].every(x => chg.includes(x)) && r.m.passes === 3 && r.m.quiet, JSON.stringify(chg));
  check('F2 a job created and another removed during pass 1: the new one present, the removed one listed', !!r.m.records['jobs/J0'] && !r.m.records['jobs/J7'] && chg.includes('jobs/J0:added') && chg.includes('jobs/J7:removed'), JSON.stringify(chg));
  const latest = await p.evaluate(async ([kf, PW]) => { const z = await (await BCBackup.loadZip()).loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW)));
    const j = JSON.parse(await z.file('records/jobs.json').async('string')); return j.docs.J1.status + '|' + j.docs.J1.note; }, [KS.kf, PW]);
  check('F1 the backup holds the latest version of a record changed during pass 1', latest === 'busy|changed in pass 1', latest);
  // ---------------- F3: changes after the last pass are in the next backup ----------------
  DB['jobs/J2'] = Object.assign({}, DB['jobs/J2'], { note: 'after the backup' });
  const before = await p.evaluate(async ([kf, PW]) => { const z = await (await BCBackup.loadZip()).loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW))); return JSON.parse(await z.file('records/jobs.json').async('string')).docs.J2.note || null; }, [KS.kf, PW]);
  const r2 = await RUN(p);
  const after = await p.evaluate(async ([kf, PW]) => { const z = await (await BCBackup.loadZip()).loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW))); return JSON.parse(await z.file('records/jobs.json').async('string')).docs.J2.note || null; }, [KS.kf, PW]);
  check('F3 a change made after the last pass is not in that backup, and is in the next one', before === null && after === 'after the backup', before + ' / ' + after);
  // ---------------- F4: changes all the time ----------------
  DB = seed(); let tick = 0;
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { if (pth === 'jobs') { tick++; D['jobs/J3'] = Object.assign({}, D['jobs/J3'], { tick }); } } }));
  r = await RUN(p);
  check('F4 changes all the time: the backup ends after 4 passes, lists the record still changing, counts correct', r.m.passes === 4 && !r.m.quiet && r.m.changedDuring.filter(x => x.path === 'jobs/J3').length === 3 && r.m.collections.every(c => c.count === c.serverCount), JSON.stringify({ passes: r.m.passes, quiet: r.m.quiet, chg: r.m.changedDuring.map(x => x.path) }));
  check('F4 still changing after the 4th pass → INCOMPLETE ("NOT STABLE"), no matched passes, gate NOT MET', r.status === 'INCOMPLETE' && /^NOT STABLE/.test(r.m.problems[0]) && !r.m.stability.stable && r.m.stability.matchedPasses === null && r.m.stability.secondPassStartedAt === null && !r.m.gate.met && /Export: NOT STABLE/.test(r.summary.text), JSON.stringify(r.m.problems));
  c = await CHECK(p, r, 'pw', true); check('F4 check of the not-stable backup: FAILS and says why', !c.pass && c.bad.some(x => /INCOMPLETE.*NOT STABLE/.test(x)), c.bad.join(' | '));
  // ---------------- F5: a record added on a page already read ----------------
  DB = seed(); let added = false;
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { const a = (body.w || []).find(x => x.t === 'after'); if (pth === 'jobs' && a && a.v === 'J2' && !added) { added = true; D['jobs/J1a'] = { card: 'C1a', customer: 'ADDED BEHIND THE READER', tech: 'tiaan@bc.co.za', date: '2026-12-01', status: 'planned' }; } } }));
  r = await RUN(p, { pageSize: 2 });
  check('F5 paging (2 per page): a record added on a page already read is caught by pass 2', !!r.m.records['jobs/J1a'] && r.m.changedDuring.some(x => x.path === 'jobs/J1a' && x.change === 'added' && x.pass === 2), JSON.stringify(r.m.changedDuring));
  // ---------------- F7: changes in pass 2 to records NOT yet read in that pass (added, changed, removed) ----------------
  DB = seed(); let jobsReads = 0;
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { if (pth === 'jobs' && ++jobsReads === 2) {   // the start of pass 2: the people's records are read later in this pass
      D['users/u-tiaanbccoza/items/sheet-2026-12-04'] = Object.assign({}, D['users/u-tiaanbccoza/items/sheet-2026-12-04'], { jobs: [{ customer: 'SPIER', hrs: 7 }] });
      delete D['users/u-johanbccoza/items/sheet-2026-12-03']; D['users/u-johanbccoza/items/sheet-2026-12-05'] = { kind: 'sheet', date: '2026-12-05', jobs: [] }; } } }));
  r = await RUN(p); { const chg = r.m.changedDuring.map(x => x.path + ':' + x.change + ':' + x.pass);
    check('F7 changed, removed and added in pass 2 (before being read) → found by comparing pass 2 with pass 1; passes 2 and 3 matched (stable two-pass export)', ['users/u-tiaanbccoza/items/sheet-2026-12-04:changed:2', 'users/u-johanbccoza/items/sheet-2026-12-03:removed:2', 'users/u-johanbccoza/items/sheet-2026-12-05:added:2'].every(x => chg.includes(x)) && r.m.passes === 3 && r.status === 'COMPLETE' && r.m.stability.matchedPasses.join() === '2,3' && r.m.stability.secondPassStartedAt === r.m.stability.passStarts[2].at && !r.m.records['users/u-johanbccoza/items/sheet-2026-12-03'] && !!r.m.records['users/u-johanbccoza/items/sheet-2026-12-05'], JSON.stringify(chg)); }
  // ---------------- F8: a change in the LAST pass to a record already read in it (between collection reads) ----------------
  DB = seed(); let usersReads = 0;
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { if (pth === 'users' && ++usersReads === 2) D['jobs/J4'] = Object.assign({}, D['jobs/J4'], { status: 'changed after jobs were read in pass 2' }); } }));
  r = await RUN(p);
  { const inCopy = await p.evaluate(async ([kf, PW]) => { const z = await (await BCBackup.loadZip()).loadAsync(await BCCrypto.openFile(LAST.files[0].bytes, await BCCrypto.unlockWithPassword(kf, PW))); return JSON.parse(await z.file('records/jobs.json').async('string')).docs.J4.status; }, [KS.kf, PW]);
    check('F8 a record changed in pass 2 after its collection was read (between collection reads): passes 1 and 2 matched; the copy holds the old J4 that both passes read; the change came after pass 2 started and is in the next backup', r.m.passes === 2 && r.m.stability.stable && r.m.stability.secondPassStartedAt === r.m.stability.passStarts[1].at && inCopy === 'done' && DB['jobs/J4'].status !== 'done', inCopy);
    const nx = await RUN(p); check('F8 the next backup has the new J4', nx.status === 'COMPLETE' && nx.m.records['jobs/J4'] && nx.m.records['jobs/J4'] !== r.m.records['jobs/J4']); }
  // ---------------- F9: after the last pass, before the server counts ----------------
  DB = seed(); let counted = false;
  ({ p, ctl } = await admin(DB, { onCount: (pth, body, D) => { if (pth === 'jobs' && !counted) { counted = true; D['jobs/J9'] = { card: 'C9', customer: 'ADDED AFTER THE LAST PASS', status: 'planned' }; } } }));
  r = await RUN(p);
  check('F9 a record added after the last pass but before the counts → the server count differs → INCOMPLETE (never silently missing)', r.status === 'INCOMPLETE' && r.m.problems.some(x => /^jobs: 7 read but the server counts 8/.test(x)) && !r.m.gate.met, JSON.stringify(r.m.problems));
  // ---------------- F10: the known limit, shown honestly ----------------
  DB = seed(); let uR = 0, jR = 0; const orig5 = JSON.stringify(DB['jobs/J5']);
  ({ p, ctl } = await admin(DB, { onList: (pth, body, D) => { if (pth === 'users' && ++uR === 1) D['jobs/J5'] = Object.assign({}, D['jobs/J5'], { status: 'briefly changed' });   // after J5 was read in pass 1
      if (pth === 'jobs' && ++jR === 2) D['jobs/J5'] = JSON.parse(orig5); } }));                                                                                // undone before pass 2 reads it
  r = await RUN(p);
  check('F10 KNOWN LIMIT (documented; not a point-in-time snapshot): a record changed AND changed back between its two reads is not detected – the two passes still match', r.m.passes === 2 && r.m.quiet && !r.m.changedDuring.length && r.m.stability.pointInTimeSnapshot === false && /changing and changing back between its two reads/.test(r.m.stability.limits), JSON.stringify(r.m.changedDuring));
  // ---------------- F6 + P12: stopped during pass 2 → a new run from pass 1; nothing half-made is used ----------------
  DB = seed(); let pass1Done = false, cut = false, ctlRef = null;
  ({ p, ctl } = await admin(DB, { onList: (pth) => { if (pth === 'users/u-johanbccoza/items' && !pass1Done) { pass1Done = true; return; } if (pass1Done && pth === 'office' && !cut) { cut = true; ctlRef.offline = true; } } }));
  ctlRef = ctl;
  const stopped = await RUN(p);
  check('F6 the backup stopped in pass 2 (connection lost): FAILED, no file made', stopped.error === 'offline' && !stopped.files, JSON.stringify(stopped));
  ctl.offline = false; await p.waitForTimeout(1000);
  const again = await RUN(p), again2 = await RUN(p);
  check('F6 the next backup starts again from pass 1 as a new run and completes', again.status === 'COMPLETE' && again.m.runId !== again2.m.runId && again.m.passes >= 2);
  const hd = f => Buffer.from(f.b64, 'base64'), hdrA = hd(again.files[0]), hdrB = hd(again2.files[0]);
  check('P12 a new run makes its files again with a new key and a new nonce prefix (never continues a half-made file)', !hdrA.subarray(33, 545).equals(hdrB.subarray(33, 545)) && !hdrA.subarray(545, 552).equals(hdrB.subarray(545, 552)));
  // ---------------- offline and unreadable person ----------------
  ctl.offline = true; const off = await RUN(p); ctl.offline = false;
  check('offline from the start: FAILED with the reason, nothing made', off.error === 'offline' && /No connection/.test(off.msg), JSON.stringify(off));
  DB = seed(); ({ p, ctl } = await admin(DB, { readDenied: pth => pth === 'users/u-johanbccoza/items' }));
  r = await RUN(p);
  check('a person whose records cannot be read: INCOMPLETE, naming the person', r.status === 'INCOMPLETE' && r.m.problems.some(x => /Johan Smit/.test(x)) && /COULD NOT BE READ/.test(r.summary.text), JSON.stringify(r.m.problems));
  c = await CHECK(p, r, 'pw', true); check('check of an INCOMPLETE backup: FAILS and says why', !c.pass && c.bad.some(x => /INCOMPLETE/.test(x)), c.bad.join(' | '));
  // ---------------- a large backup in parts of at most 120 MB ----------------
  for (const x of b.contexts()) await x.close();   // free the earlier pages first: the office PC runs one backup at a time
  DB = seed(); const big = 'data:image/jpeg;base64,' + Buffer.alloc(45 * 1048576, 7).toString('base64');
  for (let i = 0; i < 6; i++) DB['users/u-tiaanbccoza/items/eqp-big' + i] = { kind: 'eqphoto', data: big };
  ({ p, ctl } = await admin(DB));
  // large: the files stay in the page (as on the office PC); only names and sizes come back to the test
  r = await p.evaluate(async kf => { const x = await BCBackup.run({ keyFile: kf }); window.LAST = x; return { status: x.status, files: x.files.map(f => ({ name: f.name, size: f.size })) }; }, KS.kf);
  check('large backup (≈270 MB of photos): split into parts of at most 120 MB of contents', r.files.length === 3 && r.files.every(f => f.size < 121 * 1048576), JSON.stringify(r.files.map(f => f.name + ' ' + f.size)));
  const CHECKL = (n, how) => p.evaluate(async ([kf, n, how, words, PW]) => { const res = await BCBackupCheck.check({ files: LAST.files.slice(0, n).map(f => ({ name: f.name, bytes: f.bytes })), keyFile: kf, summaryText: LAST.summary.text, password: how === 'pw' ? PW : undefined, recovery: how === 'rc' ? words : undefined });
    return { pass: res.pass, bad: res.bad, rebuilt: res.rebuilt }; }, [KS.kf, n, how, KS.words, PW]);
  c = await CHECKL(3, 'rc'); check('large backup: every part opens with the recovery code and checks PASS', c.pass, c.bad.join(' | '));
  c = await CHECKL(2, 'pw');
  check('large backup: a missing part FAILS the check', !c.pass && c.bad.some(x => /not chosen|missing/.test(x)), c.bad.join(' | '));
  check('no page errors', !p._errs.length, p._errs.join(' | '));
  fs.writeFileSync(path.join(os.tmpdir(), 'data-export-results.json'), JSON.stringify({ when: new Date().toISOString(), pass, fail, results }, null, 1));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
