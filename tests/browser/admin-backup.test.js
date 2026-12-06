// Admin → Settings → Data backup (Stage 1, build step 1), end to end in the real Admin page:
//  · owner-only setup: password rules, 24-word recovery code, sheet printed (never saved), 4-word check (a wrong word sends
//    the owner back to print), test file opened with the password and with the recovery code after reloads, a wrong
//    password refused, key file downloaded; a non-owner admin cannot set it up
//  · E11: no password or recovery words anywhere – localStorage, sessionStorage, IndexedDB, the server, the downloads
//  · the first complete backup downloaded from Admin – READ-ONLY (no write to the server while the tab is used)
//  · the second-device check: the stand-alone "Open backup file" page, opened from a file in a fresh browser with NO
//    network, opens the backup with the recovery code and with the password (PASS), refuses a wrong password and a
//    damaged file (FAIL); a second admin computer loads the key file and checks the backup in Admin (PASS)
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-backup.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..'), OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-admin-')), SHOTS = process.env.SHOTS || OUT;
const JPG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'icons/logo-wide.jpg')).toString('base64');
const PNG = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/favicon-32.png')).toString('base64');
const PW = 'harbour lantern pebble violin', WRONG = 'harbour lantern pebble viola';
function seed() { const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za': { owner: true, name: 'Owner Person' }, 'admins/b@bc.co.za': { owner: false },
    'settings/technicians': { list: [{ id: 't1', name: 'Tiaan van Tonder', email: 'tiaan@bc.co.za', sig: PNG }], emails: ['tiaan@bc.co.za'] },
    'register/SPIER': { client: 'SPIER', items: [{ serial: 'SP1', desc: 'Chain block' }] },
    'office/eq-paper-1': { kind: 'equipment', paper: true, customer: 'PAPER CO', rows: [{ serial: 'P1' }] },
    'users/u-abccoza': { email: 'a@bc.co.za', name: 'Owner Person' }, 'users/u-bbccoza': { email: 'b@bc.co.za', name: 'Second Admin' }, [U]: { email: 'tiaan@bc.co.za', name: 'Tiaan van Tonder' },
    'users/u-abccoza/items/profile': { kind: 'profile', name: 'Owner Person' }, 'users/u-bbccoza/items/profile': { kind: 'profile', name: 'Second Admin' },
    [U + '/items/profile']: { kind: 'profile', name: 'Tiaan van Tonder', signature: PNG, savedAt: '2026-12-04T15:00:00Z' },
    [U + '/items/sheet-2026-12-04']: { kind: 'sheet', date: '2026-12-04', jobs: [{ customer: 'SPIER', hrs: 3 }], savedAt: '2026-12-04T16:00:00Z' },
    [U + '/items/eqp-ph1']: { kind: 'eqphoto', data: JPG },
    [U + '/items/cr-CR1.1']: { kind: 'crane', job: 'C1', state: { f: { customer: 'SPIER', docno: 'CR1.1' }, photo: { q3: { src: JPG } }, sig: { sigEng: PNG } } } };
  for (let i = 1; i <= 4; i++) DB['jobs/J' + i] = { card: 'C' + i, customer: 'CLIENT ' + i, tech: 'tiaan@bc.co.za', date: '2026-12-0' + i, status: 'done' };
  return DB; }

(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const results = [];
  const check = (n, ok, x) => { ok ? pass++ : fail++; results.push({ n, ok }); console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + String(x).slice(0, 400) : '')); };
  const DB = seed(); const before = JSON.stringify(DB);
  async function adminPage(email, opts) { opts = opts || {};
    const ctx = await b.newContext(Object.assign({ serviceWorkers: 'block', acceptDownloads: true }, opts.ctx || {})); const ctl = await fake(ctx, DB, {}); await ctx.route(/fonts\.g/, r => r.abort());
    // the printer: the sheet window's print() is caught so the test can read what would go to paper
    await ctx.addInitScript(() => { const o = window.open; window.open = function () { const w = o.apply(window, arguments); if (w) { const ww = w; window.__pw = ww; ww.print = () => { window.__printed = (window.__printed || []).concat([ww.document.documentElement.outerHTML]); }; } return w; }; });
    const p = await ctx.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(String(e))); p._dl = []; p._loads = 0; p.on('load', () => p._loads++);
    p.on('download', async d => { const dir = path.join(OUT, email.split('@')[0]); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, d.suggestedFilename()); await d.saveAs(f); p._dl.push(f); });
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1200);
    await p.goto(B + 'admin/'); await p.waitForSelector('[data-tab="techs"]', { timeout: 20000 });
    await p.click('button.gear'); await p.waitForSelector('[data-tab="databackup"]'); await p.click('[data-tab="databackup"]');
    await p.waitForSelector('#bkKey', { timeout: 20000 }); return { p, ctl, ctx }; }
  // screenshots for the reviewer: from the top of the page (so the fixed header is not drawn half-way down)
  const shot = async (pg, name) => { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(150); await pg.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };
  const waitDl = async (p, n, ms) => { const t = Date.now(); while (p._dl.length < n && Date.now() - t < (ms || 20000)) await p.waitForTimeout(200); return p._dl.slice(); };
  const setupMsg = p => p.$eval('#bkSetMsg', e => e.textContent).catch(() => '');

  // ---------------- a non-owner admin cannot set it up ----------------
  { const { p, ctx } = await adminPage('b@bc.co.za');
    const t = await p.$eval('#bkKey', e => e.innerText);
    check('non-owner admin: no "Set up backup encryption" button, only "Load the key file"', !(await p.$('#bkSetup')) && /Ask the owner/.test(t) && (await p.$('#bkKeyLoad')), t);
    check('non-owner admin: "Download data backup" is disabled until a key is loaded', await p.$eval('#bkGo', e => e.disabled));
    await ctx.close(); }

  // ---------------- the owner sets up backup encryption ----------------
  const { p, ctl, ctx } = await adminPage('a@bc.co.za'); await p.waitForTimeout(1500);   // the page-open "last seen" stamp of this first open has landed
  const w0 = (ctl.writeLog || []).length, l0 = p._loads, before2 = JSON.stringify(DB), seen0 = (DB['users/u-abccoza'] || {}).seen;
  ctl.serverSkew = -5 * 60 * 1000;   // this computer's clock is 5 minutes fast: every time must still be the server's
  // can any of the 24 words be seen on the page? A word that is not ordinary page or app text must not appear anywhere in the
  // page (text or code); a word that is (e.g. "again", "file") must not stand on its own in any element or box, and no two
  // words may appear side by side in their order.
  const VOCAB = (fs.readFileSync(path.join(ROOT, 'shared/backup-ui.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'admin/index.html'), 'utf8') + await p.evaluate(() => document.body.innerText + document.body.innerHTML)).toLowerCase();
  const re = w => new RegExp('(^|[^a-z])' + w + '([^a-z]|$)');
  const baseLeaf = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => !e.children.length).map(e => (e.textContent || '').trim().toLowerCase()));   // e.g. the "Check" button
  const seen = async ws => { const r = await p.evaluate(() => ({ t: (document.body.innerText + ' ' + document.body.innerHTML).toLowerCase(),
      leaf: [...document.querySelectorAll('body *')].filter(e => !e.children.length).map(e => (e.textContent || '').trim().toLowerCase()),
      vals: [...document.querySelectorAll('input, textarea')].map(e => e.value.toLowerCase()) }));
    const bad = ws.filter(w => (!re(w).test(VOCAB) && re(w).test(r.t)) || (r.leaf.includes(w) && !baseLeaf.includes(w)) || r.vals.some(v => re(w).test(v)));
    ws.slice(0, -1).forEach((w, i) => { if (new RegExp(w + '[^a-z]{1,40}' + ws[i + 1] + '([^a-z]|$)').test(r.t)) bad.push(w + ' ' + ws[i + 1]); });
    return bad; };
  await shot(p, 'bk-1-not-set-up.png');
  check('owner: "Set up backup encryption" shown; backup disabled', (await p.$('#bkSetup')) && await p.$eval('#bkGo', e => e.disabled));
  await p.click('#bkSetup'); await p.waitForSelector('#bkPw1'); await shot(p, 'bk-1b-setup-password.png');
  await p.fill('#bkPw1', 'short one'); await p.fill('#bkPw2', 'short one'); await p.click('#bkMake');
  check('password rule: under 16 characters refused', /16/.test(await setupMsg(p)), await setupMsg(p));
  await p.fill('#bkPw1', 'bluecranes backup 2026x'); await p.fill('#bkPw2', 'bluecranes backup 2026x'); await p.click('#bkMake');
  check('password rule: containing "Blue Cranes" refused', /blue ?cranes/i.test(await setupMsg(p)), await setupMsg(p));
  await p.fill('#bkPw1', PW); await p.fill('#bkPw2', PW + 'x'); await p.click('#bkMake');
  check('password rule: the two must match', /not the same/.test(await setupMsg(p)));
  await p.fill('#bkPw2', PW); await p.click('#bkMake'); await p.waitForSelector('.bkshow li', { timeout: 60000 });
  const words = await p.$$eval('.bkshow li', l => l.map(x => x.textContent));
  const kid = await p.evaluate(() => JSON.parse(sessionStorage.getItem('BlueCranesBackupSetup')).kf.keyId);
  check('24 recovery words shown once, with the key ID ' + kid, words.length === 24 && /^BK-[0-9A-F]{4}-[0-9A-F]{4}$/.test(kid), words.length);
  await shot(p, 'bk-2-recovery-words.png');
  check('"Next" is not offered until the sheet is printed', !(await p.$('#bkToCheck')));
  await p.click('#bkPrint'); await p.waitForTimeout(800);
  { const left = await seen(words), gone = await p.$('#bkWordsGone'), pw = await p.evaluate(() => { const w = window.__pw; return !w || w.closed || !w.document.body || w.document.body.innerHTML === ''; });
    check('after printing: all 24 words removed from the page at once (none visible in the text or the page code); the print window is cleared and closed', !left.length && !(await p.$('.bkshow')) && gone && /removed from this screen/.test(await p.$eval('#bkWordsGone', e => e.innerText)) && pw, 'still seen: ' + left.join(', ') + ' / print window cleared: ' + pw);
    { const all = await p.evaluate(() => (JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage)) + location.href).toLowerCase());
      const pairs = words.slice(0, -1).filter((w, i) => new RegExp('(^|[^a-z])' + w + '[^a-z]{1,6}' + words[i + 1] + '([^a-z]|$)').test(all));
      check('after printing: the words are not in localStorage, sessionStorage or the address (as a list, a phrase or two side by side)', !pairs.length && !all.includes(words.join(' ')) && !all.includes(JSON.stringify(words)), pairs.join(' | ')); }
    await shot(p, 'bk-2b-after-print.png'); }
  const printed = await p.evaluate(() => window.__printed || []);
  check('the recovery sheet goes to the printer: 2 copies, all 24 words in order, the key ID, no password', printed.length === 1 && (printed[0].match(/Backup recovery sheet<\/h1>/g) || []).length === 2 && words.every(w => printed[0].includes('>' + w + '<')) && printed[0].includes(kid) && !printed[0].includes(PW));
  check('the sheet is never saved as a file (no download while printing)', p._dl.length === 0, p._dl.join(', '));
  // a wrong word on the paper sends the owner back to print
  await p.click('#bkToCheck'); await p.waitForSelector('[data-ask]');
  let asks = await p.$$eval('[data-ask]', l => l.map(x => +x.dataset.ask));
  check('the check asks for 4 different words, words not on screen', asks.length === 4 && new Set(asks).size === 4 && !(await p.$('.bkshow')));
  for (const n of asks) await p.fill('[data-ask="' + n + '"]', n === asks[0] ? 'zoo' === words[n] ? 'abandon' : 'zoo' : words[n]);
  await p.click('#bkAskGo'); await p.waitForTimeout(400);
  check('a wrong word: back to print, with a message to shred the bad copy; the words are NOT shown again; "Next" waits for a reprint', (await p.$('#bkPrintAgain')) && /wrong/.test(await p.$eval('#bkKeyMsg', e => e.textContent)) && !(await seen(words)).length && await p.$eval('#bkToCheck', e => e.disabled));
  await p.click('#bkPrintAgain'); await p.waitForTimeout(500);
  { const pr2 = await p.evaluate(() => window.__printed || []);
    check('"Print again" prints all 24 words from memory without showing them; the page still shows none', pr2.length === 2 && words.every(w => pr2[1].includes('>' + w + '<')) && !(await seen(words)).length && !(await p.$eval('#bkToCheck', e => e.disabled))); }
  await p.click('#bkToCheck'); await p.waitForSelector('[data-ask]'); await shot(p, 'bk-2c-paper-check.png');
  asks = await p.$$eval('[data-ask]', l => l.map(x => +x.dataset.ask));
  for (const n of asks) await p.fill('[data-ask="' + n + '"]', n % 2 ? words[n].toUpperCase() : ' ' + words[n] + ' ');
  await Promise.all([p.waitForNavigation({ timeout: 30000 }), p.click('#bkAskGo')]); await p.waitForSelector('#bkTpw', { timeout: 20000 }); await shot(p, 'bk-2d-test1-password.png');
  check('4 right words (any case, spaces) → test file made, page reloaded, asks for the password', true);
  check('after the reload the recovery words are gone from the page', !(await p.$('.bkshow')) && !(await p.content()).includes(words.slice(0, 4).join('</li><li>')));
  await p.fill('#bkTpw', WRONG); await p.click('#bkTpwGo'); await p.waitForTimeout(3000);
  check('test 1: a wrong password does not open the test file', /Wrong password/.test(await setupMsg(p)), await setupMsg(p));
  await p.fill('#bkTpw', PW); await Promise.all([p.waitForNavigation({ timeout: 30000 }), p.click('#bkTpwGo')]); await p.waitForSelector('#bkTrc input', { timeout: 20000 }); await shot(p, 'bk-2e-test2-recovery-code.png');
  check('test 1: the password opens the test file → reload → recovery code', true);
  await p.fill('#bkTrc input[data-w="0"]', words.slice(0, 23).join(' ')); await p.fill('#bkTrc input[data-w="23"]', words[23].slice(0, 4));
  await Promise.all([p.waitForNavigation({ timeout: 30000 }), p.click('#bkTrcGo')]); await p.waitForSelector('#bkTw', { timeout: 20000 }); await shot(p, 'bk-2f-test3-wrong-password.png');
  check('test 2: the 24 words (pasted at once; the last typed as 4 letters) open the test file → reload', true);
  await p.fill('#bkTw', PW); await p.click('#bkTwGo'); await p.waitForTimeout(2500);
  check('test 3: the RIGHT password is not accepted as the "wrong password" test', /right password/.test(await setupMsg(p)));
  await p.fill('#bkTw', WRONG); await p.click('#bkTwGo'); await p.waitForSelector('#bkKeyDl', { timeout: 20000 });
  const keyDl = (await waitDl(p, 1)).find(f => /backup-key-BK-/.test(f));
  const kf = keyDl && JSON.parse(fs.readFileSync(keyDl, 'utf8'));
  check('ready: key file downloaded (backup-key-' + kid + '.json), tested with password, recovery code and a wrong password', kf && kf.keyId === kid && kf.tested && kf.tested.pw && kf.tested.rc && kf.tested.wrongRefused && kf.tested.by === 'a@bc.co.za', keyDl);
  { const near = t => Math.abs(Date.parse(t) - (Date.now() - 300000)) < 120000;
    check('key file test times are server time, not this computer\'s (5 min fast) clock', kf && kf.tested.clock === 'server' && near(kf.tested.at) && near(kf.tested.password) && near(kf.tested.recovery), kf && JSON.stringify(kf.tested)); }
  check('ready: the status says "Ready" with the key ID', /Ready/.test(await p.$eval('#bkKey', e => e.innerText)) && (await p.$eval('#bkKey', e => e.innerText)).includes(kid));
  await shot(p, 'bk-3-ready.png');

  // ---------------- the first complete backup ----------------
  await p.waitForTimeout(1500); const wGo = (ctl.writeLog || []).length, lGo = p._loads;   // everything before the click has landed
  await p.click('#bkGo'); await p.waitForSelector('#bkOut .bkres', { timeout: 120000 });
  await p.waitForTimeout(1500); const wDone = (ctl.writeLog || []).length, lDone = p._loads;
  const outT = await p.$eval('#bkOut', e => e.innerText);
  const dl = await waitDl(p, 3); const parts = dl.filter(f => /\.bcbackup$/.test(f)), sumF = dl.find(f => /-summary\.txt$/.test(f));
  check('first complete backup: COMPLETE (stable two-pass export, not a point-in-time snapshot), the backup file and the summary downloaded', /COMPLETE/.test(outT) && !/INCOMPLETE/.test(outT) && /Stable two-pass export: read passes 1 and 2 matched, record by record\. Not a point-in-time snapshot/.test(outT) && !/consisten|atomic/i.test(outT) && parts.length === 1 && sumF, outT);
  const sum = sumF ? fs.readFileSync(sumF, 'utf8') : '';
  check('summary names the file with its SHA-256 and the key ID', parts[0] && sum.includes(path.basename(parts[0])) && sum.includes(kid), sum.slice(0, 300));
  { const st = (sum.match(/Started: (\S+)/) || [])[1], tr = ctl.timeReads || [];
    check('first backup: start and end are server time (this computer\'s 5-minute-fast clock is shown beside it)', st && Math.abs(Date.parse(st) - (Date.now() - 300000)) < 120000 && /server time \(Firestore read time, read-only\)/.test(sum) && /300 seconds fast/.test(sum) && /Timestamps VERIFIED \(server time\) – this computer's clock is 300 seconds fast/.test(outT), (sum.match(/Started.*\r?\n.*\r?\n?.*/) || [''])[0]);
    check('server time is read only from the owner\'s own users record, with their sign-in (POST batchGet – a read)', tr.length >= 2 && tr.every(x => x.method === 'POST' && x.docs.length === 1 && /\/documents\/users\/u-abccoza$/.test(x.docs[0]) && x.auth === 'Bearer tok:a@bc.co.za'), JSON.stringify(tr.slice(0, 2))); }
  { const g = await p.$eval('#bkGate', e => e.innerText).catch(() => '');
    check('after the backup: the real Google Drive check is shown as NOT finished – upload, download on a different device, check with the password AND the recovery code', /Not finished yet/.test(g) && /business Google Drive/.test(g) && /different/.test(g) && /drive\.google\.com/.test(g) && /password/.test(g) && /recovery code/.test(g), g); }
  await shot(p, 'bk-4-backup-done.png');
  // Opening Admin has always stamped the admin's own "last seen" time on users/{uid} (shared/app.js, unchanged). The setup's
  // reloads open Admin again, so that stamp is the only write allowed; the backup code itself writes nothing.
  // Two different things, tested separately:
  //  (a) the BACKUP PROCESS: from the click on "Download data backup" until its result – no write at all, no page load
  //  (b) the EXISTING ADMIN PAGE (shared/app.js line 66, unchanged): each time Admin is opened it stamps the admin's own
  //      "last seen" on users/{uid}. The setup reloads Admin 3 times, so 3 stamps – one per page open, nothing else.
  check('BACKUP PROCESS: no write at all from the click on "Download data backup" to its result (0 writes, no page load)', wDone === wGo && lDone === lGo, (ctl.writeLog || []).slice(wGo, wDone).join(', '));
  { const wd = (ctl.writeDetail || []).slice(w0), opens = p._loads - l0;
    const isSeen = x => x.op === 'set' && x.path === 'users/u-abccoza' && x.merge && x.keys.join() === 'email,name,seen' && x.data.email === 'a@bc.co.za' && x.data.name === 'Owner Person' && /^\d{4}-\d\d-\d\dT/.test(x.data.seen);
    const isReg = x => /^register\//.test(x.path), seenW = wd.filter(isSeen), regW = wd.filter(isReg), other = wd.filter(x => !isSeen(x) && !isReg(x));
    const inBackup = (ctl.writeDetail || []).slice(wGo, wDone);
    check('ADMIN PAGE (existing, unchanged) – "last seen": one stamp per Admin page open (' + opens + ' opens, ' + seenW.length + ' stamps), each a merge of email, name and seen on the admin\'s OWN users record', seenW.length === opens && opens === 3,
      JSON.stringify(seenW.map(x => x.keys)));
    check('ADMIN PAGE (existing, unchanged) – client-register refresh: the only other writes are to register/… (the shared client inventories Admin rebuilds about 5 s after opening, at most every 6 hours per computer): ' + regW.length + ' write(s), none during the backup', !other.length && !inBackup.some(isReg),
      JSON.stringify(regW.map(x => x.op + ' ' + x.path)) + ' other: ' + JSON.stringify(other.map(x => x.op + ' ' + x.path)));
    check('ADMIN PAGE: the "last seen" stamps change only the "seen" time (email and name stay the same)', (DB['users/u-abccoza'] || {}).seen !== seen0 && (DB['users/u-abccoza'] || {}).email === 'a@bc.co.za' && (DB['users/u-abccoza'] || {}).name === 'Owner Person'); }
  const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete (c['users/u-abccoza'] || {}).seen; Object.keys(c).filter(k => /^register\//.test(k)).forEach(k => delete c[k]); return JSON.stringify(c); };
  check('every record on the server unchanged apart from those two existing Admin-page writes (jobs, office, settings, admins, people, every technician\'s records)', strip(DB) === strip(JSON.parse(before2)));
  check('the "last data backup" line shows after the backup', await p.evaluate(() => !!localStorage.getItem('BlueCranesLastDataBackup')));

  // ---------------- E11: no secret anywhere ----------------
  const store = await p.evaluate(async () => { const out = { ls: {}, ss: {}, idb: [] };
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.ls[k] = localStorage.getItem(k); }
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); out.ss[k] = sessionStorage.getItem(k); }
    for (const d of (await indexedDB.databases())) { const db = await new Promise((ok, no) => { const r = indexedDB.open(d.name); r.onsuccess = () => ok(r.result); r.onerror = no; });
      for (const s of db.objectStoreNames) { const all = await new Promise(ok => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); });
        out.idb.push(JSON.stringify(all, (k, v) => v instanceof Blob ? '[blob]' : v)); } db.close(); }
    return out; });
  const ent = await p.evaluate(async w => { const e = await BCCrypto.entropyFromWords(w); return [BCCrypto.util.hex(e), BCCrypto.util.b64(e)]; }, words);
  const secrets = [PW, words.join(' '), words.join(','), JSON.stringify(words), words.slice(0, 6).join(' '), ent[0], ent[1]];
  const hay = { localStorage: JSON.stringify(store.ls), sessionStorage: JSON.stringify(store.ss), IndexedDB: store.idb.join('\n'), server: JSON.stringify(DB), downloads: dl.map(f => fs.readFileSync(f).toString('latin1')).join('\n') };
  const found = []; Object.keys(hay).forEach(w => secrets.forEach((s, i) => { if (hay[w].toLowerCase().includes(s.toLowerCase())) found.push(w + ':' + i); }));
  check('E11: password, recovery words and recovery entropy appear nowhere (localStorage, sessionStorage, IndexedDB, server, downloads)', !found.length, found.join(', '));
  check('the key is kept under a name a user change does not clear (BlueCranesBackupKey)', !!store.ls.BlueCranesBackupKey && !/^(dts-|bco|bc-|bc_)/.test('BlueCranesBackupKey'));
  check('no setup state left in sessionStorage', !store.ss.BlueCranesBackupSetup);

  // the stand-alone page, made from Admin
  await p.click('#bkTools'); const tools = (await waitDl(p, dl.length + 1)).find(f => /Open backup file\.html$/.test(f));
  check('"Open backup file" page downloaded from Admin (one file, everything inside)', tools && fs.statSync(tools).size > 100000 && !/src="\.\.\//.test(fs.readFileSync(tools, 'utf8')), tools);
  check('owner page: no page errors', !p._errs.length, p._errs.join(' | '));
  await ctx.close();

  // ---------------- second device: the stand-alone page, no network at all ----------------
  { const c2 = await b.newContext({ offline: true, acceptDownloads: true }); await c2.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    const q = await c2.newPage(); const errs = []; q.on('pageerror', e => errs.push(String(e))); const net = []; q.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) net.push(r.url()); });
    await q.setViewportSize({ width: 390, height: 900 });
    await q.goto('file://' + tools); await q.waitForSelector('#ckGo', { timeout: 20000 });
    check('second device: the page offers NO way to save an unencrypted copy (no save box, no ZIP button, nothing in its code that builds one)', !(await q.$('#saveBox')) && !(await q.$('#saveZip')) && await q.evaluate(() => !/save the opened|NOT-ENCRYPTED|OPENED-|saveZip|unencrypted copy\?/i.test(document.documentElement.outerHTML)));
    const open = async (how, secret, files) => { await q.setInputFiles('#ckFiles', files || parts.concat([sumF])); await q.setInputFiles('#ckKey', keyDl);
      await q.check('input[name="ckHow"][value="' + how + '"]');
      if (how === 'pw') await q.fill('#ckPw', secret); else { await q.fill('#ckRc input[data-w="0"]', ''); for (let i = 0; i < 24; i++) await q.fill('#ckRc input[data-w="' + i + '"]', secret[i]); }
      await q.click('#ckGo'); await q.waitForFunction(() => /PASS|FAIL/.test((document.getElementById('ckOut') || {}).innerText || ''), null, { timeout: 120000 });
      return q.$eval('#ckOut', e => e.innerText); };
    let t = await open('rc', words);
    check('second device (offline, from the file): opened with the RECOVERY CODE – PASS', /✓ PASS/.test(t) && /SHA-256 matches the summary/.test(t) && /records: SHA-256 identical/.test(t), t);
    { const dl = []; q.on('download', d => dl.push(d.suggestedFilename()));
      const after = await q.evaluate(() => { const r = window.BCBackupUI.lastCheck(); return { opened: r && 'opened' in r, keys: r ? Object.keys(r) : [], save: !!document.querySelector('#saveBox, #saveZip'), btns: [...document.querySelectorAll('button')].map(b => b.innerText).filter(t => /save|zip|download/i.test(t)) }; });
      await q.waitForTimeout(500);
      check('second device: after a PASS there is still no option to save an unencrypted copy, no download, and the check keeps no opened records or photos', !after.opened && !after.save && !after.btns.length && !dl.length, JSON.stringify(after) + ' downloads: ' + dl.join(', ')); }
    await shot(q, 'bk-5-second-device-pass.png');
    t = await open('pw', PW);
    check('second device: opened with the PASSWORD – PASS', /✓ PASS/.test(t), t);
    t = await open('pw', WRONG);
    await shot(q, 'bk-5b-second-device-wrong-password.png');
    check('second device: a wrong password – FAIL, nothing shown', /✗ FAIL/.test(t) && !/records: SHA-256 identical/.test(t), t);
    const bad = path.join(OUT, 'damaged-' + path.basename(parts[0])); const by = fs.readFileSync(parts[0]); by[by.length - 100] ^= 1; fs.writeFileSync(bad, by);
    t = await open('pw', PW, [bad]);
    check('second device: a damaged backup file – FAIL', /✗ FAIL/.test(t), t);
    check('second device: no network request at all, no page errors', !net.length && !errs.length, net.concat(errs).join(' | '));
    await c2.close(); }

  // ---------------- second admin computer: load the key file, check in Admin ----------------
  { const { p: q, ctl: c3, ctx: x3 } = await adminPage('b@bc.co.za'); const w3 = (c3.writeLog || []).length;
    await q.setInputFiles('#bkKeyLoad', keyDl); await q.waitForSelector('#bkKeyDl', { timeout: 10000 });
    check('second admin computer: key file loaded → Ready, Download data backup enabled', /Ready/.test(await q.$eval('#bkKey', e => e.innerText)) && !(await q.$eval('#bkGo', e => e.disabled)));
    await q.setInputFiles('#ckFiles', parts.concat([sumF])); await q.check('input[name="ckHow"][value="pw"]'); await q.fill('#ckPw', PW); const wc0 = (c3.writeLog || []).length; await q.click('#ckGo');
    await q.waitForFunction(() => /PASS|FAIL/.test((document.getElementById('ckOut') || {}).innerText || ''), null, { timeout: 120000 });
    const t = await q.$eval('#ckOut', e => e.innerText); const wc1 = (c3.writeLog || []).length;
    check('CHECK PROCESS: no write at all from the click on "Check" to its result', wc1 === wc0, (c3.writeLog || []).slice(wc0, wc1).join(', '));
    check('the check shows the Stage 1 gate line for this backup: COMPLETE, stable two-pass export, timestamps VERIFIED server time; and the stable two-pass wording with its limit', /Stage 1 acceptance gate – this backup: COMPLETE, stable two-pass export, timestamps VERIFIED server time/.test(t) && /Stable two-pass export: read passes 1 and 2 matched, record by record\. Not a point-in-time snapshot/.test(t) && !/consisten|atomic|server as at/i.test(t), t.slice(-600));
    await shot(q, 'bk-6-check-pass-admin.png');
    check('second admin computer: Check a backup file (key already loaded) – PASS', /✓ PASS/.test(t), t);
    const fake2 = path.join(OUT, 'not-a-key.json'); fs.writeFileSync(fake2, JSON.stringify({ format: 'bco-backup-key', v: 1, keyId: 'BK-0000-0000', pub: kf.pub, tested: null }));
    await q.setInputFiles('#bkKeyLoad', fake2); await q.waitForTimeout(800);
    check('a key file that was never tested is refused; the loaded key stays', /never tested/.test(await q.$eval('#bkKeyMsg', e => e.textContent)) && JSON.parse(await q.evaluate(() => localStorage.getItem('BlueCranesBackupKey'))).keyId === kid);
    { const wd = (c3.writeDetail || []).slice(w3), bad = wd.filter(x => !/^register\//.test(x.path) && !(x.path === 'users/u-bbccoza' && x.merge && x.keys.join() === 'email,name,seen'));
      check('second admin computer: loading the key and checking wrote nothing (any writes are only the existing Admin-page "last seen" / client-register refresh); no page errors', !bad.length && !q._errs.length, JSON.stringify(bad.map(x => x.op + ' ' + x.path)) + ' ' + q._errs.join(' | ')); }
    await x3.close(); }

  await b.close();
  fs.writeFileSync(path.join(os.tmpdir(), 'admin-backup-results.json'), JSON.stringify({ pass, fail, results, shots: SHOTS }, null, 1));
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
