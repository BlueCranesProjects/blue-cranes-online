// 21 Dec: an older finished job that the client signed (outside the Jobs list's week) must not show under Needs attention → not signed by the client.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/old-signed.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-11-24', D2 = '2026-11-25';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J1':{ card:'C125016', customer:'ACCOLADE WINES', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Inspection', inv:[{ serial:'A1', desc:'SHACKLE' }] },
    'jobs/J2':{ card:'C124776', customer:'Waterkloof Wines', tech:'tiaan@bc.co.za', date:D2, status:'done', sheetDate:D2, task:'Inspection', inv:[{ serial:'W1', desc:'SHACKLE' }] },
    [U + '/items/eq-' + D + '_C125016']:{ kind:'equipment', id:D + '_C125016', sched:'A_J1', date:D, job:'C125016', customer:'ACCOLADE WINES', tech:'Tiaan van Tonder', rows:[{ id:'a', serial:'A1', desc:'SHACKLE', status:'SAFE' }], signoff:{ name:'Thian Basson', sig:SIG, at:D + 'T13:27:00Z', mail:'sent' } },
    [U + '/items/eq-' + D2 + '_C124776']:{ kind:'equipment', id:D2 + '_C124776', sched:'A_J2', date:D2, job:'C124776', customer:'Waterkloof Wines', tech:'Tiaan van Tonder', rows:[{ id:'w', serial:'W1', desc:'SHACKLE', status:'SAFE' }] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-21T16:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(6000);
  const att = await a.locator('#attCard').innerText().catch(() => '');
  check('Needs attention: the signed older job (Accolade, 24 Nov) is not under "not signed"', !/ACCOLADE/.test(att), att.replace(/\s+/g, ' ').slice(0, 300));
  check('Needs attention: the really unsigned older job (Waterkloof) still is', /1 not signed by the client/.test(att) && /Waterkloof/.test(att));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
