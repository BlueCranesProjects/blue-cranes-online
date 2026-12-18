// 18 Dec: a started job moved by the office to a Saturday – the phone shows it on that Saturday, not today and not the Monday after.
// Run: node tests/browser/move-sat-phone.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan' }, 'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan', signature:SIG },
    'jobs/J-S':{ card:'C804N', customer:'SASKO MILLS', tech:'tiaan@bc.co.za', date:'2026-12-14', days:3, status:'busy', parts:['2026-12-14', '2026-12-15'], cont:true, sheetDate:'2026-12-15', task:'Installation / repairs', skip:['2026-12-16', '2026-12-17', '2026-12-18'], add:['2026-12-19'] } };
  const run = async when => { const ctx = await b.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:'block' }); await fake(ctx, DB); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { window.__noNews = true; }); await p.clock.install({ time:new Date(when) });
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.goto(B + 'timesheet/'); await p.waitForTimeout(3500); const today = (await p.innerText('main')).replace(/\n+/g, ' | ');
    await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(x => /^Schedule/.test(x.textContent.trim())); if (t) t.click(); }); await p.waitForTimeout(1200);
    const sch = (await p.innerText('main')).replace(/\n+/g, ' | '); await ctx.close(); return { today, sch, errs }; };
  let r = await run('2026-12-18T07:30:00+02:00');
  check('Fri 18 (moved off): not in today\'s jobs', !/TODAY'S JOBS[^]*SASKO/.test(r.today), r.today.slice(0, 160));
  check('schedule: nothing on Fri 18, Sasko on Sat 19', /FRI, 18 DEC \| Today \| Nothing planned/.test(r.sch) && /SAT, 19 DEC \| 1 job – SASKO MILLS/.test(r.sch), r.sch.slice(0, 400));
  r = await run('2026-12-19T07:30:00+02:00');
  check('Sat 19: Sasko in today\'s jobs as Day 3 of 3', /TODAY'S JOBS \| – \| C804N · SASKO MILLS \| Day 3 of 3/.test(r.today), r.today.slice(0, 160));
  check('no page errors', !r.errs.length, r.errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
