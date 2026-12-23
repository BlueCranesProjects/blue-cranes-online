// 23 Dec: Admin → Jobs shows one week at a time (Mon – Sun), ‹ › and This week; nothing remembered as "All jobs"; a job found or scheduled in another week shows its week.
// Run: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-week.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const J = (customer, date, status, x) => Object.assign({ customer, card:'C1' + date.slice(8) + 'N', tech:'tiaan@bc.co.za', date, status, sheetDate:status === 'done' ? date : '', task:'Inspection' }, x || {});
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office', signature:'' }, 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'jobs/N1':J('NOV CO', '2026-11-18', 'done'), 'jobs/L1':J('LAST WEEK DONE', '2026-12-15', 'done'), 'jobs/L2':J('LAST WEEK OPEN', '2026-12-17', 'planned'), 'jobs/T1':J('MONDAY CO', '2026-12-21', 'done'), 'jobs/T2':J('TODAY CO', '2026-12-23', 'planned'), 'jobs/X1':J('LONG CO', '2026-12-24', 'planned', { days:3, skipHol:true }), 'jobs/J1':J('JANUARY CO', '2027-01-05', 'planned') };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept()); await a.clock.install({ time:new Date('2026-12-23T08:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(600);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500); if (await a.locator('[data-tab="jobs"]').count()){ await a.click('[data-tab="jobs"]'); await a.waitForTimeout(600); }
  const tab = () => a.innerText('table.jobs').then(x => x.replace(/\s+/g, ' ')), wt = () => a.innerText('.wkt').then(x => x.replace(/\s+/g, ' ')), days = () => a.locator('tr.dayh').count();
  let t = await tab(); check('opens on this week: 7 days, only its jobs', await days() === 7 && /^This week Mon, 21 Dec – Sun, 27 Dec 2026/.test(await wt()) && /MONDAY CO/.test(await a.locator('table.jobs').textContent()) && /TODAY CO/.test(t) && !/NOV CO|LAST WEEK|JANUARY/.test(await a.locator('table.jobs').textContent()), await wt());
  check('days without jobs: Nothing planned; holidays named', /Tue, 22 Dec 2026 Nothing planned/.test(t) && /Christmas/.test(t), t.slice(0, 260)); if (SH) await a.locator('main').screenshot({ path:SH + '/week.png' });
  check('last week\'s unfinished job is mentioned', /1 job from last week not finished/.test(await a.innerText('#wkLeft'))); await a.click('#wkLeft'); await a.waitForTimeout(500); t = await tab();
  check('… and tapping it shows it', /Last week/.test(await wt()) && /LAST WEEK OPEN/.test(t), await wt());
  await a.click('#wkThis'); await a.waitForTimeout(300); await a.click('#wkNext'); await a.waitForTimeout(400); t = await a.locator('table.jobs').textContent(); check('› next week: the several-day job\'s days that run into it', /Next week/.test(await wt()) && /LONG CO/.test(t) && !/TODAY CO/.test(t) && await days() === 7);
  await a.click('#wkNext'); await a.waitForTimeout(400); check('› again: 4 Jan with the January job', /Week of Mon, 0?4 Jan/.test(await wt()) && /JANUARY CO/.test(await a.locator('table.jobs').textContent()), await wt());
  // select in one week, change week: nothing stays ticked out of sight
  await a.check('[data-sel="J1"]'); await a.waitForTimeout(200); await a.click('#wkPrev'); await a.waitForTimeout(300); check('ticked jobs don\'t stay ticked in a week you can\'t see', !(await a.locator('#selDel').count()));
  // all jobs, not remembered
  await a.selectOption('#per', 'all'); await a.waitForTimeout(500); check('All jobs still there', /NOV CO/.test(await a.locator('table.jobs').textContent()) && !(await a.locator('.wkbar').count())); await a.goto(B + 'admin/'); await a.waitForTimeout(3500); if (await a.locator('[data-tab="jobs"]').count()){ await a.click('[data-tab="jobs"]'); await a.waitForTimeout(500); }
  check('opened again: back to this week', /This week/.test(await wt()));
  // find a job in another week
  if (await a.locator('#gq').count()){ await a.fill('#gq', 'nov co'); await a.waitForTimeout(500); await a.locator('[data-gojob="N1"]').first().click(); await a.waitForTimeout(700); check('a job found by searching opens its own week', /Mon, 16 Nov/.test(await wt()) && await a.locator('[data-jobrow="N1"]').isVisible(), await wt()); await a.click('#wkThis'); await a.waitForTimeout(300); }
  // schedule in another week
  await a.click('#newJob'); await a.waitForTimeout(500); const ids = await a.evaluate(() => [...document.querySelectorAll('input,select')].filter(x => x.offsetParent && x.id).map(x => x.id).join()); 
  await a.fill('#edDate', '2027-01-13').catch(() => {}); await a.fill('#edCust', 'NEW CO').catch(() => {}); await a.selectOption('#edTask', 'Service').catch(() => {}); await a.selectOption('#edTech', 'tiaan@bc.co.za').catch(() => {}); await a.click('#edSave'); await a.waitForTimeout(1500);
  check('a job scheduled for another week: the list goes to that week', /Mon, 11 Jan/.test(await wt().catch(() => '')) && /NEW CO/.test(await a.locator('table.jobs').textContent().catch(() => '')), (await wt().catch(() => '')) + ' ' + ids.slice(0, 200));
  await a.setViewportSize({ width:390, height:800 }); await a.waitForTimeout(400); check('fits a phone', await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.click('#wkThis'); await a.waitForTimeout(300); if (SH) await a.locator('.wkbar').screenshot({ path:SH + '/week-phone.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
