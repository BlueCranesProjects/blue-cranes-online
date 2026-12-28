// 22 Dec: Admin → Jobs: a time sheet without jobs and internal work (Workshop …) show on their day but don't count as jobs in the day's heading.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/day-count.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const NOW = Date.parse('2026-12-17T09:00:00+02:00');   // a Thursday: the Jobs page shows one week at a time
  const kd = n => { const d = new Date(NOW - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const K = kd(0), Y = kd(1), T = 'users/u-tiaanbccoza', P = 'users/u-pietbccoza';
  const sheet = (date, jobs) => ({ kind:'sheet', id:date, date, reg:'CA 1', firstOdo:'1000', clockIn:'07:30', jobs });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office', signature:'' },
    [T]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [P]:{ email:'piet@bc.co.za', name:'Piet Botha' },
    'jobs/J1':{ card:'C1N', customer:'MILL CO', tech:'tiaan@bc.co.za', date:K, status:'planned', task:'Inspection' }, 'jobs/J2':{ card:'C2N', customer:'DISTELL', tech:'tiaan@bc.co.za', date:K, status:'done', sheetDate:K, task:'Service' },
    [T + '/items/sheet-' + K]:sheet(K, [{ customer:'Workshop', internal:true, done:true, startedAt:K + 'T08:00:00Z' }, { customer:'WALK IN CO', card:'C3N', done:true, startedAt:K + 'T10:00:00Z' }]),
    [P + '/items/sheet-' + K]:sheet(K, []), [P + '/items/sheet-' + Y]:sheet(Y, []) };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:800 } }); await fake(ctx, DB); await ctx.clock.install({ time:NOW }); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(600);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4500); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(800);
  const sum = d => a.innerText('[data-day="' + d + '"] .dsum').then(x => x.trim());
  const s1 = await sum(K), s2 = await sum(Y);
  check('today: 3 real jobs (planned, done, unplanned); Workshop and the empty time sheet apart', s1 === '3 jobs · 2 done · 1 planned · 1 internal · 1 time sheet without jobs', s1);
  check('a day with only an empty time sheet: No jobs', s2 === 'No jobs · 1 time sheet without jobs', s2);
  await a.click('#daysOpen'); await a.waitForTimeout(400); const t = await a.innerText('table.jobs');
  check('the rows themselves still show', /Workshop/.test(t) && /Time sheet – no jobs/.test(t) && /WALK IN CO/.test(t));
  if (process.env.SHOT_DIR) await a.locator('table.jobs').screenshot({ path:process.env.SHOT_DIR + '/daycount.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
