// 🧹 Tidy all clients (rule: README "Tidy all clients"): one preview of every client's untidy items grouped by wording, untick a wording to leave it,
// Change saves corrections per client and shares the changed clients.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/tidy-all.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-10';
  const R = (id, serial, desc, swl) => ({ id, serial, desc, make:'', swl:swl || '', len:'', loc:'', status:'SAFE' });
  const eq = (n, cust, rows) => ({ kind:'equipment', id:D + '_C' + n + 'N', date:D, job:'C' + n + 'N', customer:cust, location:'Paarl', tech:'Tiaan van Tonder', rows, signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:eq(1, 'MESSY FOODS', [R('a', 'V1', 'VEICHLE SUPPORT STAND'), R('b', 'V2', 'VEICHLE SUPPORT STAND'), R('c', 'G1', 'GOOD THING')]),
    [U + '/items/eq-2']:eq(2, 'OTHER FARM', [R('d', 'T1', 'TROLLEY JACK'), R('e', 'V3', 'VEICHLE SUPPORT STAND')]),
    [U + '/items/eq-3']:eq(3, 'NEAT CO', [R('f', 'N1', 'CHAIN BLOCK', '1000')]) };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(500);
  await p.goto(B + 'admin/'); await p.waitForTimeout(3000); await p.click('[data-tab="clients"]'); await p.waitForTimeout(3000);
  const bt = await p.locator('#tdAllBtn').innerText().catch(() => ''); check('Client list: 🧹 Tidy all clients (4 items)', /Tidy all clients \(4 items\)/.test(bt), bt);
  await p.click('#tdAllBtn'); await p.waitForTimeout(800);
  let t = await p.innerText('#tidyAllCard'); check('preview: VEICHLE SUPPORT STAND → VEHICLE SUPPORT STAND (3 items, 2 clients), TROLLEY JACK → HYDRAULIC TROLLEY JACK', /VEICHLE SUPPORT STAND\s+VEHICLE SUPPORT STAND\s+3/.test(t) && /TROLLEY JACK\s+HYDRAULIC TROLLEY JACK\s+1/.test(t) && /Change 4 items at 2 clients/.test(t), t.replace(/\s+/g, ' ').slice(0, 500));
  if (SH) await p.screenshot({ path:SH + '/tidyall.png' });
  const rows = await p.$$eval('#tidyAllCard tbody tr', a => a.map(tr => tr.innerText)); const ti = rows.findIndex(r => /TROLLEY JACK/.test(r));
  await p.click('[data-tak="' + ti + '"]'); await p.waitForTimeout(400);
  t = await p.innerText('#tidyAllCard'); check('untick a wording → Change 3 items at 2 clients', /Change 3 items at 2 clients/.test(t), (t.match(/Change[^\n]*/) || [''])[0]);
  await p.click('#taGo'); await p.waitForTimeout(3500);
  const docs = Object.keys(DB).filter(k => /reg-edit-/.test(k)).map(k => DB[k]); const sets = docs.flatMap(d => Object.values(d.items || {}).map(x => x.set && x.set.desc));
  check('saved: corrections for both clients, 3 × VEHICLE SUPPORT STAND, the trolley jack left', docs.length === 2 && sets.filter(s => s === 'VEHICLE SUPPORT STAND').length === 3 && !sets.includes('HYDRAULIC TROLLEY JACK'), JSON.stringify(sets));
  const b2 = await p.locator('#tdAllBtn').innerText().catch(() => ''); check('afterwards: 1 item left to tidy', /\(1 item\)/.test(b2), b2);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
