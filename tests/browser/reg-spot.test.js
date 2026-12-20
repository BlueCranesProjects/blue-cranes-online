// 20 Dec: Client inventories – back from a client to the list keeps your place (button, browser back, and after ✎ Edit list).
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' }, [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] } };
  for (let n = 1; n <= 40; n++){ const c = 'CLIENT ' + String(n).padStart(2, '0'), d = '2026-12-' + String(1 + (n % 9)).padStart(2, '0');
    DB[U + '/items/eq-' + n] = { kind:'equipment', id:d + '_C' + n, date:d, job:'C' + n + 'N', customer:c, location:'Paarl', tech:'Tiaan van Tonder', rows:[{ id:'r', serial:'X' + n, desc:'CHAIN BLOCK', make:'YALE', swl:'1000', status:'SAFE' }], signoff:{ name:'P', sig:'x', at:d + 'T10:00:00.000Z' } }; }
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:800, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500); await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  await p.evaluate(() => document.querySelector('[data-regc="CLIENT 33"]').scrollIntoView({ block:'center' })); await p.waitForTimeout(300);
  const y0 = await p.evaluate(() => window.scrollY);
  await p.click('[data-regc="CLIENT 33"]'); await p.waitForTimeout(600);
  check('client opens at the top', await p.evaluate(() => window.scrollY) < 50 && /CLIENT 33/.test(await p.innerText('main')), '');
  await p.click('#regBack'); await p.waitForTimeout(800);
  const y1 = await p.evaluate(() => window.scrollY), mark = await p.evaluate(() => document.querySelector('[data-regc="CLIENT 33"]').style.boxShadow);
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/spot.png' });
  check('← Back: the list is where it was, CLIENT 33 marked', y0 > 500 && Math.abs(y1 - y0) < 40 && /3px/.test(mark), [y0, y1, mark].join(' '));
  // the browser's back
  await p.click('[data-regc="CLIENT 33"]'); await p.waitForTimeout(600); await p.goBack(); await p.waitForTimeout(900);
  { const y2 = await p.evaluate(() => window.scrollY); check('browser back: same place', Math.abs(y2 - y0) < 40, [y0, y2].join(' ')); }
  // after a reload (as after ✎ Edit list), the spot is still known
  await p.click('[data-regc="CLIENT 33"]'); await p.waitForTimeout(600);
  await p.reload(); await p.waitForTimeout(4000);
  if (!(await p.$('#regBack'))){ await p.click('[data-tab="clients"]').catch(() => {}); await p.waitForTimeout(3000); await p.click('[data-regc="CLIENT 33"]').catch(() => {}); await p.waitForTimeout(600); }
  await p.click('#regBack'); await p.waitForTimeout(900);
  { const vis = await p.evaluate(() => { const r = document.querySelector('[data-regc="CLIENT 33"]').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }); check('after a reload: back brings CLIENT 33 into view', vis, ''); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); })();
