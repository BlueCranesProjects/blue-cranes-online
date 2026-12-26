// Admin → Jobs: every finished job has its Report & time card (Delivery note for a delivery), signed by the client or not;
// a job with no inventory (breakdown, delivery) too. Only one Time sheet button per technician per day.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/job-card.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'jcard-')), SHOTS = process.env.SHOT_DIR || OUT;
const D = '2026-12-08';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:'' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    [U + '/items/sheet-' + D]: { kind:'sheet', date:D, tech:'Tiaan van Tonder', clockIn:'07:30', condition:{}, jobs:[
      { card:'C125260Q', customer:'BB CRANES', startedAt:D + 'T08:00:00', done:true, doneAt:D + 'T08:30:00', hrs:0.5, task:'Delivery / supply', sched:'A_J-1' },
      { card:'C700', customer:'NACO', startedAt:D + 'T09:30:00', done:true, doneAt:D + 'T11:40:00', hrs:2.2, task:'Breakdown', sched:'A_J-2' },
      { card:'C701', customer:'SPIER', startedAt:D + 'T12:30:00', done:true, doneAt:D + 'T14:00:00', hrs:1.5, task:'Inspection', sched:'A_J-3' } ] },
    'jobs/J-1': { card:'C125260Q', customer:'BB CRANES', order:'B1630', site:'Spier', tech:'tiaan@bc.co.za', date:D, time:'08:00', status:'done', sheetDate:D, task:'Delivery / supply' },
    'jobs/J-2': { card:'C700', customer:'NACO', site:'Stellenbosch', contact:'Marcel', tech:'tiaan@bc.co.za', date:D, time:'09:30', status:'done', sheetDate:D, task:'Breakdown' },
    'jobs/J-3': { card:'C701', customer:'SPIER', site:'Cellar', tech:'tiaan@bc.co.za', date:D, time:'12:30', status:'done', sheetDate:D, task:'Inspection', inv:[{ serial:'S1' }] },
    [U + '/items/eq-' + D + '_C701']: { kind:'equipment', id:D + '_C701', sched:'A_J-3', date:D, job:'C701', customer:'SPIER', location:'Cellar', tech:'Tiaan van Tonder', savedAt:1,
      rows:[{ id:'r1', serial:'S1', desc:'Chain block', swl:'1000', status:'SAFE', t:1 }] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1100, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-09T08:50:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(1500);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4000);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(600);
  const rows = await a.evaluate(() => [...document.querySelectorAll('tr[data-dayrow]')].map(tr => ({ who:(tr.querySelector('b') || {}).textContent, btn:[...tr.querySelectorAll('button')].map(x => x.textContent.trim()) })));
  const row = who => rows.find(r => r.who === who) || { btn:[] };
  check('one Time sheet button for the day', rows.filter(r => r.btn.some(t => /Time sheet/.test(t))).length === 1 && row('BB CRANES').btn.some(t => /Time sheet/.test(t)), JSON.stringify(rows));
  check('delivery: Delivery note button (not signed)', row('BB CRANES').btn.includes('⬇ Delivery note'));
  check('breakdown: Report & time card button (not signed)', row('NACO').btn.includes('⬇ Report & time card'));
  check('inspection: Report & time card button (not signed)', row('SPIER').btn.includes('⬇ Report & time card'));
  await a.screenshot({ path:SHOTS + '/jobcard-admin.png' });
  const get = async id => { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:30000 }).catch(() => null), a.click(`[data-cardpdf="${id}"]`)]);
    if (!dl) return ''; const fp = path.join(OUT, id + '.pdf'); await dl.saveAs(fp); return execFileSync('pdftotext', ['-layout', fp, '-']).toString(); };
  let t = await get('J-1');
  check('delivery note PDF', /DELIVERY NOTE/.test(t) && /C125260Q/.test(t) && /B1630/.test(t), t.slice(0, 300));
  t = await get('J-2');
  check('breakdown card: hours from the time sheet', /TECHNICIANS REPORT/.test(t) && /NACO/.test(t) && !/QUOTED JOB/.test(t) && /MARCEL/i.test(t), t.slice(0, 1200));
  const fp = path.join(OUT, 'J-2.pdf'); if (fs.existsSync(fp)) execFileSync('pdftoppm', ['-png', '-r', '70', '-f', '1', '-l', '1', fp, path.join(SHOTS, 'jobcard-breakdown')]);
  t = await get('J-3');
  check('inspection card: task heading and equipment', /3 monthly inspection of all lifting equipment/i.test(t) && /See the inventory for the equipment and results/i.test(t) && !/Inspected 1 item/i.test(t), t.slice(0, 1200));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
