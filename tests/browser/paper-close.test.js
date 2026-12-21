// 21 Dec: a job carried on ("continue tomorrow") and finished on paper – Admin ⏳ busy for more than 3 days, ✓ Close – done on paper (Admin),
// ✓ Finished – signed on paper (phone), and a phone drops "Continue" once the office closed it. Run: node tests/browser/paper-close.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const kd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const K = kd(new Date()), D = kd(new Date(Date.now() - 11 * 864e5)), U = 'users/u-tiaanbccoza';
  const job = (cust, extra) => Object.assign({ customer:cust, contact:'JP', site:'Stellenbosch', task:'Installation / repairs', card:'', todo:'Install of 2 x wire rope hoist and loadbeams', tech:'tiaan@bc.co.za', date:D, sheetDate:D, status:'busy', cont:true, parts:[D], days:1, startedAt:D + 'T09:00:00Z' }, extra || {});
  const DB = { 'admins/a@bc.co.za':{ owner:true }, [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J1':job('Heineken'), 'jobs/J2':job('Distell Adam Tas'), 'jobs/J3':job('Recent Co', { date:K, sheetDate:K, parts:[K] }) };
  // ---- Admin ----
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push('admin: ' + e));
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(600);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4000);
  let att = (await a.locator('#attCard').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('Needs attention: ⏳ 2 jobs busy for more than 3 days (Heineken, Distell)', /2 jobs busy for more than 3 days/.test(att) && /Heineken/.test(att) && /Distell/.test(att) && !/Recent Co/.test(att), att.slice(0, 260));
  if (SH) await a.locator('#attCard').screenshot({ path:SH + '/att.png' });
  await a.locator('#attCard [data-gojob="J1"]').click(); await a.waitForTimeout(800);
  const btn = a.locator('[data-jobrow="J1"] [data-paperclose="J1"]'); check('the job row has ✓ Close – done on paper', await btn.count() === 1);
  if (SH) await a.locator('[data-jobrow="J1"]').screenshot({ path:SH + '/row.png' });
  await btn.click(); await a.waitForTimeout(300); if (SH) await a.locator('#pcJob > div').screenshot({ path:SH + '/dlg.png' });
  await a.click('#pcGo'); await a.waitForTimeout(1500);
  check('closed: status done, not continuing, signed on paper', DB['jobs/J1'].status === 'done' && DB['jobs/J1'].cont === false && !!DB['jobs/J1'].paperSigned && DB['jobs/J1'].sheetDate === D, JSON.stringify(DB['jobs/J1']).slice(0, 200));
  att = (await a.locator('#attCard').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('Needs attention: Heineken gone, not under "not signed"', !/Heineken/.test(att) && /1 job busy for more than 3 days/.test(att), att.slice(0, 260));
  check('the job shows ✓ Signed on paper', /Signed on paper/.test(await a.locator('body').innerText()));
  // ---- phone ----
  const ctx2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, deviceScaleFactor:2 }); await fake(ctx2, DB); await ctx2.route(/fonts\.g/, r => r.abort());
  const p = await ctx2.newPage(); p.on('pageerror', e => errs.push('phone: ' + e));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); });
  const COND = { Tyres:'A', Windows:'A', Water:'A', Oil:'A', Body:'A' };
  const sj = (id, cust) => ({ sched:id, card:'', customer:cust, task:'Installation / repairs', done:true, cont:true, startedAt:D + 'T09:00:00Z' });
  await p.evaluate(([K, D, COND, a, b2]) => localStorage.setItem('dts-v1', JSON.stringify({ settings:{ tech:'Tiaan van Tonder' },
    schedule:{ A_J1:{ id:'A_J1', assigned:true, jobId:'J1', date:D, customer:'Heineken', cont:true, parts:[D], _sent:'busy|1c' }, A_J2:{ id:'A_J2', assigned:true, jobId:'J2', date:D, customer:'Distell Adam Tas', cont:true, parts:[D], _sent:'busy|1c' } },
    sheets:{ [D]:{ reg:'CA 1', firstOdo:'1000', lastOdo:'1100', tech:'Tiaan van Tonder', condition:COND, status:'submitted', jobs:[a, b2] }, [K]:{ reg:'CA 1', firstOdo:'1100', tech:'Tiaan van Tonder', startedAt:new Date().toISOString(), condition:COND, jobs:[] } } })), [K, D, COND, sj('A_J1', 'Heineken'), sj('A_J2', 'Distell Adam Tas')]);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  let t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('phone: the office-closed Heineken job is no longer on today\'s jobs', !/Heineken/.test(t) && /Distell/.test(t), t.slice(0, 300));
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('dts-v1')));
  let s = await st(); check('phone: Heineken on the ' + D + ' sheet is finished and Signed on paper (not on To sign)', s.sheets[D].jobs[0].paperSigned && !s.sheets[D].jobs[0].cont && s.schedule.A_J1.done && !s.schedule.A_J1.cont, JSON.stringify(s.schedule.A_J1));
  // ✓ Finished – signed on paper on the phone
  await p.locator('[data-schedopen="A_J2"]').first().click(); await p.waitForTimeout(1000);
  const pd = p.locator('[data-paperdone="A_J2"]'); check('phone: the continuing job has ✓ Finished – signed on paper', await pd.count() === 1, (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  if (SH) await p.screenshot({ path:SH + '/phone.png', fullPage:true });
  if (await pd.count()){ await pd.click(); await p.waitForTimeout(300); await p.locator('button', { hasText:'Close job' }).last().click(); await p.waitForTimeout(1500);
    s = await st(); check('phone: closed – done, Signed on paper, nothing on today\'s sheet', s.schedule.A_J2.done && !s.schedule.A_J2.cont && s.sheets[D].jobs[1].paperSigned && !s.sheets[D].jobs[1].cont && !(s.sheets[K].jobs || []).length);
    check('office copy: J2 done (no hours today)', DB['jobs/J2'].status === 'done' && DB['jobs/J2'].sheetDate === D && DB['jobs/J2'].cont === false, JSON.stringify(DB['jobs/J2']).slice(0, 200));
    t = (await p.locator('body').innerText()).replace(/\s+/g, ' '); check('phone: Distell gone from today', !/Distell/.test(t), t.slice(0, 200)); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
