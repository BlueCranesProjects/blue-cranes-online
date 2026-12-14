// Public holidays on the schedule (14 Dec): a job over several days with a public holiday on a later day asks the office
// "Move it up – skip the holiday" or "Keep it – work on the holiday" (saved as skipHol true / false). The schedule shows the holiday.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/holidays.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-14T07:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500);
  check('the shared holiday list knows 16 Dec and Good Friday 2027', await a.evaluate(() => BC.holidayName('2026-12-16') === 'Day of Reconciliation' && BC.holidayName('2027-03-26') === 'Good Friday'));
  const mk = async (cust, until) => { await a.click('#newJob'); await a.waitForTimeout(500);
    await a.fill('#edCust', cust); await a.selectOption('#edTask', 'Installation / repairs'); await a.selectOption('#edTech', 'tiaan@bc.co.za');
    await a.fill('#edDate', '2026-12-15'); await a.dispatchEvent('#edDate', 'change'); await a.waitForTimeout(200);
    await a.fill('[data-until="ed"]', until); await a.dispatchEvent('[data-until="ed"]', 'change'); await a.waitForTimeout(200); };
  await mk('HOLIDAY CO', '2026-12-17');
  const hint = await a.innerText('#edDaysH');
  check('Runs until hint: 3 working days and a warning for Wed 16 Dec', /3 working days/.test(hint) && /16 Dec is a public holiday \(Day of Reconciliation\)/.test(hint), hint);
  await a.click('#edSave'); await a.waitForTimeout(400);
  check('saving asks about the holiday', await a.locator('#holAsk').count() === 1 && /finishes on Fri,? 18 Dec/.test(await a.innerText('#holAsk')), await a.innerText('#holAsk').catch(() => ''));
  if (SH) await a.locator('#holAsk > div').screenshot({ path:SH + '/ask.png' });
  await a.click('#holCancel'); await a.waitForTimeout(300);
  check('Cancel: nothing saved, still on the form', await a.locator('#holAsk').count() === 0 && !Object.values(DB).some(d => d && d.customer === 'HOLIDAY CO') && await a.locator('#edSave').count() === 1);
  await a.click('#edSave'); await a.waitForTimeout(300); await a.click('#holYes'); await a.waitForTimeout(1500);
  let j = Object.values(DB).find(d => d && d.customer === 'HOLIDAY CO') || {};
  check('Move it up: saved with skipHol true, 3 days', j.skipHol === true && j.days === 3, JSON.stringify({ s:j.skipHol, d:j.days }));
  check('the job runs Tue 15, Thu 17, Fri 18 Dec', await a.evaluate(j => BC.jobDays(j).join(','), j) === '2026-12-15,2026-12-17,2026-12-18');
  await mk('WORK CO', '2026-12-17'); await a.click('#edSave'); await a.waitForTimeout(300); await a.click('#holNo'); await a.waitForTimeout(1500);
  j = Object.values(DB).find(d => d && d.customer === 'WORK CO') || {};
  check('Keep it: saved with skipHol false, runs 15–17 Dec', j.skipHol === false && await a.evaluate(j => BC.jobDays(j).join(','), j) === '2026-12-15,2026-12-16,2026-12-17');
  await mk('SHORT CO', '2026-12-15'); await a.click('#edSave'); await a.waitForTimeout(300);
  check('a 1-day job: no question', await a.locator('#holAsk').count() === 0); await a.waitForTimeout(1200);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(500);
  const h16 = await a.evaluate(() => { const r = document.querySelector('tr.dayh[data-day="2026-12-16"]'); return r ? r.innerText : ''; });
  check('Admin schedule: Wed 16 Dec shows the holiday', /Day of Reconciliation/.test(h16), h16);
  // phone: the moved job is not on the 16th; the holiday shows on the week
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.setViewportSize({ width:390, height:844 }); await p.clock.install({ time:new Date('2026-12-14T07:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const t = [...document.querySelectorAll('nav button, [data-go], .tabs button')].find(x => /Schedule/i.test(x.textContent)); if (t) t.click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const x = document.getElementById('dayAll'); if (x && /Open/.test(x.textContent)) x.click(); }); await p.waitForTimeout(600);
  const days = await p.evaluate(() => [...document.querySelectorAll('[data-day]')].map(btn => { const card = btn.closest('section, .card, div[class]') ; return { k:btn.dataset.day, head:btn.innerText, body:(btn.parentElement.parentElement || {}).innerText || '' }; }));

  const d16 = days.find(d => d.k === '2026-12-16') || {}, d18 = days.find(d => d.k === '2026-12-18') || {};
  check('phone schedule: 16 Dec shows Day of Reconciliation', /Day of Reconciliation/.test(d16.head || ''), d16.head);
  check('phone: HOLIDAY CO not on the 16th but on the 18th; WORK CO on the 16th', !/HOLIDAY CO/.test(d16.body) && /HOLIDAY CO/.test(d18.body) && /WORK CO/.test(d16.body), JSON.stringify([d16.body.slice(0,200), d18.body.slice(0,200)]));
  if (SH) await p.screenshot({ path:SH + '/phone.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
