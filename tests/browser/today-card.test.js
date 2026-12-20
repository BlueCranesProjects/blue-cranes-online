// Home Today card: counts only the jobs that are really on today (same rule as the time sheet) – a finished
// multi-day job from earlier in the month (e.g. C124819, 4 days from 1 Dec, worked 1–3 Dec) is not "planned" any more.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/today-card.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'data:image/png;base64,AAAA' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 }, deviceScaleFactor:2 }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => { const T = new Date('2026-12-20T19:50:00').getTime(), D = Date; window.Date = class extends D { constructor(...a){ super(...(a.length ? a : [T])); } static now(){ return T; } }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); });
  const set = sched => p.evaluate(s => localStorage.setItem('dts-v1', JSON.stringify({ settings:{ tech:'Tiaan van Tonder' }, schedule:s, sheets:{} })), sched);
  const old = { 'A_J1':{ id:'A_J1', assigned:true, date:'2026-12-01', days:4, parts:['2026-12-01','2026-12-02','2026-12-03'], addedTo:'2026-12-03', card:'C124819', customer:'PIONEERFOODS WORCESTER' },
    'A_J2':{ id:'A_J2', assigned:true, date:'2026-12-14', days:3, card:'C125360Q', customer:'BB Cranes' },
    'A_J3':{ id:'A_J3', assigned:true, date:'2026-12-18', card:'C125364Q', customer:'BB Cranes', addedTo:'2026-12-18' } };
  await set(old); await p.goto(B + '?home=1'); await p.waitForTimeout(1200);
  let t = await p.locator('.card.today').innerText(); check('no job named on the card, Start day button', !/planned|PIONEER|first/.test(t) && /Start day/.test(t), t.replace(/\s+/g, ' '));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/today-card.png' });
  await set(Object.assign({}, old, { 'A_J4':{ id:'A_J4', assigned:true, date:'2026-12-20', time:'08:00', card:'C125400N', customer:'DISTELL' },
    'A_J5':{ id:'A_J5', assigned:true, date:'2026-12-18', days:3, cont:true, parts:['2026-12-18'], card:'C125401', customer:'SPIER' } }));
  await p.goto(B + '?home=1'); await p.waitForTimeout(1200);
  t = await p.locator('.card.today').innerText(); check('still no job named with jobs today', !/planned|DISTELL|SPIER/.test(t) && /Start day/.test(t), t.replace(/\s+/g, ' '));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
