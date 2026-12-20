// 20 Dec: the three overhead crane rules in Learned are taken out once; other learned fixes stay.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    'settings/descNames':{ learned:{ 'OVERHEAD CRANE':'OVERHEAD CRANE, ROPE HOIST', 'OVERHEAD CRANE ROPE HOIST':'OVERHEAD CRANE, CHAIN HOIST', 'SINGLE GIRDER CRANE C W HOIST 7MM':'SINGLE GIRDER CRANE, ROPE HOIST-7MM', 'BEAM WITH CRAWL':'LOAD BEAM, CRAWL' }, custom:[{ name:'REACH TRUCK' }] } };
  const ctx = await b.newContext({ serviceWorkers:'block' }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(4000);
  const c = await p.evaluate(() => window.Cloud.getSetting('descNames'));
  check('the three crane rules are gone, BEAM WITH CRAWL and the own names stay', JSON.stringify(Object.keys(c.learned || {})) === '["BEAM WITH CRAWL"]' && (c.custom || []).length === 1 && c.learnedDropped, JSON.stringify(c.learned));
  const r = await p.evaluate(c => { const L = BC.stdList(c), n = d => BC.tidyDesc(d, '', L).desc; return [n('OVERHEAD CRANE'), n('OVERHEAD CRANE, ROPE HOIST'), n('OVERHEAD CRANE, CHAIN HOIST')]; }, c);
  check('overhead cranes keep what was written', r.join('|') === 'OVERHEAD CRANE|OVERHEAD CRANE, ROPE HOIST|OVERHEAD CRANE, CHAIN HOIST', r.join(' | '));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); })();
