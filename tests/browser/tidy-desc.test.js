// 17 Dec: standard descriptions – imports come in tidied, 🧹 Tidy descriptions on a client's inventory, ⚙ Settings → Descriptions.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-10';
  const R = (id, serial, desc, make, swl, len) => ({ id, serial, desc, make:make || '', swl:swl || '', len:len || '', loc:'', status:'SAFE' });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:{ kind:'equipment', id:D + '_C1N', date:D, job:'C1N', customer:'MESSY FOODS', location:'Paarl', tech:'Tiaan van Tonder', rows:[
      R('a', 'CB1', 'crawl beam', '', '1000'), R('b', 'CB2', 'LOAD BEAM COMPLETE WITH CRAWL', '', '2000'), R('c', 'CB3', 'CRAWL BEAM - KITO - LOAD TEST DEFLECTION'),
      R('d', 'S1', 'Shackle bow 3.25T'), R('e', 'W1', 'web sling 2m', '', '1000'), R('f', 'X1', 'ODD GADGET', '', '500'), R('g', 'C2', 'CHAIN BLOCK', 'YALE', '1000') ],
      signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } },
    'office/eq-paper-P9': { kind:'paper', id:'paper-P9', paper:true, paperType:'INSPECTION', job:'P9', customer:'MESSY FOODS', location:'Paarl', date:D, tech:'Tiaan van Tonder', savedAt:5,
      gnames:{ 'Load beams & spreaders':'BEAMS' }, rows:[R('p1', 'CB1', 'load beam complete with crawl', '', '1000'), Object.assign(R('p2', 'S1', 'bow shackle crosby 2t'), { grp:'Load beams & spreaders' }), R('p3', 'Z1', 'ZZ thing')] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.addInitScript(() => { try { localStorage.setItem('bco-desc-adv', '1'); } catch(e){} }); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(3000);
  // 1. import: a new job from the client's file comes in tidied
  const buf = await p.evaluate(async () => { for (let i = 0; i < 80 && !window.XLSX; i++) await new Promise(r => setTimeout(r, 100)); const X = window.XLSX, wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['MESSY FOODS'], [], ['SERIAL NO', 'DESCRIPTION', 'MANUFACTURER', 'SAFE WORKING LOAD'], ['N1', 'load beam complete with crawl', '', '2T'], ['N2', 'CRAWL BEAM - KITO - LOAD TEST DEFLECTION', '', ''], ['N3', '2 leg chain sling 3m 2t', '', ''], ['N4', 'odd thing', '', '1T']]), 'S');
    return Array.from(new Uint8Array(X.write(wb, { type:'array', bookType:'xlsx' }))); });
  await p.click('#newJob'); await p.waitForTimeout(600); await p.click('#edToFile'); await p.waitForTimeout(800);
  await p.setInputFiles('#ifile', { name:'MESSY.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf) }); await p.waitForTimeout(1500);
  const rows = await p.$$eval('table tbody tr', a => a.map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())));
  const row = sn => rows.find(r => r[2] === sn) || [];
  check('import: "load beam complete with crawl" → LOAD BEAM, CRAWL (was … shown)', /^LOAD BEAM, CRAWL was: load beam complete with crawl/.test(row('N1')[3] || ''), (row('N1') || []).join(' | '));
  check('import: the make KITO goes to Manufacturer', /^LOAD BEAM, CRAWL/.test(row('N2')[3] || '') && row('N2')[4] === 'KITO', (row('N2') || []).join(' | '));
  check('import: 2 leg chain sling 3m 2t → CHAIN SLING 2 LEG, SWL 2000', /^CHAIN SLING 2 LEG/.test(row('N3')[3] || '') && /2000/.test(row('N3')[5] || ''), (row('N3') || []).join(' | '));
  check('import: an unknown description stays as it is', /^odd thing$/.test(row('N4')[3] || ''), (row('N4') || []).join(' | '));
  if (SH) await p.locator('table').first().screenshot({ path:SH + '/td-import.png' });
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
  // 2. 🧹 Tidy descriptions on the client's inventory
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  { const pill = await p.locator('[data-regc="MESSY FOODS"] .pill').first().innerText().catch(() => '');
    check('client list: Messy Foods marked 🧹 N to tidy', /🧹 5 to tidy/.test(pill), pill); if (SH) await p.locator('.clist').screenshot({ path:SH + '/td-pill.png' }); }
  await p.click('[data-regc="MESSY FOODS"]'); await p.waitForTimeout(800);
  await p.click('#regTidy'); await p.waitForTimeout(1200);
  const card = await p.innerText('#tidyCard');
  check('tidy: 5 items to change (CHAIN BLOCK / YALE already standard)', /5 items can get the standard name/.test(card), card.split('\n').slice(0, 2).join(' | '));
  check('tidy: before → after shown, make KITO, length 2 for the web sling', /LOAD BEAM COMPLETE WITH CRAWL → LOAD BEAM, CRAWL/.test(card) && /– → KITO/.test(card) && /– → 2\b/.test(card), '');
  check('tidy: ODD GADGET listed as not recognised', /descriptions? not recognised/.test(card) && /ODD GADGET · 1/.test(await p.$eval('#tidyCard', x => x.textContent)), (card.match(/.*not recognised.*/) || [''])[0]);
  if (SH) await p.locator('#tidyCard').screenshot({ path:SH + '/td-tidy.png' });
  await p.click('[data-tdk]:nth-of-type(1)'); // untick the first one
  const first = await p.$eval('[data-tdk]', x => x.dataset.tdk);
  await p.evaluate(() => { const x = document.querySelector('[data-tdk]'); x.checked = false; x.dispatchEvent(new Event('change')); });
  check('tidy: the button counts the ticked items', /Change 4 ticked items/.test(await p.innerText('#tdGo')), await p.innerText('#tdGo'));
  await p.click('#tdGo'); await p.waitForTimeout(2500);
  const list = await p.innerText('main');
  { if (await p.$('#regBack')){ await p.click('#regBack'); await p.waitForTimeout(600); } const pill = await p.locator('[data-regc="MESSY FOODS"] .pill').first().innerText().catch(() => '');
    check('client list after tidying 4: 🧹 1 to tidy (the unticked one)', /🧹 1 to tidy/.test(pill), pill); await p.click('[data-regc="MESSY FOODS"]'); await p.waitForTimeout(800); }
  check('tidy: saved – LOAD BEAM, CRAWL shows, the unticked one stays as it was', (list.match(/LOAD BEAM, CRAWL/g) || []).length >= 2 && /SHACKLE BOW/.test(list) && /WEB SLING/.test(list), '');
  const doc = await p.evaluate(async () => (await window.Cloud.listRegEdits()).find(d => d.key === 'MESSY FOODS'));
  check('tidy: one correction document with 4 items', doc && Object.keys(doc.items || {}).length === 4 && !doc.items[await Promise.resolve(null)], doc && Object.keys(doc.items).length);
  // 3. ⚙ Settings → Descriptions: an own name
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-tab]')].find(x => /settings|⚙/i.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(800); await p.click('[data-tab="descs"]'); await p.waitForTimeout(1500);
  await p.fill('#dcFind', 'spreader frame thing'); await p.waitForTimeout(400);
  check('descriptions: "spreader frame thing" → SPREADER BEAM before adding an own name', /→\s*SPREADER BEAM/.test(await p.innerText('#dcRes')));
  await p.click('#daAdd'); await p.waitForTimeout(300); await p.fill('#dbName', 'spreader frame'); await p.fill('#dbWords', 'frame thing, lifting cradle'); await p.selectOption('#dbGroup', 'Load beams & spreaders'); await p.click('#dbOk'); await p.waitForTimeout(1200);
  const cfg = await p.evaluate(() => window.Cloud.getSetting('descNames'));
  check('descriptions: saved as SPREADER FRAME with its words', cfg && cfg.custom && cfg.custom[0].name === 'SPREADER FRAME' && cfg.custom[0].also.join('|') === 'frame thing|lifting cradle', JSON.stringify(cfg && cfg.custom));
  await p.fill('#dcFind', 'SPREADER FRAME THING'); await p.waitForTimeout(400);
  check('descriptions: own names come first → SPREADER FRAME', /→\s*SPREADER FRAME\b/.test(await p.innerText('#dcRes')));
  check('descriptions: the standard list shows its words', await (async () => { await p.click('[data-dan="s:LOAD BEAM, CRAWL"]'); const v = await p.inputValue('#dbName') + '|' + await p.inputValue('#dbWords'); await p.click('#dbNo'); return v; })() === 'LOAD BEAM, CRAWL|crawl, craw beam', '');
  if (SH) await p.screenshot({ path:SH + '/td-settings.png' });
  // 18 Dec: Manufacturers – own make added and saved; a make in the description goes to Manufacturer when it is empty or Unknown, with the length (2 METERS) and thread size
  await p.click('[data-datab="makes"]'); await p.waitForTimeout(300); await p.click('#daAdd'); await p.fill('#dbName', 'gaint lifting'); await p.click('#dbOk'); await p.waitForTimeout(600);
  if (SH){ await p.setViewportSize({ width:420, height:900 }); await p.evaluate(() => document.querySelector('#daCard').scrollIntoView()); await p.screenshot({ path:SH + '/td-makes.png' }); await p.setViewportSize({ width:1200, height:900 }); }
  check('manufacturers: the box lists makes and the new own one', /Manufacturers/.test(await p.innerText('main')) && !!(await p.$('[data-damx="GAINT LIFTING"]')), '');
  await p.click('[data-damx="TOYOTA"]'); await p.waitForTimeout(1200);
  { const c = await p.evaluate(() => window.Cloud.getSetting('descNames')); check('manufacturers: own make and removed make saved', (c.makes || []).includes('GAINT LIFTING') && (c.makesOff || []).includes('TOYOTA'), JSON.stringify([c.makes, c.makesOff])); }
  { const t = await p.evaluate(() => { const L = BC.stdList({}, ['TOCO']); const r = (d, mk, x) => JSON.stringify(BC.tidyRow(Object.assign({ desc:d, make:mk, swl:'1000' }, x || {}), L));
      return [r('WEB SLING - VITALIFT - 2 METERS', 'Unknown'), r('WEB SLING - 1m (TOCO)', ''), r('EYE BOLT M16 - GAINT', '-'), r('WEB SLING - 3m', 'Unknown'), r('CHAIN BLOCK - KITO', 'YALE')]; });
    check('manufacturers: VITALIFT + len 2; TOCO from the inventories; GAINT → GIANT + size M16; 3m is a length not 3M; a make already filled stays',
      t[0] === '{"desc":"WEB SLING","make":"VITALIFT","len":"2"}' && t[1] === '{"desc":"WEB SLING","make":"TOCO","len":"1"}' && t[2] === '{"desc":"EYE BOLT","make":"GIANT","size":"M16"}' && t[3] === '{"desc":"WEB SLING","make":"Unknown","len":"3"}' && t[4] === '{"desc":"CHAIN BLOCK","make":"YALE"}', t.join(' ')); }
  // 4. learning from a fix: ✎ an item's description by hand → the next import knows it
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(4000); if (await p.$('#regBack')){ await p.click('#regBack'); await p.waitForTimeout(500); } await p.click('[data-regc="MESSY FOODS"]'); await p.waitForTimeout(800);
  const k = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-regedit]')].find(x => /X1/.test(x.getAttribute('aria-label') || '')); return b && b.dataset.regedit; });
  await p.click('[data-regedit="' + k + '"]'); await p.waitForTimeout(500); await p.fill('#reDesc', 'GADGET HOLDER'); await p.click('#reSave'); await p.waitForTimeout(2500);
  const cfg2 = await p.evaluate(() => window.Cloud.getSetting('descNames'));
  check('learning: the fix is remembered (ODD GADGET → GADGET HOLDER), own names kept', cfg2 && cfg2.learned && cfg2.learned['ODD GADGET'] === 'GADGET HOLDER' && cfg2.custom && cfg2.custom[0].name === 'SPREADER FRAME', JSON.stringify(cfg2 && cfg2.learned));
  await p.click('#newJob').catch(() => {}); await p.click('[data-tab="jobs"]').catch(() => {}); await p.waitForTimeout(1200); await p.click('#newJob'); await p.waitForTimeout(600); await p.click('#edToFile'); await p.waitForTimeout(800);
  const buf2 = await p.evaluate(() => { const X = window.XLSX, wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['SERIAL NO', 'DESCRIPTION'], ['G9', 'Odd gadget']]), 'S'); return Array.from(new Uint8Array(X.write(wb, { type:'array', bookType:'xlsx' }))); });
  await p.setInputFiles('#ifile', { name:'G.xlsx', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer:Buffer.from(buf2) }); await p.waitForTimeout(1500);
  const r9 = await p.$$eval('table tbody tr', a => a.map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())).find(r => r[2] === 'G9') || []);
  check('learning: the next import turns "Odd gadget" into GADGET HOLDER', /^GADGET HOLDER/.test(r9[3] || ''), r9.join(' | '));
  if (SH){ await p.evaluate(() => { const b = [...document.querySelectorAll('[data-tab]')].find(x => /settings|⚙/i.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(600); await p.click('[data-tab="descs"]'); await p.waitForTimeout(1200);
    await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => /Learned/.test(x.textContent)); if (h) h.scrollIntoView(); }); await p.screenshot({ path:SH + '/td-learned.png' }); }
  // 5. a paper job: 🧹 Tidy descriptions & groups
  await p.goto(B + 'equipment/?paper=paper-P9'); await p.waitForTimeout(3500);
  const g0 = await p.$$eval('.ghead, [data-fold^="g"], h3', a => a.map(x => x.textContent.trim()).join(' | ')).catch(() => '');
  await p.click('#tidyList'); await p.waitForTimeout(500);
  const mt = await p.innerText('.modal');
  check('paper job: tidy shows before → after and the moved / renamed groups', /load beam complete with crawl\s*→\s*LOAD BEAM, CRAWL/.test(mt) && /SHACKLE BOW · make CROSBY · SWL 2000/.test(mt) && /1 moved item and 1 renamed group/.test(mt), mt.replace(/\s+/g, ' ').slice(0, 300));
  if (SH) await p.locator('.modal').screenshot({ path:SH + '/td-paper.png' });
  { const n0 = await p.$$eval('.modal [data-tg]', a => a.length); await p.click('#tgNone'); const t0 = await p.innerText('#tgGo'); await p.click('.modal [data-tg="0"]'); const t1 = await p.innerText('#tgGo'); await p.click('#tgAll'); const t2 = await p.innerText('#tgGo');
    check('paper job: tick / untick items – Untick all, tick one, Tick all change the button', n0 >= 2 && /Put the groups back/.test(t0) && t1 === 'Tidy 1 item' && t2 === 'Tidy ' + n0 + ' items', [n0, t0, t1, t2].join(' | ')); }
  await p.click('#tgGo'); await p.waitForTimeout(1000);
  const l9 = await p.evaluate(() => { for (const k of Object.keys(localStorage)){ try { const v = JSON.parse(localStorage.getItem(k)); const f = v && typeof v === 'object' && (v.job === 'P9' ? v : Object.values(v).find(x => x && x.job === 'P9' && x.rows)); if (f) return f; } catch(e){} } return null; });
  const rr = l9 && l9.rows.reduce((o, r) => (o[r.id] = r, o), {});
  check('paper job: saved – LOAD BEAM, CRAWL, SHACKLE BOW (CROSBY, 2000), back in its group, renamed group gone, unknown left alone', rr && rr.p1.desc === 'LOAD BEAM, CRAWL' && rr.p2.desc === 'SHACKLE BOW' && rr.p2.make === 'CROSBY' && rr.p2.swl === '2000' && !rr.p2.grp && !l9.gnames && rr.p3.desc === 'ZZ thing', JSON.stringify(rr && Object.values(rr).map(r => [r.desc, r.make, r.swl, r.grp])));
  await p.evaluate(() => { document.querySelectorAll('button').forEach(b => { if (/^\s*(✓ Completed|Completed)/i.test(b.textContent) && b.getAttribute('aria-expanded') === 'false') b.click(); }); const o = [...document.querySelectorAll('button')].find(b => /Open all/.test(b.textContent)); if (o) o.click(); }); await p.waitForTimeout(600);
  const g1 = await p.$eval('main', x => x.textContent);
  check('paper job: LOAD BEAM, CRAWL is in its own group "Crawl beams"', /Crawl beams/i.test(g1), g1.replace(/\s+/g, ' ').slice(0, 600));
  // 18 Dec: Tidy keeps what matters – an eye bolt's M size, the lanyard on a harness, a make like ILULA, a sling's legs, D shackles alike
  { const t = await p.evaluate(() => { const L = BC.stdList({}), r = d => BC.tidyRow({ desc:d, make:'', swl:'', len:'', size:'' }, L) || {};
      return [r('EYE BOLT - M16'), r('SAFETY HARNESS C/W DBL LANYARD'), r('CRAWL - ILULA'), r('2-LEGGED CHAIN SLING'), r('"D" SHACKLE'), r('D-SHACKLE'), BC.stdGroupOf('FULL BODY HARNESS C/W DOUBLE LANYARD', {})]; });
    check('tidy keeps: M16 → size, DOUBLE LANYARD, make ILULA, 2 LEG, "D" SHACKLE = D-SHACKLE, harness group', t[0].desc === 'EYE BOLT' && t[0].size === 'M16' && t[1].desc === 'FULL BODY HARNESS C/W DOUBLE LANYARD' && t[2].make === 'ILULA' && t[3].desc === 'CHAIN SLING 2 LEG' && t[4].desc === 'SHACKLE DEE' && t[5].desc === 'SHACKLE DEE' && /Harness/.test(t[6]), JSON.stringify(t)); }
  // 18 Dec: 39 new standard names from the run through all client inventories (shelving, staircases, ladders, trestles, jacks, lifting tables …)
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc; return [n('SHELF'), n('STAIR CASE'), n('MOBILE STAIR CASE - STEP 3 LOOSE'), n('TRESSEL'), n('TRESSLE MOBI JACK'), n('AXEL STAND'), n('LIFITNG TABLE'), n('SNATCH BLOCK - STARKRAFT'), n('CAT LADDR'), n('KBK GANTRY WITH CHAIN HOIST - 9MM'), n('SINGLE GIRDER UNDERSLUNG CRANE'), n('SINGLE FORK EXTENSION'), n('PALLET JACK'), BC.stdGroupOf('TRESTLE', {}), BC.groupList({}).includes('Shelving & racking')]; });
    check('new names: SHELVING, STAIRCASE, MOBILE STAIRCASE, TRESTLE, MOBI JACK, AXLE STAND, LIFTING TABLE, SNATCH BLOCK, CAT LADDER; KBK gantry stays GANTRY CRANE, CHAIN HOIST; fork extension not a ladder; pallet jack stays PALLET TRUCK',
      t.join('|') === 'SHELVING|STAIRCASE|MOBILE STAIRCASE|TRESTLE|MOBI JACK|AXLE STAND|LIFTING TABLE|SNATCH BLOCK|CAT LADDER|GANTRY CRANE, CHAIN HOIST|OVERHEAD CRANE|FORKLIFT EXTENSIONS|PALLET TRUCK|Jacks & stands|true', t.join('|')); }   // 21 Dec: fork extensions = FORKLIFT EXTENSIONS (office's decision)
  // 18 Dec: a beam with a crawl and a chain hoist is one item: LOAD BEAM, CRAWL, CHAIN HOIST (a gantry stays a gantry)
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc; return [n('BEAM; CRAWL AND CHAIN HOIST'), n('LOAD BEAM C/W CRAWL & CHAIN HOIST'), n('CRAWL BEAM C/W CHAIN HOIST - 9MM'), n('LOAD BEAM C/W CRAWL'), n('GANTRY, CRAWL BEAM, CRAWL AND CHAIN HOIST - 4MM'), BC.stdGroupOf('LOAD BEAM, CRAWL, CHAIN HOIST', {})]; });
    check('LOAD BEAM, CRAWL, CHAIN HOIST for beam + crawl + chain hoist; crawl alone is LOAD BEAM, CRAWL; gantry unchanged', t.join('|') === 'LOAD BEAM, CRAWL, CHAIN HOIST|LOAD BEAM, CRAWL, CHAIN HOIST|LOAD BEAM, CRAWL, CHAIN HOIST|LOAD BEAM, CRAWL|GANTRY LOAD BEAM, CRAWL, CHAIN HOIST|Crawl beams', t.join('|')); }   // 21 Dec: the office's gantry name
  // 20 Dec: the main item comes before C/W; curly quotes; a more exact name wins
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc; return [n('SINGLE LEG CHAIN SLING C/W SAFETY BOW SHACKLE'), n('HYDRAULIC BIN TIPPER C/W SPREADER'), n('“D” SHACKLE'), n('A-FRAME C/W 2x CRAWLS (MOBILE)'), n('WALL MOUNTED JIB WITH CRAWL AND CHAIN BLOCK'), n('SAFETY HARNESS C/W DOUBLE LANYARD'), n('OVERHEAD CRANE C/W CHAIN HOIST')]; });
    check('main item before C/W: CHAIN SLING 1 LEG, BIN TIPPER, SHACKLE DEE (curly quotes), MOBILE A-FRAME, CRAWL, JIB CRANE, CHAIN BLOCK, harness with double lanyard, OVERHEAD CRANE, CHAIN HOIST',
      t.join('|') === 'CHAIN SLING 1 LEG|BIN TIPPER|SHACKLE DEE|MOBILE A-FRAME, CRAWL|JIB CRANE, CHAIN BLOCK|FULL BODY HARNESS C/W DOUBLE LANYARD|OVERHEAD CRANE, CHAIN HOIST', t.join(' | ')); }
  { const t = await p.evaluate(() => { const L = BC.stdList({ learned:{ 'TROLLEY JACK':'BEAM CRAWL' } }), n = d => BC.tidyDesc(d, '', L).desc; return [n('VEICHLE SUPPORT STAND'), n('Trolley  jack'), n('GANTRY C/W WINCH'), n('BEAM C/W ROPE HOIST (DEMAG)'), n('SHACKLE BOW')]; });
    check("the office's decisions (21 Dec sheet) win over learned fixes and standard names; other wordings unchanged",
      t.join('|') === 'VEHICLE SUPPORT STAND|HYDRAULIC TROLLEY JACK|GANTRY LOAD BEAM, CRAWL, WINCH|LOAD BEAM, ROPE HOIST|SHACKLE BOW', t.join(' | ')); }
  // 20 Dec clean-up: one job card matcher and one rule for an item's boxes
  { const t = await p.evaluate(() => [BC.cardCore('C 125110n'), BC.cardCore('125110N'), BC.cardCore(' c125110N '), JSON.stringify(BC.itemKind('WEB SLING')), JSON.stringify(BC.itemKind('INERTIA REEL')), JSON.stringify(BC.itemKind('EYE BOLT M16')), JSON.stringify(BC.itemKind('FULL BODY HARNESS')), BC.itemKind('LIFTING CHAIN', 'Chain slings').sling, BC.itemKind('CHAIN BLOCK').sling]);
    check('BC.cardCore: C 125110n = 125110N = c125110N; BC.itemKind: sling / fall arrestor / eye bolt / harness / sling by group / chain block none',
      t[0] === '125110N' && t[1] === '125110N' && t[2] === '125110N' && /"sling":true/.test(t[3]) && /"fall":true/.test(t[4]) && /"eye":true/.test(t[5]) && /"fp":true/.test(t[6]) && /"eye":false/.test(t[6]) && t[7] === true && t[8] === false, t.join(' | ')); }
  // 18 Dec: a crane keeps the hoist on it – OVERHEAD CRANE, CHAIN HOIST, JIB CRANE, CHAIN HOIST (commas, no C/W), both hoists when two are named
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc; return [n('UNDERSLUNG CRANE C/W CHAIN HOIST'), n('FLOOR MOUNTED JIB CRANE C/W CHAIN HOIST'), n('FLOOR MOUNTED JIB'), n('DOUBLE GIRDER OVERHEAD CRANE C/W ROPE HOIST AND CHAIN BLOCK'), n('GANTRY WITH CHAIN BLOCK'), n('OVERHEAD CRANE C/W CHAIN HOIST'), n('CHAIN HOIST'), BC.stdGroupOf('JIB CRANE, CHAIN HOIST', {})]; });
    check('crane keeps its hoist: OVERHEAD / JIB / GANTRY CRANE, <hoist>; tidy twice stays the same; a chain hoist alone stays CHAIN HOIST',
      t.join('|') === 'OVERHEAD CRANE, CHAIN HOIST|JIB CRANE, CHAIN HOIST|JIB CRANE|OVERHEAD CRANE, ROPE HOIST, CHAIN BLOCK|GANTRY CRANE, CHAIN BLOCK|OVERHEAD CRANE, CHAIN HOIST|CHAIN HOIST|Cranes & gantries', t.join('|')); }
  // 18 Dec: CRAWL BEAM is now LOAD BEAM, CRAWL; A-frames the same way (A-FRAME, CRAWL / A-FRAME, CRAWL, CHAIN HOIST / MOBILE A-FRAME …); old changes under CRAWL BEAM carry over
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc;
      const L2 = BC.stdList({ std:{ 'CRAWL BEAM':{ words:['runway'] } } });
      return [n('CRAWL BEAM'), n('A-FRAME WITH CRAWL / 1MM'), n('A-FRAME, CRAWL & CHAIN BLOCK - 1MM'), n('MOBILE A-FRAME C/W CRAWL'), n('MOBILE A-FRAME C/W CRAWL AND CHAIN HOIST'), n('MOBILE A-FRAME - 2MM'), n('A-FRAME'),
        BC.tidyDesc('RUNWAY 2T', '', L2).desc, BC.stdGroupOf('A-FRAME, CRAWL', {}), BC.stdGroupOf('CRAWL BEAM', {})]; });
    check('LOAD BEAM, CRAWL; A-FRAME, CRAWL; A-FRAME, CRAWL, CHAIN HOIST; MOBILE A-FRAME (, CRAWL (, CHAIN HOIST)); a change saved under CRAWL BEAM still works',
      t.join('|') === 'LOAD BEAM, CRAWL|A-FRAME, CRAWL|A-FRAME, CRAWL, CHAIN BLOCK|MOBILE A-FRAME, CRAWL|MOBILE A-FRAME, CRAWL, CHAIN HOIST|MOBILE A-FRAME|A-FRAME|LOAD BEAM, CRAWL|Cranes & gantries|Crawl beams', t.join('|')); }
  // a chain hoist and a chain block are different items: each keeps its own name
  { const t = await p.evaluate(() => { const L = BC.stdList({}), n = d => BC.tidyDesc(d, '', L).desc; return [n('LOAD BEAM C/W CRAWL & CHAIN BLOCK'), n('A-FRAME, CRAWL & CHAIN BLOCK - 1MM'), n('MOBILE A-FRAME C/W CRAWL AND CHAIN BLOCK'), n('CHAIN HOIST - PROSTAR'), n('CHAIN BLOCK'), BC.stdGroupOf('CHAIN HOIST', {})]; });
    check('… CHAIN BLOCK versions; CHAIN HOIST stays CHAIN HOIST (Hoists), CHAIN BLOCK stays CHAIN BLOCK', t.join('|') === 'LOAD BEAM, CRAWL, CHAIN BLOCK|A-FRAME, CRAWL, CHAIN BLOCK|MOBILE A-FRAME, CRAWL, CHAIN BLOCK|CHAIN HOIST|CHAIN BLOCK|Hoists', t.join('|')); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
