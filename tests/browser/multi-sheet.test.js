// Inventory import – several sheets (rule in README): a workbook with a sheet per site shows a chip per sheet; picking one loads its items,
// site and client – one job per site, no "All sheets". An area in the description ((BOILER HOUSE), @WINELANDS PORK) goes to ITEM LOCATION.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/multi-sheet.test.js  (REAL=/path/to/file.xls adds a check on a real file)
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const fs = require('fs');
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(1500);
  // a test workbook like the client's census: title lines, then headings; one sheet per site, plus an empty sheet
  const buf = await p.evaluate(async () => { for (let i = 0; i < 80 && !window.XLSX; i++) await new Promise(r => setTimeout(r, 100));
    const X = window.XLSX; const wb = X.utils.book_new();
    const sheet = (site, items) => X.utils.aoa_to_sheet([['TEST CLIENT'], ['CENSUS OF LIFTING EQUIPMENT'], [site], ['NOVEMBER 2026'], [], ['SERIAL NO', 'DESCRIPTION', 'SAFE WORKING LOAD'], ...items, [], ['RED=UNSAFE FOR USE']]);
    X.utils.book_append_sheet(wb, sheet('NORTH PLANT', [['NP-1', 'SHACKLE', '2T'], ['NP-2', 'CRAWL BEAM (BOILER HOUSE) - 2m', '1T'], ['NP-3', 'WEB SLING - 2m @WINELANDS PORK-GIANT', '2T'], ['NP-4', 'HARNESS(GUNNEBO)', '150KG']]), 'NORTH');
    X.utils.book_append_sheet(wb, sheet('SOUTH DEPOT - PAARL', [['SD-1', 'EYE BOLT M12', '500KG'], ['SD-2', 'LEVER HOIST', '1.5T']]), 'SOUTH');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([[]]), 'Sheet2');
    return Array.from(new Uint8Array(X.write(wb, { type:'array', bookType:'xlsx' }))); }).catch(e => null);
  check('test workbook made', !!buf);
  // 1. Paper jobs → New paper job
  await p.click('[data-tab="paper"]'); await p.waitForTimeout(1500); await p.click('#pjNewOpen'); await p.waitForTimeout(400);
  await p.setInputFiles('#pjFile', { name:'TEST_CLIENT.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf) }); await p.waitForTimeout(1200);
  const chips = async () => p.$$eval('[data-invsheet]', a => a.map(x => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')));
  let c = await chips(); check('paper job: tick boxes per site + "All sites in the file · 6"; the first site ticked; empty sheet left out', c.some(x => /All sites in the file · 6/.test(x)) && c.some(x => /☑ NORTH PLANT · 4\*/.test(x)) && c.some(x => /☐ SOUTH DEPOT - PAARL · 2$/.test(x)) && !c.some(x => /Sheet2/.test(x)), c.join(' | '));
  check('paper job: client and site come from the title lines', await p.inputValue('#pjCust') === 'TEST CLIENT' && await p.inputValue('#pjSite') === 'NORTH PLANT', await p.inputValue('#pjCust') + ' / ' + await p.inputValue('#pjSite'));
  check('paper job: 4 items will be on the inventory', /4 items/.test(await p.innerText('main')));
  await p.click('[data-invsheet="pj:t1"]'); await p.waitForTimeout(300); c = await chips();
  check('paper job: ticking SOUTH as well → both sites, 6 items, "2 sites ticked"', c.some(x => /☑ SOUTH DEPOT - PAARL · 2\*/.test(x)) && c.some(x => /☑ NORTH PLANT · 4\*/.test(x)) && /6 items/.test(await p.innerText('main')) && /2 sites ticked/.test(await p.innerText('main')), c.join(' | '));
  await p.click('[data-invsheet="pj:t0"]'); await p.waitForTimeout(300);
  check('paper job: unticking NORTH → only SOUTH: 2 items, its site', /2 items/.test(await p.innerText('main')) && await p.inputValue('#pjSite') === 'SOUTH DEPOT - PAARL', await p.inputValue('#pjSite'));
  await p.click('[data-invsheet="pj:tall"]'); await p.waitForTimeout(300); c = await chips();
  check('paper job: All sites in the file → 6 items, every site ticked', /6 items/.test(await p.innerText('main')) && c.filter(x => /^☑/.test(x)).length === 3, c.join(' | '));
  await p.fill('#pjSite', 'My own site'); await p.locator('#pjSite').dispatchEvent('input'); await p.click('[data-invsheet="pj:t1"]'); await p.waitForTimeout(300);
  check('paper job: a site typed by hand is kept when changing the ticks', await p.inputValue('#pjSite') === 'My own site');
  // 2. New job from the client's file
  await p.click('[data-tab="jobs"]'); await p.waitForTimeout(1200); await p.click('#newJob'); await p.waitForTimeout(600); await p.click('#edToFile'); await p.waitForTimeout(800);
  if (await p.$('#ifile')){ await p.setInputFiles('#ifile', { name:'TEST_CLIENT.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf) }); await p.waitForTimeout(1200);
    c = await chips(); check('new job from file: chips shown, first sheet chosen', c.length === 2 && /\*$/.test(c[0]), c.join(' | '));
    check('new job from file: site filled from the sheet', await p.inputValue('#njSite') === 'NORTH PLANT', await p.inputValue('#njSite'));
    { const t = await p.innerText('main'); check('area in the description goes to ITEM LOCATION, a make in brackets stays', /BOILER HOUSE/.test(t) && /CRAWL BEAM - 2m/.test(t) && /WEB SLING - 2m - GIANT/.test(t) && /WINELANDS PORK/.test(t) && /HARNESS\(GUNNEBO\)/.test(t), t.slice(t.indexOf('NP-1'), t.indexOf('NP-1') + 400)); }
    { const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#icen')]); const f = require('os').tmpdir() + '/ms-census.xlsx'; await dl.saveAs(f);
      const names = await p.evaluate(async b64 => { const wb = XLSX.read(b64, { type:'base64' }); return wb.SheetNames.map(n => n + ':' + XLSX.utils.sheet_to_json(wb.Sheets[n], { header:1 }).slice(0, 4).map(r => r[0]).join('/') + ':' + XLSX.utils.sheet_to_json(wb.Sheets[n], { header:1 }).length); }, fs.readFileSync(f).toString('base64'));
      check('census layout download: one sheet per site in the census template, month from the file', names.length === 2 && /^NORTH PLANT:TEST CLIENT\/CENSUS OF LIFTING EQUIPMENT\/NOVEMBER 2026\/ITEM NO::/.test(names[0]) && /^SOUTH DEPOT - PAARL:/.test(names[1]), names.join(' | ')); }
    await p.click('[data-invsheet="inv:1"]'); await p.waitForTimeout(300);
    check('new job from file: picking SOUTH changes the site and items', await p.inputValue('#njSite') === 'SOUTH DEPOT - PAARL' && /SD-1/.test(await p.innerText('main')) && !/NP-1/.test(await p.innerText('main')));
  }
  else check('new job from file screen found', false);
  // 2b. a VEOLIA-style file: town + site lines, a real Excel date, (Gate Pin) → notes, a second site heading inside the sheet with the headings again
  { const b2 = await p.evaluate(() => { const X = window.XLSX, wb = X.utils.book_new(); const H = ['ITEM NO:', 'DESCRIPTION:', 'TONNAGE:', 'ITEM LOCATION:'];
      const ws = X.utils.aoa_to_sheet([['VEOLIA'], ['CENSUS OF LIFTING EQUIPMENT'], [new Date(Date.UTC(2026, 4, 1))], [], ['Stanford: (Gate Pin: 1289#)'], ['Stanford Waste Water Treatment Works:'], H,
        ['SF 1', 'JIB CRANE', '80KG', 'RASS PUMPS'], ['SF2', 'JIB CRANE', '80KG', 'PUMP SET 1'], [], ['Stanford:'], H, ['3B', 'JIB ARM C/W WINCH', '280KG', 'KLEIN RIVIER PUMP STATION']], { cellDates:true });
      X.utils.book_append_sheet(wb, ws, 'STANFORD'); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['VEOLIA'], ['CENSUS OF LIFTING EQUIPMENT'], ['MAY 2026'], [], ['Hermanus:'], ['Workshop:'], H, ['V1', 'TRIPOD', '500 KG', 'WORKSHOP']]), 'HERMANUS WS');
      return Array.from(new Uint8Array(X.write(wb, { type:'array', bookType:'xlsx' }))); });
    await p.setInputFiles('#ifile', { name:'VEOLIA.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(b2) }); await p.waitForTimeout(1200);
    c = await chips(); const t = await p.innerText('main');
    check('sites inside a sheet: sheet chips, then a chip per site on the sheet', /STANFORD · 3\*/.test(c.join('|')) && /HERMANUS WS · 1/.test(c.join('|')) && /Stanford Waste Water Treatment Works · 2\*/.test(c.join('|')) && /Stanford · 1/.test(c.join('|')), c.join(' | '));
    check('site from the title lines, (Gate Pin) to What to do, headings not read as an item', await p.inputValue('#njSite') === 'Stanford Waste Water Treatment Works' && await p.inputValue('#njTodo') === 'Gate Pin: 1289#' && !/ITEM NO:/.test(t.slice(t.indexOf('SERIAL NR'))), await p.inputValue('#njSite') + ' / ' + await p.inputValue('#njTodo'));
    // All sites on the sheet in one job: each item's site goes to ITEM LOCATION
    await p.click('[data-invsheet="inv:a0"]'); await p.waitForTimeout(400); c = await chips(); const ta = await p.innerText('main');
    check('All sites on STANFORD: one chip, chosen; 3 items; site = the sheet; each site in Item location', /All sites on STANFORD · 3\*/.test(c.join('|')) && /SF 1/.test(ta) && /3B/.test(ta)
      && await p.inputValue('#njSite') === 'STANFORD' && /Stanford Waste Water Treatment Works – RASS PUMPS/i.test(ta) && /Stanford – KLEIN RIVIER PUMP STATION/i.test(ta), c.join(' | ') + ' / ' + await p.inputValue('#njSite'));
    await p.click('[data-invsheet="inv:2"]'); await p.waitForTimeout(300);
    check('town line goes in front of the site (Hermanus – Workshop)', await p.inputValue('#njSite') === 'Hermanus – Workshop', await p.inputValue('#njSite')); }
  // 3. the client's real file (not kept in the repo)
  if (process.env.REAL && fs.existsSync(process.env.REAL)){
    await p.click('[data-tab="paper"]'); await p.waitForTimeout(800); if (await p.$('#pjNewClose')) { await p.click('#pjNewClose'); await p.waitForTimeout(300); } await p.click('#pjNewOpen'); await p.waitForTimeout(300);
    await p.setInputFiles('#pjFile', process.env.REAL); await p.waitForTimeout(1500); c = await chips();
    console.log('   real file chips: ' + c.join(' | ') + ' · client ' + await p.inputValue('#pjCust') + ' · site ' + await p.inputValue('#pjSite'));
    check('real file: 6 sheets with items', c.length === 6); }
  check('page not wider than the screen; no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
  await p.screenshot({ path:process.env.SHOT || '/dev/null', fullPage:false }).catch(() => {});
  await ctx.close(); console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
