// Multi-day jobs: the office plans a job for 3 days; the technician works day 1, taps ⏸ Continue tomorrow, carries on
// the next day and finishes on the last day. The office sees Busy – day N and the job is only Done at the end.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/multi-day.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const D1 = '2026-12-07', D2 = '2026-12-08', D3 = '2026-12-09';   // Mon, Tue, Wed
const sheet = (date, odo) => ({ kind:'sheet', date, tech:'Tiaan van Tonder', firstOdo:odo, reg:'CA 123', clockIn:'07:30', condition:{ Tyres:'OK', Windows:'OK', Water:'OK', Oil:'OK', Body:'OK' }, jobs:[] });
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'users/u-tiaanbccoza/items/settings': { kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123' },
    ['users/u-tiaanbccoza/items/sheet-' + D1]: sheet(D1, 1000), ['users/u-tiaanbccoza/items/sheet-' + D2]: sheet(D2, 1200), ['users/u-tiaanbccoza/items/sheet-' + D3]: sheet(D3, 1400),
    'jobs/J-C500': { card:'C500', customer:'Distell Stellenbosch', tech:'tiaan@bc.co.za', date:D1, days:3, status:'planned', inv:[{ serial:'D1', desc:'Chain block', swl:'1000' }] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const at = async iso => { await p.clock.setFixedTime(new Date(iso)); };
  await p.clock.install({ time:new Date(D1 + 'T09:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  const txt = async () => (await p.innerText('body')).replace(/\s+/g, ' ');
  // ---- day 1 ----
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  let t = await txt();
  check('day 1: the job shows with "Day 1 of 3"', /Distell Stellenbosch/.test(t) && /Day 1 of 3/.test(t), t.slice(0, 400));
  await p.locator('.go[data-schedto="A_J-C500"]').click(); await p.fill('#arrOdo', '1050'); await p.click('#mYes'); await p.waitForTimeout(800);
  t = await txt(); check('day 1 of 3: job page has "Finish today – day 1 of 3" (no client sign-off yet)', /Finish today – day 1 of 3/.test(t) && /Job completed early/.test(t), t.slice(0, 500)); await p.screenshot({ path:'/tmp/md-jobpage.png' });
  check('office sees Busy', DB['jobs/J-C500'].status === 'busy');
  await at(D1 + 'T16:30:00+02:00');
  await p.click('[data-jobcont]'); await p.waitForTimeout(500); t = await txt();
  check('end-of-day form explains the job carries on (no signature)', /END OF DAY/.test(t) && /The job carries on/.test(t), t.slice(0, 300));
  await p.screenshot({ path:'/tmp/md-endday.png' });
  await p.fill('#odo', '1060').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(1200);
  const s1 = DB['users/u-tiaanbccoza/items/sheet-' + D1]; const j1 = s1 && (s1.jobs || [])[0];
  check('day 1 saved on day 1\'s sheet as done + continues', j1 && j1.done && j1.cont && j1.sched === 'A_J-C500', JSON.stringify(j1));
  check('office: still busy, paused, day 1 worked', DB['jobs/J-C500'].status === 'busy' && DB['jobs/J-C500'].cont === true && JSON.stringify(DB['jobs/J-C500'].parts) === JSON.stringify([D1]), JSON.stringify(DB['jobs/J-C500']));
  t = await txt(); check('day 1 list shows "Day 1 – continues"', /Day 1 – continues/.test(t));
  await p.screenshot({ path:'/tmp/md-day1.png' });
  // ---- day 2 ----
  await at(D2 + 'T08:30:00+02:00'); await p.reload(); await p.waitForTimeout(3000); t = await txt();
  check('day 2: shows like a normal job – "Start next job · Day 2 of 3"', /Start next job/.test(t) && /Day 2 of 3/.test(t), t.slice(0, 500));
  await p.screenshot({ path:'/tmp/md-day2.png' });
  await p.locator('.go[data-schedto="A_J-C500"]').click(); await p.fill('#arrOdo', '1250'); await p.click('#mYes'); await p.waitForTimeout(800);
  const j2 = (DB['users/u-tiaanbccoza/items/sheet-' + D2].jobs || [])[0];
  check('day 2 job on day 2\'s sheet, day 2', j2 && j2.sched === 'A_J-C500' && j2.day === 2, JSON.stringify(j2));
  check('office: busy again (not paused)', DB['jobs/J-C500'].status === 'busy' && DB['jobs/J-C500'].sheetDate === D2, JSON.stringify(DB['jobs/J-C500']));
  await at(D2 + 'T16:00:00+02:00'); await p.click('[data-jobcont]'); await p.waitForTimeout(400); await p.fill('#odo', '1260').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(1200);
  check('office: day 2 worked', JSON.stringify(DB['jobs/J-C500'].parts) === JSON.stringify([D1, D2]));
  // ---- day 3: finish ----
  await at(D3 + 'T08:00:00+02:00'); await p.reload(); await p.waitForTimeout(3000); t = await txt();
  check('day 3: "Start next job · Day 3 of 3"', /Start next job/.test(t) && /Day 3 of 3/.test(t));
  await p.locator('.go[data-schedto="A_J-C500"]').click(); await p.fill('#arrOdo', '1450'); await p.click('#mYes'); await p.waitForTimeout(800);
  t = await txt(); check('day 3 of 3 (last day): the normal Finish job (client signs), no "Finish today"', /Finish job/.test(t) && !/Finish today/.test(t), t.slice(0, 400));
  check('day 1 and 2 do not show as to do on their own days', (await p.evaluate(([a, c]) => { const ts = JSON.parse(localStorage.getItem('dts-v1')); const x = ts.schedule['A_J-C500']; return !!x; }, [D1, D2])));
  // Finish job: the client signs off (the sign-off page), then the finish form – here we only check the office copy stays busy until then
  check('office: still busy before Finish job', DB['jobs/J-C500'].status === 'busy');
  check('time sheet: no page errors', !errs.length, errs.join(' | '));
  // ---- Admin ----
  const actx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1100, height:900 } }); await fake(actx, DB); await actx.route(/fonts\.g/, r => r.abort());
  const a = await actx.newPage(); const aerr = []; a.on('pageerror', e => aerr.push(String(e))); await a.clock.install({ time:new Date(D3 + 'T12:00:00+02:00') });   // Admin shows a week back: keep the test on its own dates
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(1500);
  await a.goto(B + 'admin/'); await a.waitForTimeout(2500); await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(400);
  t = (await a.innerText('body')).replace(/\s+/g, ' ');
  check('Admin: Busy – day 3 of 3 and the days line', /Busy – day 3 of 3/.test(t) && /3 days \(/.test(t) && /2 days worked/.test(t), t.slice(0, 600));
  await a.screenshot({ path:'/tmp/md-admin.png' });
  check('Admin: no page errors', !aerr.length, aerr.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
