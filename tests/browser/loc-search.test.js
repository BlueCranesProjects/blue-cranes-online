// 14 Dec: the location picker on the client's inventory has type search – the list shrinks to the matching locations
// (start of the name first; spaces, dots and dashes ignored), Enter picks the top match, or the typed text is added as new.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/loc-search.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const LOCS = ['BRAN SILO 4TH FLOOR', 'ON FRAME A MILL 5TH FLOOR', 'A-MLL-6TH FLOOR', 'B-MILL-7TH FLOOR', 'BRAN FLOOR 4', 'BIGBAG MIXBACK', 'DISPATCH SILO PACKING 3RD FLOOR', 'A-MIL.L 5TH FLOOR', 'PACKING 4TH FLOOR', 'PACKAGING'];
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
  const today = new Date().toISOString().slice(0, 10), id = today + '_C500N';
  const rows = LOCS.map((loc, i) => ({ id:'r' + i, serial:'S' + i, desc:'SHACKLE', swl:'1000', loc }));
  await p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'C500N', customer:'MILL CO', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'C500N', customer:'MILL CO', location:'Mill', tech:'Tiaan van Tonder', task:'Inspection', rows, savedAt:1 } })); }, [id, today, rows]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Open all/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const g = document.querySelector('[data-fold="todo"][aria-expanded="false"]'); if (g) g.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const x = document.querySelector('.item[data-i="0"] .ihead, .item[data-i="0"] [data-open], .item[data-i="0"]'); if (x) x.click(); }); await p.waitForTimeout(400);
  const n0 = await p.locator('[data-setloc]').count(); if (!n0) console.log('no data-setloc found');
  await p.evaluate(() => document.querySelector('[data-setloc]').click()); await p.waitForTimeout(400);
  check('picker opens with all 10 locations and the search box', await p.locator('#locChips [data-pickloc]').count() === 10 && await p.locator('#newLoc').count() === 1);
  await p.fill('#newLoc', '5th'); await p.waitForTimeout(150);
  const five = await p.$$eval('#locChips [data-pickloc]', bs => bs.map(b => b.textContent));
  check('typing "5th" shows only the 5th-floor locations', five.length === 2 && five.every(x => /5TH/.test(x)), five.join(' | '));
  await p.fill('#newLoc', 'pack'); await p.waitForTimeout(150);
  const pk = await p.$$eval('#locChips [data-pickloc]', bs => bs.map(b => b.textContent));
  check('"pack": names starting with it first, then the rest that contain it', pk.join('|') === 'PACKING 4TH FLOOR|PACKAGING|DISPATCH SILO PACKING 3RD FLOOR', pk.join(' | '));
  if (SH) await p.screenshot({ path:SH + '/search.png' });
  await p.fill('#newLoc', 'amill5'); await p.waitForTimeout(150);
  const am = await p.$$eval('#locChips [data-pickloc]', bs => bs.map(b => b.textContent));
  check('"amill5" (no dash or spaces) finds A-MIL.L 5TH FLOOR first', am[0] === 'A-MIL.L 5TH FLOOR', am.join(' | '));
  await p.press('#newLoc', 'Enter'); await p.waitForTimeout(500);
  let saved = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[0].loc, id);
  check('Enter picks the top match (not a new location)', saved === 'A-MIL.L 5TH FLOOR', saved);
  await p.evaluate(() => document.querySelector('[data-setloc]').click()); await p.waitForTimeout(400);
  await p.fill('#newLoc', 'Roof crane bay'); await p.waitForTimeout(150);
  check('no match: a hint and the button says Add as new', !(await p.locator('#locNone').isHidden()) && /Add "Roof crane bay" as new/.test(await p.innerText('#mAdd')));
  if (SH) await p.screenshot({ path:SH + '/new.png' });
  await p.click('#mAdd'); await p.waitForTimeout(500);
  saved = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[0].loc, id);
  check('the new location is used', saved === 'ROOF CRANE BAY', saved);   // new locations are saved in capitals (15 Dec)
  await p.evaluate(() => document.querySelector('[data-setloc]').click()); await p.waitForTimeout(400);
  await p.fill('#newLoc', 'packaging'); await p.waitForTimeout(150);
  check('typing an existing name (other case): the button uses it, no copy', /^Use PACKAGING$/.test(await p.innerText('#mAdd')));
  await p.click('#mAdd'); await p.waitForTimeout(400);
  const locs = await p.evaluate(id => { const l = JSON.parse(localStorage.getItem('bco-equipment'))[id]; return (l.locs || []).concat(l.rows.map(r => r.loc)); }, id);
  check('no duplicate "packaging"', locs.filter(x => /^packaging$/i.test(x)).every(x => x === 'PACKAGING'));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
