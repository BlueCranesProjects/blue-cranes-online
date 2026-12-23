// 14 Dec: Admin can remove one day from a job over several days (the job gets one day shorter, other days stay).
// A filled-in time sheet always shows its day on the schedule – Admin and phone – internal jobs too.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/dayfix.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza'; const cond = {}; ['Tyres','Windows','Water','Oil','Body'].forEach(k => cond[k] = 'A');
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    [U + '/items/settings']:{ kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123' },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-3':{ card:'C300N', customer:'THREE DAY CO', tech:'tiaan@bc.co.za', date:'2026-12-21', days:3, status:'planned', task:'Installation / repairs' },
    'jobs/J-F':{ card:'C301N', customer:'FIRST OFF CO', tech:'tiaan@bc.co.za', date:'2026-12-21', days:2, status:'planned', task:'Installation / repairs' },
    'jobs/J-W':{ card:'C302N', customer:'WORKED CO', tech:'tiaan@bc.co.za', date:'2026-12-09', days:3, status:'busy', parts:['2026-12-09'], cont:true, sheetDate:'2026-12-09', task:'Installation / repairs' },
    [U + '/items/sheet-2026-12-11']:{ kind:'sheet', date:'2026-12-11', tech:'Tiaan van Tonder', firstOdo:1000, clockIn:'07:30', clockOut:'15:30', condition:cond, jobs:[{ card:'', customer:'Workshop', internal:true, startedAt:'2026-12-11T05:30:00.000Z', doneAt:'2026-12-11T13:30:00.000Z', done:true }] },
    [U + '/items/sheet-2026-12-10']:{ kind:'sheet', date:'2026-12-10', tech:'Tiaan van Tonder', firstOdo:1000, clockIn:'07:30', condition:cond, jobs:[] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-14T07:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4500);
  const openAll = async () => { await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(500); };
  await a.selectOption('#per', 'all'); await a.waitForTimeout(600); await openAll();
  const rowsOf = d => a.evaluate(d => [...document.querySelectorAll(`tr[data-dayrow="${d}"]`)].map(tr => tr.innerText.replace(/\s+/g, ' ')), d);
  check('3-day job: ✕ Remove day on each of its days', await a.locator('[data-rmday="J-3"]').count() === 3);
  check('no Remove day on a day already worked (WORKED CO, 9 Dec)', await a.locator('[data-rmday="J-W"][data-d="2026-12-09"]').count() === 0 && await a.locator('[data-rmday="J-W"]').count() === 2);
  if (SH) await a.locator('tr[data-dayrow="2026-12-22"]').first().screenshot({ path:SH + '/rm-row.png' });
  await a.click('[data-rmday="J-3"][data-d="2026-12-22"]'); await a.waitForTimeout(1500);
  check('remove Tue 22 Dec (middle): 2 days, 22 skipped', DB['jobs/J-3'].days === 2 && JSON.stringify(DB['jobs/J-3'].skip) === '["2026-12-22"]' && DB['jobs/J-3'].date === '2026-12-21', JSON.stringify(DB['jobs/J-3']));
  check('THREE DAY CO now runs Mon 21 + Wed 23 Dec', await a.evaluate(j => BC.jobDays(j).join(','), DB['jobs/J-3']) === '2026-12-21,2026-12-23');
  await openAll();
  check('the 22nd has no THREE DAY CO row any more', !(await rowsOf('2026-12-22')).some(t => /THREE DAY CO/.test(t)));
  await a.click('[data-rmday="J-F"][data-d="2026-12-21"]'); await a.waitForTimeout(1500);
  check('remove the first day: starts Tue 22, 1 day', DB['jobs/J-F'].date === '2026-12-22' && DB['jobs/J-F'].days === 1, JSON.stringify(DB['jobs/J-F']));
  await openAll();
  check('a 1-day job has no Remove day', await a.locator('[data-rmday="J-F"]').count() === 0);
  // time sheet days
  const r11 = await rowsOf('2026-12-11'), r10 = await rowsOf('2026-12-10');
  check('Admin: Fri 11 Dec shows the Workshop day (Internal · time sheet) with ⬇ Time sheet (day)', r11.some(t => /Workshop/.test(t) && /Internal/.test(t) && /Time sheet \(day\)/.test(t)), JSON.stringify(r11));
  check('Admin: Thu 10 Dec (sheet with no jobs) shows "Time sheet – no jobs"', r10.some(t => /Time sheet – no jobs/.test(t) && /Time sheet \(day\)/.test(t)), JSON.stringify(r10));
  check('internal rows: no Report & time card, no Not signed line', !r11.some(t => /Report & time card|Not signed/.test(t)));
  if (SH) await a.locator('tr.dayh[data-day="2026-12-11"]').screenshot({ path:SH + '/adm-h.png' }).catch(() => {});
  if (SH) await a.locator('tr[data-dayrow="2026-12-11"]').first().screenshot({ path:SH + '/adm-ws.png' });
  // phone
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.setViewportSize({ width:390, height:844 }); await p.clock.install({ time:new Date('2026-12-14T07:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3500);
  await p.evaluate(() => { const t = [...document.querySelectorAll('nav button, [data-go], .tabs button')].find(x => /Schedule/i.test(x.textContent)); if (t) t.click(); }); await p.waitForTimeout(800);
  await p.click('[data-week="-7"]'); await p.waitForTimeout(500);
  await p.evaluate(() => { const x = document.getElementById('dayAll'); if (x && /Open/.test(x.textContent)) x.click(); }); await p.waitForTimeout(500);
  const body = k => p.evaluate(k => { const b = document.querySelector(`[data-day="${k}"]`); return b ? b.closest('section').innerText : ''; }, k);
  const b11 = await body('2026-12-11'), b10 = await body('2026-12-10');
  check('phone: Fri 11 Dec shows Workshop (Internal)', /Workshop/.test(b11) && /Internal/.test(b11) && !/Nothing planned/.test(b11), b11);
  check('phone: Thu 10 Dec shows "Time sheet – no jobs"', /Time sheet – no jobs/.test(b10), b10);
  if (SH) await p.screenshot({ path:SH + '/phone.png' });
  check('phone: WORKED CO (started 9 Dec, not worked 10–11 Dec) is not on 10 or 11 Dec', !/WORKED CO/.test(b10) && !/WORKED CO/.test(b11));
  // next week: THREE DAY CO (21 + 23 Dec after removing the 22nd) – each day its own number
  await p.click('[data-week="7"]').catch(() => {}); await p.click('[data-week="7"]').catch(() => {}); await p.waitForTimeout(500);
  await p.evaluate(() => { const x = document.getElementById('dayAll'); if (x && /Open/.test(x.textContent)) x.click(); }); await p.waitForTimeout(500);
  const b21 = await body('2026-12-21'), b23 = await body('2026-12-23');
  check('phone: THREE DAY CO shows Day 1 of 2 on Mon 21 and Day 2 of 2 on Wed 23', /THREE DAY CO[\s\S]*Day 1 of 2/.test(b21) && /THREE DAY CO[\s\S]*Day 2 of 2/.test(b23), JSON.stringify([b21.slice(0, 160), b23.slice(0, 160)]));
  await p.click('[data-week="-7"]').catch(() => {}); await p.click('[data-week="-7"]').catch(() => {}); await p.waitForTimeout(500);
  await p.evaluate(() => { const x = document.getElementById('dayAll'); if (x && /Open/.test(x.textContent)) x.click(); }); await p.waitForTimeout(500);
  await p.click('[data-detail="2026-12-11"]'); await p.waitForTimeout(600);
  check('tapping it opens that day\'s time sheet', /11 Dec/i.test(await p.innerText('header')) || /Workshop/.test(await p.innerText('main')), (await p.innerText('header')).slice(0, 80));
  await p.goBack().catch(() => {}); await p.waitForTimeout(400);
  await p.evaluate(() => { const x = [...document.querySelectorAll('[data-week]')].find(b => b.dataset.week === '7'); }); 
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
