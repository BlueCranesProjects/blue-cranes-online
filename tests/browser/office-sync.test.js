// Two admins on two PCs (separate browsers), real shared/cloud.js on a fake Firestore that keeps offline writes queued
// like the real one and plays the Firebase rules for the office collection.
// Covers: a deleted paper job is never brought back by a save that was waiting offline (deletion race); migration that
// fails or waits for a connection is shown in Admin and nothing is lost; the backup red dot through the real backup
// export, for both admins, after a restart and after an offline backup reconnects.
// Run: python3 -m http.server 8786 (repo root, another window), then node tests/browser/office-sync.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const errs = [];
  const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x && !ok ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner: true }, 'admins/b@bc.co.za': { by: 'a@bc.co.za' },
    'settings/technicians': { list: [{ id: 't1', name: 'Tiaan van Tonder', email: 'tiaan@bc.co.za' }], emails: ['tiaan@bc.co.za'] },
    'users/u-abccoza': { email: 'a@bc.co.za', name: 'Admin A' }, 'users/u-bbccoza': { email: 'b@bc.co.za', name: 'Admin B' },
    'users/u-abccoza/items/profile': { kind: 'profile', name: 'Admin A', signature: SIG }, 'users/u-bbccoza/items/profile': { kind: 'profile', name: 'Admin B', signature: SIG },
    // a technician's job of today, so the weekly backup has something to export
    'users/u-tiaanbccoza': { email: 'tiaan@bc.co.za', name: 'Tiaan' }, 'users/u-tiaanbccoza/items/profile': { kind: 'profile', name: 'Tiaan', signature: SIG },
    'users/u-tiaanbccoza/items/eq-L1': { kind: 'equipment', id: 'L1', job: 'C9100', customer: 'SPIER', date: today, rows: [{ id: 'r1', serial: 'S1', desc: 'Shackle 2T', swl: '2000', status: 'SAFE', t: 1 }], savedAt: 1 },
    // paper jobs: P1 already shared; P0 only in admin A's own account (from before sharing)
    'office/eq-paper-P1': { kind: 'paper', id: 'paper-P1', paper: true, paperType: 'INSPECTION', job: 'P1', customer: 'RACE FARM', date: today, rows: [], savedAt: 10 },
    'users/u-abccoza/items/eq-paper-P0': { kind: 'paper', id: 'paper-P0', paper: true, paperType: 'INSPECTION', job: 'P0', customer: 'OLD CO', date: today, rows: [], savedAt: 5 } };
  const rules = { officeDenied: true };   // start like Firebase before the new rules are pasted
  const pc = async email => { const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1100, height: 900 }, acceptDownloads: true });
    const net = await fake(ctx, DB, rules); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e)); p.on('dialog', d => d.accept());
    await p.goto(B); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1200);
    return { ctx, p, net }; };
  const txt = async p => (await p.innerText('main')).replace(/\s+/g, ' ');
  const paperTab = async p => { await p.goto(B + 'admin/'); await p.waitForTimeout(1500); await p.click('[data-tab="paper"]'); await p.waitForTimeout(3500); return txt(p); };
  const A = await pc('a@bc.co.za'), Bx = await pc('b@bc.co.za');

  console.log('--- migration fails (Firebase rules not pasted yet)');
  let t = await paperTab(A.p);
  check('red warning: could not be shared, Firebase refused it', /✕ .*could not be shared – Firebase refused it/.test(t), t.slice(0, 300));
  check('…says nothing is lost', /Nothing is lost/.test(t));
  check('…does NOT say the paper jobs are shared', !/✓ Shared with all admins/.test(t));
  check('the old paper job is still shown on this computer', /OLD CO/.test(t));
  check('…and still in A\'s own account', !!DB['users/u-abccoza/items/eq-paper-P0']);
  rules.officeDenied = false;   // the rules are pasted
  await A.p.click('#pjShareRetry'); await A.p.waitForTimeout(3500); t = await txt(A.p);
  check('Check again → ✓ shared, confirmed with Firebase', /✓ Shared with all admins · checked/.test(t), t.slice(0, 300));
  check('…the old paper job is in the office copy now', DB['office/eq-paper-P0'] && DB['office/eq-paper-P0'].kind === 'paper');

  console.log('--- migration offline');
  DB['users/u-abccoza/items/eq-paper-P2'] = { kind: 'paper', id: 'paper-P2', paper: true, paperType: 'INSPECTION', job: 'P2', customer: 'LATE CO', date: today, rows: [], savedAt: 7 };
  await A.p.evaluate(() => { const c = JSON.parse(localStorage.getItem('__fscache') || '{}'); c['users/u-abccoza/items/eq-paper-P2'] = { kind: 'paper', id: 'paper-P2', paper: true, job: 'P2', customer: 'LATE CO', date: new Date().toISOString().slice(0, 10), rows: [], savedAt: 7 }; localStorage.setItem('__fscache', JSON.stringify(c)); });
  A.net.offline = true; await A.p.goto(B + 'admin/'); await A.p.waitForTimeout(1500); await A.p.click('[data-tab="paper"]'); await A.p.waitForTimeout(9000); t = await txt(A.p);
  check('offline: amber "No connection", 1 not shared yet', /⚠ No connection.*1 is not shared with the other admins yet/.test(t), t.slice(0, 300));
  check('…not claimed as shared', !/✓ Shared with all admins/.test(t) && !DB['office/eq-paper-P2']);
  A.net.offline = false; await A.p.click('#pjShareRetry'); await A.p.waitForTimeout(4000); t = await txt(A.p);
  check('back online → Check again → ✓ shared', /✓ Shared with all admins/.test(t), t.slice(0, 300));
  check('…confirmed in the office copy', !!DB['office/eq-paper-P2']);

  console.log('--- deletion race: A\'s offline edit vs B\'s delete');
  await A.p.goto(B + 'equipment/?paper=paper-P1'); await A.p.waitForTimeout(3500);
  A.net.offline = true;
  await A.p.click('#add'); await A.p.waitForTimeout(500);
  const ri = await A.p.evaluate(() => (JSON.parse(localStorage.getItem('bco-paper') || '{}')['paper-P1'] || { rows: [] }).rows.length - 1);
  await A.p.fill('#d' + ri, 'Rope grab'); await A.p.locator('#d' + ri).dispatchEvent('change'); await A.p.waitForTimeout(7000);
  const queued = await A.p.evaluate(() => JSON.parse(localStorage.getItem('__fsq') || '[]').filter(o => (o.ops || [o]).some(x => /office\/eq-paper-P1/.test(x.path))).length);
  check('A\'s edit is waiting in the offline queue', queued > 0, queued);
  t = await paperTab(Bx.p); await Bx.p.locator('[data-pjmore="paper-P1"]').click().catch(() => {}); await Bx.p.waitForTimeout(300); const ids = await Bx.p.locator('[data-pjdel]').evaluateAll(x => x.map(e => e.dataset.pjdel)); const k = ids.indexOf('paper-P1');
  if (k >= 0) { await Bx.p.locator('[data-pjdel]').nth(k).click(); await Bx.p.waitForTimeout(400); await Bx.p.click('#pdYes').catch(() => {}); await Bx.p.waitForTimeout(2500); }
  check('B deleted the paper job (gone from the office, on the deleted list)', !DB['office/eq-paper-P1'] && DB['office/paper-deleted'] && DB['office/paper-deleted'].ids['eq-paper-P1']);
  A.net.offline = false; await A.p.waitForTimeout(5000);
  check('A reconnects: the waiting save is refused – the paper job is NOT brought back', !DB['office/eq-paper-P1']);
  check('…A\'s queue is empty again', await A.p.evaluate(() => JSON.parse(localStorage.getItem('__fsq') || '[]').length === 0));
  await A.p.waitForTimeout(2000);
  check('…still not back after A keeps working on that page', !DB['office/eq-paper-P1']);
  t = await paperTab(A.p);
  check('A\'s Admin no longer lists it', !/RACE FARM/.test(t));
  t = await paperTab(Bx.p);
  check('B\'s Admin does not list it', !/RACE FARM/.test(t));
  check('A\'s stale tab (online, never reloaded) skips the write: checked with the server first', await A.p.evaluate(async () => { await window.Cloud.putItem('eq-paper-P1', { kind: 'paper', id: 'paper-P1', rows: [{ id: 'x', desc: 'late', t: Date.now() }], savedAt: Date.now() }); await new Promise(r => setTimeout(r, 1500)); return true; }) && !DB['office/eq-paper-P1']);

  console.log('--- backup red dot (real Back up now)');
  const dot = async p => { await p.goto(B + 'admin/'); await p.waitForTimeout(2500); return p.locator('button.gear .dot').count(); };
  check('before: both admins see the red dot', (await dot(A.p)) === 1 && (await dot(Bx.p)) === 1);
  await A.p.click('button.gear'); await A.p.waitForTimeout(500); await A.p.click('nav.sub [data-tab="export"]'); await A.p.waitForTimeout(1000);
  const backup = async (offlineAtSave) => { await A.p.click('#bkNow'); await A.p.waitForSelector('#xbSave', { timeout: 120000 }); if (offlineAtSave) A.net.offline = true;
    const dl = A.p.waitForEvent('download', { timeout: 30000 }).catch(() => null); await A.p.click('#xbSave'); const d = await dl; await A.p.waitForTimeout(2500); await A.p.click('#xbClose').catch(() => {}); return d; };
  const d = await backup(false);
  check('A\'s backup downloaded', !!d, d && d.suggestedFilename());
  check('A: red dot gone', (await A.p.locator('button.gear .dot').count()) === 0);
  check('the backup is recorded in the office copy', !!(DB['office/backup'] && DB['office/backup'].by === 'a@bc.co.za'));
  check('B (other PC, after reload): red dot gone too', (await dot(Bx.p)) === 0);
  await A.p.reload(); await A.p.waitForTimeout(2500);
  check('A after a restart: still no red dot', (await A.p.locator('button.gear .dot').count()) === 0);
  // a week later, backup made while offline
  DB['office/backup'].at = Date.now() - 8 * 864e5;
  check('a week later both see the dot again', (await dot(A.p)) === 1 && (await dot(Bx.p)) === 1);
  await A.p.click('button.gear'); await A.p.waitForTimeout(500); await A.p.click('nav.sub [data-tab="export"]'); await A.p.waitForTimeout(800);
  const d2 = await backup(true);   // the connection drops just before the zip is saved: the backup mark is saved offline
  check('offline backup: A\'s dot clears straight away', (await A.p.locator('button.gear .dot').count()) === 0, d2 ? 'downloaded' : 'no download');
  const before = DB['office/backup'].at;
  check('…B still sees the dot until A reconnects', (await dot(Bx.p)) === 1);
  A.net.offline = false; await A.p.waitForTimeout(3000);
  check('A reconnects: the backup reaches the office copy', DB['office/backup'].at > before);
  check('…B no longer sees the dot', (await dot(Bx.p)) === 0);
  check('no page errors', !errs.length, errs.join(' | ').slice(0, 400));
  console.log(`RESULT: ${pass} passed, ${fail} failed`); await b.close(); process.exitCode = fail ? 1 : 0; })();
