// Time sheet: a Home button on the screens with a back arrow (top right) and at the bottom of a finished day.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/home-button.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:600, height:960 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => localStorage.setItem('dts-v1', JSON.stringify({ settings:{ tech:'Tiaan van Tonder', reg:'CAA 562-958' }, schedule:{}, sheets:{ '2026-12-07':{ date:'2026-12-07', tech:'Tiaan van Tonder', assistant:'Eben', reg:'CAA 562-958', status:'submitted', clockIn:'07:30', clockOut:'16:00', firstOdo:'14863', lastOdo:'14868',
    condition:{ tyres:'A', windows:'A', water:'A', oil:'A', body:'A' }, jobs:[{ card:'C125209', customer:'SOUTH BAKELS', done:true, start:'09:00', end:'16:00' }] } } })));
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(1500);
  await p.click('nav [data-go="history"]').catch(() => {}); await p.waitForTimeout(600);
  await p.click('[data-detail="2026-12-07"]').catch(e => console.log('no detail button', e.message)); await p.waitForTimeout(800);
  check('day page: Home in the top bar', await p.locator('header a[aria-label="Home"]').count() === 1);
  check('day page: Home button at the bottom', await p.locator('main a.btn', { hasText:'Home' }).count() === 1);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(200);
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/home-bottom.png' });
  await p.evaluate(() => window.scrollTo(0, 0)); if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/home-top.png' });
  await Promise.all([p.waitForNavigation({ timeout:8000 }).catch(() => {}), p.click('main a.btn:has-text("Home")')]); await p.waitForTimeout(800);
  check('Home goes to the home screen', /\/\?home=1$/.test(p.url()), p.url());
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
