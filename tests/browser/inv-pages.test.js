// Big inventories in pages (11 Dec): an open group shows 10 items, then "Show 10 more · n left in this group";
// a searched item and a newly added item are always shown.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/inv-pages.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } });
  await fake(ctx, { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] }, 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za' },
    'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:SIG } });
  await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(2500);
  const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }), id = today + '_PG1';
  const rows = Array.from({ length:35 }, (_, i) => ({ id:'r' + i, serial:'SH' + (100 + i), desc:'Bow shackle', make:'Crosby', swl:'2000', loc:'Workshop', status:'', t:0 }));
  await p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'PG1', customer:'Big Client', edit:true }));
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = ts.sheets || {}; ts.sheets[today] = Object.assign(ts.sheets[today] || {}, { date:today, jobs:[{ card:'PG1', customer:'Big Client', startedAt:new Date().toISOString() }] }); localStorage.setItem('dts-v1', JSON.stringify(ts));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'PG1', customer:'Big Client', location:'Cape Town', tech:'Tiaan', task:'Inspection', rows, savedAt:1 } })); }, [id, today, rows]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  const fold = p.locator('[data-fold^="g|todo"]').first(); if (await fold.getAttribute('aria-expanded') !== 'true') await fold.click(); await p.waitForTimeout(300);
  const cards = () => p.locator('[data-tog]').count();
  check('an open group shows 10 items', await cards() === 10, String(await cards()));
  check('…and a "Show 10 more" button with what is left', /Show 10 more · 25 left in this group/.test(await p.innerText('main')));
  if (SH) await p.screenshot({ path:SH + '/pages.png', fullPage:true });
  await p.click('[data-more]'); await p.waitForTimeout(300);
  check('Show more adds 10', await cards() === 20 && /Show 10 more · 15 left/.test(await p.innerText('main')), String(await cards()));
  await p.click('[data-more]'); await p.click('[data-more]'); await p.waitForTimeout(300);
  check('all shown: no more button', await cards() === 35 && await p.locator('[data-more]').count() === 0, String(await cards()));
  await p.fill('#iq', 'SH134'); await p.waitForTimeout(600);
  check('search finds an item past the first page', /SH134/.test(await p.innerText('main')) && await cards() === 1, String(await cards()));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
