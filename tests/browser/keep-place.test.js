// Keep your place (rule: README "Keep your place"): Admin → Jobs, scroll down, open a job, Cancel / phone back → the list is where you left it,
// also after visiting the inventory page and coming back. Time sheet: a screen you go back to opens where you left it.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/keep-place.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG } };
  for (let i = 0; i < 60; i++){ const d = '2026-12-' + String(1 + (i % 20)).padStart(2, '0'); DB['jobs/J' + i] = { card:'C1250' + String(i).padStart(2, '0') + 'N', customer:'Client ' + i, site:'Site', tech:'tiaan@bc.co.za', date:d, task:'Service' }; }
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:800 }, deviceScaleFactor:1 }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); await a.clock.install({ time:new Date('2026-12-23T08:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(2000); await a.click('#wkPrev'); await a.waitForTimeout(1500);   // last week
  await a.getByText('▾ Open all days').click(); await a.waitForTimeout(500); const nv = await a.locator('[data-edit]:visible').count(); const btn = a.locator('[data-edit]:visible').nth(nv - 1); await btn.scrollIntoViewIfNeeded(); await a.mouse.wheel(0, 1); await a.waitForTimeout(400);
  const y0 = await a.evaluate(() => window.scrollY); const id = await btn.getAttribute('data-edit');
  check('Jobs list scrolled well down', y0 > 800, String(y0));
  await btn.click(); await a.waitForTimeout(700);
  check('the job opens at the top', await a.evaluate(() => window.scrollY) < 400 && await a.locator('#edCancel').count() === 1);
  await a.click('#edCancel'); await a.waitForTimeout(800);
  let y1 = await a.evaluate(() => window.scrollY); check('Cancel → back at the same place in the Jobs list', Math.abs(y1 - y0) < 60, y0 + ' → ' + y1);
  await a.locator('[data-edit="' + id + '"]:visible').click(); await a.waitForTimeout(600); await a.goBack(); await a.waitForTimeout(900);
  y1 = await a.evaluate(() => window.scrollY); check('phone back button → same place', Math.abs(y1 - y0) < 60, y0 + ' → ' + y1);
  await a.goto(B + 'equipment/'); await a.waitForTimeout(800); await a.goto(B + 'admin/'); await a.waitForTimeout(3500);
  y1 = await a.evaluate(() => window.scrollY); check('to another page and back to Admin → Jobs at the same place', Math.abs(y1 - y0) < 60, y0 + ' → ' + y1);
  check('… and still on last week', /Last week/.test(await a.innerText('.wkt')));
  await a.click('[data-tab="paper"]'); await a.waitForTimeout(500); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(600);
  y1 = await a.evaluate(() => window.scrollY); check('another tab and back to Jobs → same place', Math.abs(y1 - y0) < 60, y0 + ' → ' + y1);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
