// 22 Dec: ⚙ Advanced = three lists (Names, Groups & certificates, Manufacturers); tap a row → a small box; every change saves at once,
// nothing else in the set-up is touched; the certificates follow a group's choice. Run: node tests/browser/std-edit.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-16';
  const rows = [{ id:'r1', serial:'OC 1', desc:'OVERHEAD CRANE', make:'DEMAG', swl:'2000', status:'SAFE', t:1 },
    { id:'r2', serial:'SB 1', desc:'SPREADER BEAM', swl:'3000', status:'SAFE', t:1 }, { id:'r3', serial:'SH 1', desc:'SHACKLE', swl:'4750', status:'SAFE', t:1 }, { id:'r4', serial:'FL 1', desc:'FORKLIFT', make:'TOYOTA', swl:'2500', status:'SAFE', t:1 }];
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 1', sig:SIG }], emails:['tiaan@bc.co.za'] },
    'settings/descNames':{ custom:[{ name:'GEARBOX LIFTER', also:['gearbox lifter', 'gb lifter'] }], extra:{ 'WINCH':['capstan'] }, learned:{ 'OLD THING':'WINCH' }, keep:['ZZ WIDGET'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-SE':{ card:'C125500', customer:'Spier Wines', site:'Stellenbosch', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Load test', doneAt:D + 'T12:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125500']:{ kind:'equipment', id:D + '_C125500', sched:'A_J-SE', date:D, job:'C125500', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, rows, signoff:{ at:1 } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.addInitScript(() => { try { localStorage.setItem('bco-desc-adv', '1'); } catch(e){} }); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-17T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const open = async () => { await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(500); };
  const certs = async () => { await open(); const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }), a.click('[data-certs="J-SE"]')]);
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'se-')), 'c.pdf'); await dl.saveAs(out); return { out, pages:execFileSync('pdftotext', ['-layout', out, '-']).toString().split('\f').filter(x => x.trim()) }; };
  const kind = p => /LOAD TEST CERTIFICATE/i.test(p) ? 'LT' : /INSPECTION CERTIFICATE/i.test(p) ? 'INSP' : '?';
  const byItem = c => Object.fromEntries(c.pages.map(p => [(p.match(/(OC|SB|SH|FL) 1/) || [''])[0], kind(p)]));
  let c = await certs(); let k = byItem(c);
  check('before: crane on a load test certificate, spreader and shackle on inspection certificates', k['OC 1'] === 'LT' && k['SB 1'] === 'INSP' && k['SH 1'] === 'INSP' && !k['FL 1'], JSON.stringify(k));
  // ---- Control room → Descriptions ----
  await a.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await a.waitForTimeout(800); await a.click('.croom'); await a.waitForTimeout(500); await a.click('nav.sub [data-tab="dsetup"]'); await a.waitForTimeout(1500);
  const CFG = () => DB['settings/descNames'], q = x => '[' + x + ']';
  const tab = async k => { await a.click('[data-datab="' + k + '"]'); await a.waitForTimeout(250); };
  const box = async sel => { await a.evaluate(x => { const el = document.querySelector(x), d = el && el.closest('details'); if (d) d.open = true; }, sel); await a.click(sel); await a.waitForSelector('#daBox'); };
  const ok = async () => { await a.click('#dbOk'); await a.waitForTimeout(500); };
  check('three lists, Names first; none of the old boxes and no big Save button', (await a.$$eval('[data-datab]', x => x.map(y => y.dataset.datab).join())) === 'names,groups,makes' && !(await a.locator('#dsSave').count()) && !(await a.locator('#daCard table').count()));
  const secOf = sel => a.evaluate(x => { const el = document.querySelector(x), d = el && el.closest('.das'); return d && d.dataset.das; }, sel);
  const sorted = x => x.join() === x.slice().sort((p, r) => p.localeCompare(r)).join();
  check('own and standard names under their group heading, headings and names A–Z', await secOf('[data-dan="o:GEARBOX LIFTER"]') === 'n:Gearbox lifter' && await secOf('[data-dan="s:WINCH"]') === 'n:Winches & Tirfors' && await a.locator('[data-dan]').count() > 40 && sorted(await a.$$eval('.das > summary > b', x => x.map(y => y.textContent))) && sorted(await a.$$eval('[data-das="n:Cranes & gantries"] [data-dan] b', x => x.map(y => y.textContent))));
  if (SH) await a.screenshot({ path:SH + '/names.png', fullPage:true });
  await a.fill('#daQ', 'capstan'); await a.waitForTimeout(200);
  check('find looks in the other wordings too (capstan → WINCH)', (await a.$$eval('[data-dan]', x => x.filter(y => y.offsetParent).map(y => y.dataset.dan).join())) === 's:WINCH');
  await box('[data-dan="s:WINCH"]'); check('words read plainly, the old extra words included', await a.inputValue('#dbWords') === 'winch, capstan'); await a.click('#dbNo');
  await a.fill('#daQ', ''); await a.waitForTimeout(200);
  await box('[data-dan="s:LOAD BEAM, CRAWL"]'); await a.fill('#dbName', 'runway beam'); await a.selectOption('#dbGroup', 'Load beams & spreaders'); if (SH) await a.locator('#daBox > div').screenshot({ path:SH + '/name-box.png' }); await ok();
  check('a name saves at once: only name and group, everything else kept (Keep it as it is, learned, own names, extra words)', JSON.stringify(CFG().std['LOAD BEAM, CRAWL']) === '{"name":"RUNWAY BEAM","group":"Load beams & spreaders"}' && CFG().keep.join() === 'ZZ WIDGET' && CFG().learned['OLD THING'] === 'WINCH' && CFG().custom[0].name === 'GEARBOX LIFTER' && CFG().extra.WINCH[0] === 'capstan', JSON.stringify(CFG()));
  await box('[data-dan="s:JIB CRANE"]'); await a.fill('#dbWords', 'jib, swing crane'); await ok();
  await box('[data-dan="s:DAVIT"]'); await a.click('#dbRm'); await a.waitForTimeout(500);
  check('Remove: DAVIT leaves the list, listed under Removed', await a.locator('[data-dan="s:DAVIT"]').count() === 0 && await a.locator('[data-dasb="DAVIT"]').count() === 1);
  await box('[data-dan="s:WINCH"]'); await a.click('#dbRm'); await a.waitForTimeout(500); await a.locator('details.dad').first().locator('summary').click(); await a.click('[data-dasb="WINCH"]'); await a.waitForTimeout(500);
  check('↺ brings WINCH back', await a.locator('[data-dan="s:WINCH"]').count() === 1);
  await box('[data-dan="s:ENGINE CRANE"]'); await a.selectOption('#dbGroup', '__new'); await a.fill('#dbNewG', 'Gearbox jacks'); await ok();
  await box('[data-dan="s:TIRFOR"]'); await a.fill('#dbName', 'TIRFOR X'); await ok(); await box('[data-dan="s:TIRFOR"]'); await a.click('#dbReset'); await a.waitForTimeout(500);
  check('Undo my changes puts a name back to the standard', !CFG().std.TIRFOR && /^TIRFOR/.test(await a.innerText('[data-dan="s:TIRFOR"]')));
  await box('#daAdd'); await a.fill('#dbName', 'winch'); await a.selectOption('#dbGroup', 'Shackles'); await a.click('#dbOk'); await a.waitForTimeout(300);
  check('a name that is already there is refused', await a.locator('#daBox').count() === 1 && CFG().custom.length === 1); await a.click('#dbNo');
  check('a name whose group changed sits under the new heading', await secOf('[data-dan="s:ENGINE CRANE"]') === 'n:Gearbox jacks' && await secOf('[data-dan="s:LOAD BEAM, CRAWL"]') === 'n:Load beams & spreaders');
  check('Names shows only names and groups, no certificates (user, 22 Dec)', !/Load test|Inspection|App decides/.test(await a.innerText('.dasg')));
  // folding is remembered; a search opens what it finds
  { const isOpen = () => a.evaluate(() => document.querySelector('[data-das="n:Shackles"]').open);
    await a.click('[data-das="n:Shackles"] > summary'); await a.waitForTimeout(150); const f1 = !(await isOpen()); await tab('groups'); await tab('names'); const f2 = !(await isOpen());
    await a.fill('#daQ', 'shackle'); await a.waitForTimeout(200); const f3 = await isOpen(); await a.fill('#daQ', ''); await a.waitForTimeout(200); const f4 = !(await isOpen());
    await a.click('[data-dafa="0"]'); const f5 = await a.evaluate(() => ![...document.querySelectorAll('.das')].some(d => d.open)); await a.click('[data-dafa="1"]'); const f6 = await isOpen();
    check('a heading folds and stays folded; find opens it; Fold all / Open all', f1 && f2 && f3 && f4 && f5 && f6, [f1, f2, f3, f4, f5, f6].join()); }
  // groups + certificate in one row
  await tab('groups'); if (SH) await a.screenshot({ path:SH + '/groups.png', fullPage:true });
  check('a group and its certificate in one row; the own name\'s group and the new group too, forklifts & stackers included', await a.locator('[data-dag="Gearbox lifter"]').count() === 1 && await a.locator('[data-dag="Gearbox jacks"]').count() === 1 && await a.locator('[data-dag="Forklifts & stackers"]').count() === 1 && await a.locator('[data-dag]').count() > 25);
  const cert = async (g, k, nm) => { await box('[data-dag="' + g + '"]'); await a.selectOption('#dbCert', k); if (nm) await a.fill('#dbName', nm); if (SH && nm) await a.locator('#daBox > div').screenshot({ path:SH + '/group-box.png' }); await ok(); };
  await cert('Shackles', 'lt', 'Shackles & pins'); await cert('Load beams & spreaders', 'lt'); await cert('Cranes & gantries', 'insp'); await cert('Forklifts & stackers', 'insp'); await cert('Gearbox lifter', 'lt');
  check('groups under Load test / Inspection, and a changed certificate moves the group', await secOf('[data-dag="Shackles"]') === 'c:lt' && await secOf('[data-dag="Cranes & gantries"]') === 'c:insp' && await secOf('[data-dag="Goods cages"]') === 'c:' && (await a.$$eval('.das', x => x.map(y => y.dataset.das).join())) === 'c:lt,c:insp,c:');
  check('the row shows the new heading', /Shackles & pins/.test(await a.innerText('[data-dag="Shackles"]')));
  await box('[data-dag="Bin tippers"]'); await a.click('#dbRm'); await a.waitForTimeout(500);
  await box('[data-dag="Eye nuts"]'); await a.click('#dbRm'); await a.waitForTimeout(500); await a.locator('details.dad summary', { hasText:'Removed' }).click(); await a.click('[data-dagb="Eye nuts"]'); await a.waitForTimeout(500);
  await box('#daAdd'); await a.fill('#dbName', 'Temp group'); await ok(); const temp = CFG().groups.includes('Temp group'); await box('[data-dag="Temp group"]'); await a.click('#dbRm'); await a.waitForTimeout(500);
  check('groups: Bin tippers removed, Eye nuts back, an own group added and removed', temp && JSON.stringify(CFG().groupOff) === '["Bin tippers"]' && JSON.stringify(CFG().groups) === '["Gearbox jacks"]', JSON.stringify([CFG().groupOff, CFG().groups]));
  await tab('names'); await box('[data-dan="o:GEARBOX LIFTER"]'); await a.fill('#dbName', 'GEARBOX HOIST'); await ok();
  check('own name renamed: its words stay and its group keeps its certificate', CFG().custom[0].name === 'GEARBOX HOIST' && CFG().custom[0].also.join('|') === 'gearbox lifter|gb lifter' && CFG().certKind['Gearbox hoist'] === 'lt' && CFG().certKind['Gearbox lifter'] == null, JSON.stringify([CFG().custom, CFG().certKind]));
  // remembered wordings
  await a.locator('details.dad summary', { hasText:'Remembered' }).click(); await a.click('[data-dalf="OLD THING"]'); await a.waitForTimeout(500);
  check('Remembered wordings: ✕ forgets one, the kept one stays', !CFG().learned['OLD THING'] && CFG().keep.join() === 'ZZ WIDGET');
  await a.locator('details.dad summary', { hasText:'Remembered' }).click(); await a.click('[data-dakf="ZZ WIDGET"]'); await a.waitForTimeout(500); check('… and a kept wording can go back to To check', !CFG().keep.length);
  // a name whose group was removed: saving it must not put it in some other group
  { check('its group removed (Bin tippers): the name shows under "No group"', await secOf('[data-dan="s:BIN TIPPER"]') === 'n:'); await box('[data-dan="s:BIN TIPPER"]'); const v = await a.inputValue('#dbGroup'); await ok(); check('… and saving it unchanged gives it no other group', v === '' && !(CFG().std['BIN TIPPER'] || {}).group, v); }
  const cfg = CFG();
  check('saved: only what changed', cfg.std['JIB CRANE'].words.join('|') === 'jib|swing crane' && cfg.std.DAVIT.removed === true && !cfg.std.SHACKLE && cfg.std['ENGINE CRANE'].group === 'Gearbox jacks' && !cfg.std.WINCH && cfg.certKind.Shackles === 'lt' && cfg.certKind['Cranes & gantries'] === 'insp' && cfg.groupNames.Shackles === 'Shackles & pins', JSON.stringify(cfg.std));
  const t = await a.evaluate(c => { const L = BC.stdList(c), d = x => BC.tidyDesc(x, '', L).desc; return [d('crawl beam'), d('swing crane 2t'), d('davit arm'), BC.stdGroupOf('RUNWAY BEAM', c), d('electric chain hoist')]; }, cfg);
  check('tidy uses them', t.join('|') === 'RUNWAY BEAM|JIB CRANE|davit arm|Load beams & spreaders|ELECTRIC CHAIN HOIST', t.join(' | '));
  // 27 Dec: ✎ beside a heading under 📁 Groups changes the group's name (only that)
  { await a.click('[data-datab="names"]'); await a.waitForTimeout(300); const tabs = await a.locator('.databs').innerText(), f0 = await a.locator('details.das[data-das="n:Man cages"]').evaluate(d => d.open), before = JSON.parse(JSON.stringify(CFG()));
    await box('[data-dagn="Man cages"]'); const only = await a.locator('#dbCert, #dbRm').count() === 0; await a.fill('#dbName', 'Man cages & baskets'); if (SH) await a.screenshot({ path:SH + '/g-box.png' }); await ok(); const now = JSON.parse(JSON.stringify(CFG())), h = await a.locator('details.das[data-das="n:Man cages"] > summary').innerText(), f1 = await a.locator('details.das[data-das="n:Man cages"]').evaluate(d => d.open); if (SH) await a.screenshot({ path:SH + '/g-list.png' });
    const nm = now.groupNames['Man cages']; delete now.groupNames['Man cages']; ['at', 'by'].forEach(k => { delete now[k]; delete before[k]; });
    check('Groups tab: ✎ changes only the group\'s name; the heading shows it and stays open', /📁 Groups/.test(tabs) && /📄 Certificates/.test(tabs) && !/Names/.test(tabs) && only && f0 && f1 && nm === 'Man cages & baskets' && /Man cages & baskets/.test(h) && JSON.stringify(now) === JSON.stringify(before), [tabs, h, nm].join(' | '));
    await box('[data-dagn="Man cages"]'); await a.fill('#dbName', 'Chain blocks'); await ok(); check('… a name another group already has is refused', CFG().groupNames['Man cages'] === 'Man cages & baskets'); await a.click('#dbNo'); await box('[data-dagn="Man cages"]'); await a.fill('#dbName', 'Man cages'); await ok(); check('… and typing the old name puts it back', !(CFG().groupNames || {})['Man cages']); }
  { const p2 = await ctx.newPage(); await p2.setViewportSize({ width:390, height:844 }); await p2.goto(B + 'admin/'); await p2.waitForTimeout(3500); await p2.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await p2.waitForTimeout(600); await p2.click('.croom'); await p2.waitForTimeout(500); await p2.click('nav.sub [data-tab="dsetup"]'); await p2.waitForTimeout(1500);
    let wide = false; for (const k of ['names', 'groups', 'makes']){ await p2.click('[data-datab="' + k + '"]'); await p2.waitForTimeout(250); wide = wide || await p2.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll('#daCard .dar, #daCard .dam, .dabar > *')].some(x => x.getBoundingClientRect().right > innerWidth)); if (SH) await p2.locator('#daCard').screenshot({ path:SH + '/ph-' + k + '.png' }); }
    check('fits a phone (390 px): nothing past the edge', !wide); await p2.close(); }
  // ---- certificates follow Certificates per group ----
  await a.click('[data-tab="jobs"]').catch(() => {}); await a.waitForTimeout(1200);
  c = await certs(); k = byItem(c);
  check('after: shackle and spreader on load test certificates, crane and forklift on inspection certificates', k['OC 1'] === 'INSP' && k['SB 1'] === 'LT' && k['SH 1'] === 'LT' && k['FL 1'] === 'INSP', JSON.stringify(k));
  if (SH) { try { execFileSync('pdftoppm', ['-r', '60', '-png', '-f', '3', '-l', '3', c.out, SH + '/std-cert']); } catch(e){} }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
