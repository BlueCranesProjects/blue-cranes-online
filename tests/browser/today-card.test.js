// 21 Dec: the Today / next job card left the home screen – the Technicians screen (time sheet) shows today's jobs and ▶ Next.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/today-card.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const d0 = new Date(), K0 = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  const DB = { 'jobs/J4':{ card:'C125400N', customer:'DISTELL', tech:'tiaan@bc.co.za', date:K0, time:'08:00', status:'assigned', task:'Inspection' }, 'admins/tiaan@bc.co.za':{ owner:true }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'data:image/png;base64,AAAA' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 }, deviceScaleFactor:2 }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { window.__noNews = true; });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); });
  const d = new Date(), K = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const COND = { Tyres:'A', Windows:'A', Water:'A', Oil:'A', Body:'A' };
  await p.evaluate(([K, COND]) => localStorage.setItem('dts-v1', JSON.stringify({ settings:{ tech:'Tiaan van Tonder' }, schedule:{}, sheets:{ [K]:{ reg:'CA 1', firstOdo:'1000', startedAt:new Date().toISOString(), tech:'Tiaan van Tonder', condition:COND, jobs:[] } } })), [K, COND]);
  await p.goto(B + '?home=1'); await p.waitForTimeout(1500);
  check('home: no Today / next job card', !(await p.locator('.card.today').count()));
  const tile = await p.locator('a.tile[href="timesheet/"]').innerText(); check('home: tile "Technicians"', /^TECHNICIANS|^Technicians/m.test(tile), tile.replace(/\s+/g, ' '));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/home.png' });
  await p.click('a.tile[href="timesheet/"]'); await p.waitForTimeout(2500);
  const ts = await p.locator('body').innerText(); check('Technicians screen shows the next job', /Next/i.test(ts) && /DISTELL/.test(ts), ts.replace(/\s+/g, ' ').slice(0, 300));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/tech.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
