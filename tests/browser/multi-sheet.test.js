// Inventory import – several sheets (rule in README): a workbook with a sheet per site shows a chip per sheet; picking one loads its items,
// site and client; "All sheets" joins them with each item's location = its sheet's site.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/multi-sheet.test.js  (REAL=/path/to/file.xls adds a check on a real file)
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const fs = require('fs');
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(1500);
  // a test workbook like the client's census: title lines, then headings; one sheet per site, plus an empty sheet
  const buf = await p.evaluate(async () => { for (let i = 0; i < 80 && !window.XLSX; i++) await new Promise(r => setTimeout(r, 100));
    const X = window.XLSX; const wb = X.utils.book_new();
    const sheet = (site, items) => X.utils.aoa_to_sheet([['TEST CLIENT'], ['CENSUS OF LIFTING EQUIPMENT'], [site], ['NOVEMBER 2026'], [], ['SERIAL NO', 'DESCRIPTION', 'SAFE WORKING LOAD'], ...items, [], ['RED=UNSAFE FOR USE']]);
    X.utils.book_append_sheet(wb, sheet('NORTH PLANT', [['NP-1', 'SHACKLE', '2T'], ['NP-2', 'CHAIN BLOCK', '1T'], ['NP-3', 'WEB SLING 2M', '2T']]), 'NORTH');
    X.utils.book_append_sheet(wb, sheet('SOUTH DEPOT - PAARL', [['SD-1', 'EYE BOLT M12', '500KG'], ['SD-2', 'LEVER HOIST', '1.5T']]), 'SOUTH');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([[]]), 'Sheet2');
    return Array.from(new Uint8Array(X.write(wb, { type:'array', bookType:'xlsx' }))); }).catch(e => null);
  check('test workbook made', !!buf);
  // 1. Paper jobs → New paper job
  await p.click('[data-tab="paper"]'); await p.waitForTimeout(1500); await p.click('#pjNewOpen'); await p.waitForTimeout(400);
  await p.setInputFiles('#pjFile', { name:'TEST_CLIENT.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf) }); await p.waitForTimeout(1200);
  const chips = async () => p.$$eval('[data-invsheet]', a => a.map(x => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')));
  let c = await chips(); check('paper job: a chip per sheet with items + All sheets (empty sheet left out)', c.length === 3 && /NORTH PLANT · 3\*/.test(c[0]) && /SOUTH DEPOT - PAARL · 2/.test(c[1]) && /All sheets · 5/.test(c[2]), c.join(' | '));
  check('paper job: client and site come from the title lines', await p.inputValue('#pjCust') === 'TEST CLIENT' && await p.inputValue('#pjSite') === 'NORTH PLANT', await p.inputValue('#pjCust') + ' / ' + await p.inputValue('#pjSite'));
  check('paper job: 3 items will be on the inventory', /3 items<\/b>|3 items/.test(await p.innerText('main')));
  await p.click('[data-invsheet="pj:1"]'); await p.waitForTimeout(300); c = await chips();
  check('paper job: picking SOUTH loads its 2 items and its site', /\*$/.test(c[1]) && await p.inputValue('#pjSite') === 'SOUTH DEPOT - PAARL' && /2 items/.test(await p.innerText('main')), c.join(' | ') + ' / ' + await p.inputValue('#pjSite'));
  await p.fill('#pjSite', 'My own site'); await p.locator('#pjSite').dispatchEvent('input'); await p.click('[data-invsheet="pj:0"]'); await p.waitForTimeout(300);
  check('paper job: a site typed by hand is kept when changing sheet', await p.inputValue('#pjSite') === 'My own site');
  await p.click('[data-invsheet="pj:all"]'); await p.waitForTimeout(300);
  const all = await p.evaluate(() => (window.__S || null)); // not exposed – check the text instead
  check('paper job: All sheets → 5 items', /5 items/.test(await p.innerText('main')));
  // 2. New job from the client's file
  await p.click('[data-tab="jobs"]'); await p.waitForTimeout(1200); await p.click('[data-tab="inv"]'); await p.waitForTimeout(800);
  if (await p.$('#ifile')){ await p.setInputFiles('#ifile', { name:'TEST_CLIENT.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf) }); await p.waitForTimeout(1200);
    c = await chips(); check('new job from file: chips shown, first sheet chosen', c.length === 3 && /\*$/.test(c[0]), c.join(' | '));
    check('new job from file: site filled from the sheet', await p.inputValue('#njSite') === 'NORTH PLANT', await p.inputValue('#njSite'));
    await p.click('[data-invsheet="inv:1"]'); await p.waitForTimeout(300);
    check('new job from file: picking SOUTH changes the site and items', await p.inputValue('#njSite') === 'SOUTH DEPOT - PAARL' && /SD-1/.test(await p.innerText('main')) && !/NP-1/.test(await p.innerText('main')));
    await p.click('[data-invsheet="inv:all"]'); await p.waitForTimeout(300); const t = await p.innerText('main');
    check('new job from file: All sheets lists both sites\' items', /NP-1/.test(t) && /SD-2/.test(t)); }
  else check('new job from file screen found', false);
  // 3. the client's real file (not kept in the repo)
  if (process.env.REAL && fs.existsSync(process.env.REAL)){
    await p.click('[data-tab="paper"]'); await p.waitForTimeout(800); if (await p.$('#pjNewClose')) { await p.click('#pjNewClose'); await p.waitForTimeout(300); } await p.click('#pjNewOpen'); await p.waitForTimeout(300);
    await p.setInputFiles('#pjFile', process.env.REAL); await p.waitForTimeout(1500); c = await chips();
    console.log('   real file chips: ' + c.join(' | ') + ' · client ' + await p.inputValue('#pjCust') + ' · site ' + await p.inputValue('#pjSite'));
    check('real file: 6 sheets with items + All sheets', c.length === 7); }
  check('page not wider than the screen; no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
  await p.screenshot({ path:process.env.SHOT || '/dev/null', fullPage:false }).catch(() => {});
  await ctx.close(); console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
