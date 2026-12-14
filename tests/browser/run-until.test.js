// Admin: "Runs until" – a calendar for the job's last day (working days Mon–Fri) on New job and Change job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/run-until.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'jobs/J-C700': { card:'C700', customer:'Spier Wines', tech:'tiaan@bc.co.za', date:'2026-12-09', days:3, status:'planned', task:'Service' } };
  for (const w of [1200, 390]) {
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w, height:900 } }); await fake(ctx, JSON.parse(JSON.stringify(DB))); await ctx.route(/fonts\.g/, r => r.abort());
    await ctx.addInitScript(() => { const T = new Date('2026-12-07T08:00:00').getTime(), D = Date; window.Date = class extends D { constructor(...a){ super(...(a.length ? a : [T])); } static now(){ return T; } }; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
    // Change job: 3 days from Wed 9 Dec → Fri 11 Dec
    await p.click('[data-edit="J-C700"]'); await p.waitForTimeout(800);
    check(w + ' px: Change job shows Runs until = Fri 11 Dec (3 working days)', await p.inputValue('#edDays') === '2026-12-11' && /^3 working days · Wed,? 0?9 Dec – Fri,? 11 Dec/.test(await p.innerText('#edDaysH')), await p.innerText('#edDaysH'));
    check(w + ' px: the box is a calendar (date picker)', await p.getAttribute('#edDays', 'type') === 'date' && await p.getAttribute('#edDays', 'min') === '2026-12-09');
    await p.fill('#edDays', '2026-12-15'); await p.locator('#edDays').dispatchEvent('change'); await p.waitForTimeout(200);
    check(w + ' px: pick Tue 15 Dec → 5 working days (weekend skipped)', /^5 working days/.test(await p.innerText('#edDaysH')), await p.innerText('#edDaysH'));
    await p.fill('#edDate', '2026-12-10'); await p.locator('#edDate').dispatchEvent('input'); await p.waitForTimeout(200);
    check(w + ' px: move the start a day later → still 5 days, last day moves to Wed 16 Dec', await p.inputValue('#edDays') === '2026-12-16' && /^5 working days/.test(await p.innerText('#edDaysH')));
    if (w === 390) await p.screenshot({ path:(process.env.SHOT_DIR || '/tmp') + '/until-phone.png' });
    const box = await p.$eval('#edDays', e => e.getBoundingClientRect().right); check(w + ' px: fits the screen', box <= w && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click('#edSave'); await p.waitForTimeout(300); if (await p.locator('#holAsk').count()) await p.click('#holNo'); await p.waitForTimeout(1200);   // 16 Dec is a public holiday: keep the days as they are
    const saved = await p.evaluate(() => window.__fakeDb ? window.__fakeDb['jobs/J-C700'] : null);
    check(w + ' px: saved job runs 5 days (shown on the list)', /5 days \(/.test(await p.innerText('main')) || (saved && saved.days === 5), saved ? JSON.stringify({ days:saved.days, date:saved.date }) : '');
    // New job: 1 day by default, pick a last day
    await p.click('#newJob'); await p.waitForTimeout(800);
        check(w + ' px: New job starts as 1 day', /^1 day/.test(await p.innerText('#edDaysH')), await p.innerText('#edDaysH'));
    await p.fill('#edDate', '2026-12-11'); await p.locator('#edDate').dispatchEvent('input'); await p.waitForTimeout(150);
    await p.fill('#edDays', '2026-12-14'); await p.locator('#edDays').dispatchEvent('change'); await p.waitForTimeout(150);
    check(w + ' px: New job Fri 11 → Mon 14 Dec = 2 working days', /^2 working days · Fri,? 11 Dec – Mon,? 14 Dec/.test(await p.innerText('#edDaysH')), await p.innerText('#edDaysH'));
    if (w === 1200) await p.screenshot({ path:(process.env.SHOT_DIR || '/tmp') + '/until-pc.png' });
    check(w + ' px: no page errors', !errs.length, errs.join(' | '));
    await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
