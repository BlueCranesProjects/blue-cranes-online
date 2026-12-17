// Job card – billed hours (rule in README): the client's time record shows whole hours for non-quoted jobs:
// travel one way × 2 (to site and back), rounded up to the next hour; site hours rounded up to the next hour. The time sheet keeps real times.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/bill-hours.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ALL = [ // [travel one way (min), on site (h), want travel, want site]
    [15, 2 + 10 / 60, '1:00', '3:00'], [45, 1, '2:00', '1:00'], [60, 1.5, '2:00', '2:00'], [20, 0.25, '1:00', '1:00'] ]; const cases = process.env.ONE ? ALL.slice(0, 1) : ALL;
  for (const [tm, site, wantT, wantS] of cases){
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1000);
    const id = today + '_7200';
    await p.evaluate(([id, today, tm, site]) => { const [y, mo, d] = today.split('-').map(Number); const at = m => new Date(y, mo - 1, d, 7, 30 + m).toISOString();
      localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'7200', customer:'Spier Wines', edit:true }));
      localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'7200', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Breakdown', rows:[], savedAt:1 } }));
      const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = ts.sheets || {};
      ts.sheets[today] = { date:today, clockIn:'07:30', firstOdo:1000, status:'open', jobs:[{ card:'7200', customer:'Spier Wines', startedAt:at(tm), doneAt:at(tm + Math.round(site * 60)), done:true, hrs:site, odo:1010 }] };
      localStorage.setItem('dts-v1', JSON.stringify(ts)); }, [id, today, tm, site]);
    await p.goto(B + 'equipment/?signoff=1'); await p.waitForTimeout(2500);
    if (process.env.DBG) console.log((await p.innerText('body')).slice(0, 1500));
    if (!(await p.$('#soTimeOn:checked'))) { await p.check('#soTimeOn', { timeout:3000 }).catch(() => {}); await p.waitForTimeout(300); }
    const v = await p.$$eval('[data-tm]', a => a.map(x => x.dataset.k + '=' + x.value));
    check(`${tm} min travel, ${Math.round(site * 60)} min on site → travel ${wantT}, site ${wantS}`, v.includes('travel=' + wantT) && v.includes('site=' + wantS) && v.includes('work=0:00'), v.join(' '));
    if (tm === 15){ await p.fill('[data-tm="0"][data-k="work"]', '1:30'); await p.locator('[data-tm="0"][data-k="work"]').dispatchEvent('change'); await p.waitForTimeout(200);
      check('workshop hours typed in are added to the total (1 + 3 + 1:30 = 5:30)', await p.innerText('#tt0') === '5:30', await p.innerText('#tt0')); }
    if (tm === 15){ const m = await p.innerText('main'); check('breakdown: no File box (file updated / new file needed)', !/File updated|New file needed/i.test(m) && /TIME RECORD/i.test(m)); if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/bd-signoff.png', fullPage:true }); }
    if (tm === 15) check('real times shown under the table', /Real times: .*0:15 travel one way, 2:10 on site/.test(await p.innerText('main')), (await p.innerText('main')).match(/From your time sheet[^\n]*/)?.[0]);
    if (errs.length) check('no page errors', false, errs.join(' | '));
    await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
