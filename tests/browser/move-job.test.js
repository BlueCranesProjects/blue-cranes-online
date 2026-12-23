// 15 Dec: ⇄ Move on Admin's jobs – a planned job to a new date and / or technician, "Next working day" (skips weekends and public holidays),
// and for a started job over several days only the days still to come (the work days in between are left out).
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/move-job.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }, { id:'t2', name:'Piet Pompies', email:'piet@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za', 'piet@bc.co.za'] },
    'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-pietbccoza':{ email:'piet@bc.co.za', name:'Piet Pompies' },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-P':{ card:'C800N', customer:'ONE DAY CO', tech:'tiaan@bc.co.za', date:'2026-12-17', days:1, status:'planned', task:'Service' },
    'jobs/J-X':{ card:'C801N', customer:'XMAS CO', tech:'tiaan@bc.co.za', date:'2026-12-22', days:3, status:'planned', task:'Installation / repairs' },
    'jobs/J-B':{ card:'C802N', customer:'RAIN CO', tech:'tiaan@bc.co.za', date:'2026-12-14', days:3, status:'busy', parts:['2026-12-14'], cont:true, sheetDate:'2026-12-14', task:'Installation / repairs' },
    'jobs/J-S':{ card:'C804N', customer:'SASKO MILLS', tech:'tiaan@bc.co.za', date:'2026-12-14', days:3, status:'busy', parts:['2026-12-14', '2026-12-15'], cont:true, sheetDate:'2026-12-15', task:'Installation / repairs' },
    'jobs/J-D':{ card:'C803N', customer:'DONE CO', tech:'tiaan@bc.co.za', date:'2026-12-15', days:1, status:'done', task:'Service' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-15T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4000);
  const open = async () => { await a.evaluate(() => document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click())); await a.waitForTimeout(400); };
  await a.selectOption('#per', 'all'); await a.waitForTimeout(600); await open();
  check('⇄ Move on planned and started jobs, not on a done job', await a.locator('[data-move="J-P"]').count() >= 1 && await a.locator('[data-move="J-B"]').count() >= 1 && await a.locator('[data-move="J-D"]').count() === 0);
  // 1. planned, one day: next working day + another technician
  await a.locator('[data-move="J-P"]').first().click(); await a.waitForTimeout(300);
  check('pop-up: new date, Next working day (Fri 18 Dec), technician', await a.locator('#mvDate').inputValue() === '2026-12-17' && /18 Dec/.test(await a.innerText('#mvNext')) && await a.locator('#mvTech').count() === 1, await a.innerText('#mvNext'));
  await a.click('#mvNext'); await a.selectOption('#mvTech', 'piet@bc.co.za');
  if (SH) await a.locator('#mvJob > div').screenshot({ path:SH + '/move.png' });
  await a.click('#mvSave'); await a.waitForTimeout(1500);
  check('moved to Fri 18 Dec, to Piet', DB['jobs/J-P'].date === '2026-12-18' && DB['jobs/J-P'].tech === 'piet@bc.co.za' && DB['jobs/J-P'].movedFrom === '2026-12-17', JSON.stringify([DB['jobs/J-P'].date, DB['jobs/J-P'].tech]));
  // 2. planned, 3 days, onto Christmas: asks about the holiday
  await open(); await a.locator('[data-move="J-X"]').first().click(); await a.waitForTimeout(300);
  await a.fill('#mvDate', '2026-12-24'); await a.dispatchEvent('#mvDate', 'input'); await a.click('#mvSave'); await a.waitForTimeout(400);
  check('3 days from Thu 24 Dec: asks about Christmas / Day of Goodwill', await a.locator('#holAsk').count() === 1, await a.innerText('#holAsk').catch(() => 'no question'));
  await a.click('#holYes'); await a.waitForTimeout(1500);
  check('moved: 24, 28, 29 Dec (holidays skipped)', await a.evaluate(j => BC.jobDays(j).join(','), DB['jobs/J-X']) === '2026-12-24,2026-12-28,2026-12-29', JSON.stringify(DB['jobs/J-X']));
  // 3. started: only the days still to come
  await open(); await a.locator('[data-move="J-B"]').first().click(); await a.waitForTimeout(300);
  check('started job: says 1 day worked, only the 2 days to come move, no technician choice', /1 day worked/.test(await a.innerText('#mvJob')) && /2 of 3/.test(await a.innerText('#mvJob')) && await a.locator('#mvTech').count() === 0, await a.innerText('#mvJob'));
  await a.fill('#mvDate', '2026-12-17'); await a.dispatchEvent('#mvDate', 'input');
  if (SH) await a.locator('#mvJob > div').screenshot({ path:SH + '/move-rest.png' });
  check('summary: runs Mon 14, Thu 17, Fri 18 Dec', /14 Dec.*17 Dec.*18 Dec/.test(await a.innerText('#mvSum')), await a.innerText('#mvSum'));
  await a.click('#mvSave'); await a.waitForTimeout(1500);
  check('saved: 14 Dec stays, 15–16 Dec left out, days 14, 17, 18', DB['jobs/J-B'].date === '2026-12-14' && await a.evaluate(j => BC.jobDays(j).join(','), DB['jobs/J-B']) === '2026-12-14,2026-12-17,2026-12-18', JSON.stringify(DB['jobs/J-B'].skip));
  // 4. started, the day to come moved to a Saturday: the Saturday picked is the day (not the Monday after)
  await open(); await a.locator('[data-move="J-S"]').first().click(); await a.waitForTimeout(300);
  await a.fill('#mvDate', '2026-12-19'); await a.dispatchEvent('#mvDate', 'input');
  check('summary: runs Mon 14, Tue 15, Sat 19 Dec', /14 Dec.*15 Dec.*Sat, 19 Dec/.test(await a.innerText('#mvSum')) && !/21 Dec/.test(await a.innerText('#mvSum')), await a.innerText('#mvSum'));
  if (SH) await a.locator('#mvJob > div').screenshot({ path:SH + '/move-sat.png' });
  await a.click('#mvSave'); await a.waitForTimeout(1500);
  check('saved: Sat 19 Dec kept as the 3rd day', await a.evaluate(j => BC.jobDays(j).join(','), DB['jobs/J-S']) === '2026-12-14,2026-12-15,2026-12-19' && JSON.stringify(DB['jobs/J-S'].add) === '["2026-12-19"]', JSON.stringify([DB['jobs/J-S'].skip, DB['jobs/J-S'].add]));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
