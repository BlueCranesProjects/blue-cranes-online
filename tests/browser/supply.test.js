// Supply equipment: the office supplies new equipment to a client – own job number, certificates (same rules as every job),
// the items join the client's inventory without changing anything already on it.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/supply.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'supply-')), SHOTS = process.env.SHOTS || OUT;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'', sig:SIG }, { id:'t2', name:'Office Admin', email:'a@bc.co.za', lmi:'LMI-0420', sig:SIG }], emails:['tiaan@bc.co.za', 'a@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    // Tiaan's inspection at Spier: the client's own numbers SW-001 … SW-003, signed off
    'users/u-tiaanbccoza/items/eq-2026-06-01_7001': { kind:'equipment', id:'2026-06-01_7001', customer:'Spier Wines (Pty) Ltd', location:'Stellenbosch', date:'2026-06-01', job:'7001', tech:'Tiaan van Tonder', savedAt:1, signoff:{ at:'2026-06-01T14:00:00Z' }, rows:[
      { id:'a1', serial:'SW-001', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'SAFE', t:1 },
      { id:'a2', serial:'SW-002', desc:'Web sling', swl:'2000', len:'2', loc:'Workshop', status:'UNSAFE', reason:'Cut in the webbing', t:1 },
      { id:'a3', serial:'SW-003', desc:'Shackle', swl:'3250', loc:'Workshop', status:'SAFE', t:1 } ] },
    // scheduled: an inspection (its number may not be used) and a delivery (its number may be used for its supply)
    // a second client, so the search has something to leave out
    'users/u-tiaanbccoza/items/eq-2026-05-10_6990': { kind:'equipment', id:'2026-05-10_6990', customer:'Tulbagh Winery', location:'Tulbagh', date:'2026-05-10', job:'6990', tech:'Tiaan van Tonder', savedAt:1, signoff:{ at:'2026-05-10T14:00:00Z' }, rows:[
      { id:'b1', serial:'TW-01', desc:'Shackle', swl:'2000', loc:'Cellar', status:'SAFE', t:1 } ] },
    'jobs/J-7002': { card:'7002', customer:'SPIER WINES', tech:'tiaan@bc.co.za', date:day(2), status:'planned', task:'Inspection' },
    'jobs/J-7003': { card:'7003', customer:'SPIER WINES', tech:'tiaan@bc.co.za', date:day(0), status:'planned', task:'Delivery / supply' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:1000 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  const before = JSON.stringify(DB['users/u-tiaanbccoza/items/eq-2026-06-01_7001']);
  // ---- Admin → Supply equipment ----
  await p.goto(B + 'admin/'); await p.waitForTimeout(1800);
  const tabs = await p.locator('nav.seg [data-tab]').allInnerTexts();
  check('Admin has a "Supply equipment" tab next to Paper jobs', tabs.join('|').includes('Paper jobs|Supply equipment'), tabs.join(' | '));
  await p.click('[data-tab="supply"]'); await p.waitForTimeout(3000);
  await p.click('#suNewOpen'); await p.waitForTimeout(300);
  const typ = async (sel, v) => { await p.fill(sel, v); await p.locator(sel).dispatchEvent('input'); await p.locator(sel).dispatchEvent('change'); await p.waitForTimeout(250); };
  // the client: tap ▾ for all clients, or type to search
  await p.click('[data-combo="suCust"]'); await p.waitForTimeout(300);
  let opts0 = await p.locator('#suCustList .comboOpt').allInnerTexts();
  check('client ▾ opens the list of all clients (name, items, sites)', await p.isVisible('#suCustList') && opts0.length === 2 && /Spier Wines \(Pty\) Ltd\s+3 items · Stellenbosch/.test(opts0.join('|')) && /Tulbagh Winery\s+1 items · Tulbagh/.test(opts0.join('|')), opts0.join(' | '));
  await p.screenshot({ path:path.join(SHOTS, 'supply-0-clients.png') });
  await p.click('[data-combo="suCust"]'); await p.waitForTimeout(200);
  check('tapping ▾ again closes it', !(await p.isVisible('#suCustList')));
  await p.click('#suCust'); await p.keyboard.type('spi', { delay:40 }); await p.waitForTimeout(300);
  opts0 = await p.locator('#suCustList .comboOpt').allInnerTexts();
  check('typing searches the clients ("spi" → only Spier Wines)', opts0.length === 1 && /Spier Wines/.test(opts0[0]), opts0.join(' | '));
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check('choosing a client fills it in, and its only site (Stellenbosch)', (await p.inputValue('#suCust')) === 'Spier Wines (Pty) Ltd' && (await p.inputValue('#suSite')) === 'Stellenbosch', (await p.inputValue('#suCust')) + ' / ' + (await p.inputValue('#suSite')));
  await p.click('#suCust'); await p.fill('#suCust', ''); await p.keyboard.type('xyz', { delay:30 }); await p.waitForTimeout(300);
  check('no match: says it will be a new client', /No client found – "xyz" will be a new client/.test(await p.innerText('#suCustList')));
  await p.keyboard.press('Escape'); await p.click('[data-combo="suCust"]'); await p.waitForTimeout(200);
  await p.locator('#suCustList .comboOpt', { hasText:'Spier Wines' }).dispatchEvent('pointerdown'); await p.waitForTimeout(500);
  check('choosing from the ▾ list with a tap works too', (await p.inputValue('#suCust')) === 'Spier Wines (Pty) Ltd');
  await p.click('[data-combo="suSite"]'); await p.waitForTimeout(200);
  check("site ▾ lists the client's sites", (await p.locator('#suSiteList .comboOpt').allInnerTexts()).join() === 'Stellenbosch'); await p.keyboard.press('Escape');
  const hint = await p.innerText('#suCustHint');
  check('client found on Client inventories, next item no worked out from their own numbers (SW-004)', /On Client inventories – 3 items/.test(hint) && /next item no SW-004/.test(hint), hint);
  await typ('#suJobNo', '7002'); let w = await p.innerText('#suJobWarn');
  check('job number of a scheduled inspection is refused', /already used by a scheduled job/.test(w) && await p.$eval('#suGo', e => e.disabled), w);
  await typ('#suJobNo', '7001'); w = await p.innerText('#suJobWarn');
  check("job number already on the client's inventory is refused", /already used by a job on Spier Wines/.test(w), w);
  await typ('#suJobNo', '7003'); if (process.env.SHOT_DIR) await p.locator('.bcjc').first().locator('xpath=../..').screenshot({ path:process.env.SHOT_DIR + '/sup-job.png' }); w = await p.isVisible('#suJobWarn');
  check('the scheduled Delivery / supply job\'s own number may be used', !w);
  await p.locator('#suTech').selectOption('rec:t2'); await p.waitForTimeout(300);
  await p.click('[data-sutype="LOAD TEST"]'); await p.waitForTimeout(200); await p.click('[data-sufreq="3"]'); await p.waitForTimeout(200);
  const opts = await p.locator('#suTech option').allInnerTexts();
  check('"Signed by" lists the Technicians (an admin on the list can sign), with LMI numbers', opts.some(x => /Office Admin – LMI LMI-0420/.test(x)) && opts.some(x => /Tiaan van Tonder/.test(x)), opts.join(' | '));
  await p.screenshot({ path:path.join(SHOTS, 'supply-1-new.png'), fullPage:true });
  check('"Start supply" is ready', !(await p.$eval('#suGo', e => e.disabled)), await p.innerText('#suGo'));
  await p.click('#suGo'); await p.waitForURL(/equipment\/\?paper=/, { timeout:15000 }); await p.waitForTimeout(2500);
  const id = Object.keys(DB).find(k => /^office\/eq-paper-C7003N-/.test(k));
  check('the supply is saved in the office\'s shared copy, flagged as a supply, signer and LMI on it', !!id && DB[id].supply === true && DB[id].tech === 'Office Admin' && DB[id].techLmi === 'LMI-0420' && DB[id].paperType === 'LOAD TEST' && Number(DB[id].freq) === 3, id);
  // ---- the inventory page in supply mode ----
  let t = (await p.innerText('main')).replace(/\s+/g, ' ');
  check('inventory page opens in supply mode (banner, no previous test date)', /📦 Supply – new equipment for SPIER WINES/.test(t) && !(await p.$('#ptJob')), t.slice(0, 200));
  const add = async (desc, swl, extra) => { await p.click('#add'); await p.waitForTimeout(700); const d = p.locator('[data-f="desc"]').last(); await d.fill(desc); await d.dispatchEvent('input'); await d.dispatchEvent('change'); await p.waitForTimeout(500);
    const s = p.locator('[data-f="swl"]').last(); await s.fill(swl); await s.dispatchEvent('input'); await s.dispatchEvent('change'); await p.waitForTimeout(400);
    if (extra){ const e = p.locator(extra[0]).last(); await e.fill(extra[1]); await e.dispatchEvent('input'); await e.dispatchEvent('change'); await p.waitForTimeout(400); } };
  // the first item is already there (next number, Safe): fill it in, then add two more
  { const r0 = (DB[id].rows || [])[0] || {}; const tx0 = (await p.innerText('main')).replace(/\s+/g, ' ');
    check('the first item is ready: SW-004, Safe (no empty "not done" row)', /1 item · 1 done/.test(tx0) && (r0.serial === 'SW-004' || /SW-004/.test(tx0)), tx0.match(/ITEMS[^·]*·[^·]*·?/i) && tx0.match(/ITEMS[^·]*·[^·]*·?/i)[0]);
    if (!(await p.locator('[data-f="desc"]').count())){ await p.locator('[data-tog]').first().click().catch(() => {}); await p.waitForTimeout(600); }   // open the item if it is shut
    const d = p.locator('[data-f="desc"]').first(); await d.fill('Shackle'); await d.dispatchEvent('input'); await d.dispatchEvent('change'); await p.waitForTimeout(500);
    const sw = p.locator('[data-f="swl"]').first(); await sw.fill('4750'); await sw.dispatchEvent('input'); await sw.dispatchEvent('change'); await p.waitForTimeout(400); }
  await add('Web sling', '3000', ['[data-f="len"]', '3']); await add('Chain block', '2000');
  await p.waitForTimeout(2500);
  const rows = (DB[id].rows || []).filter(r => r.serial || r.desc);
  check('3 items, numbered on from the client\'s numbers: SW-004, SW-005, SW-006', rows.map(r => r.serial).join() === 'SW-004,SW-005,SW-006', rows.map(r => r.serial).join());
  check('new items start as Safe', rows.length === 3 && rows.every(r => r.status === 'SAFE'), rows.map(r => r.status).join());
  check('the sling keeps its length', (rows.find(r => /sling/i.test(r.desc)) || {}).len === '3');
  // an item no already on the client's inventory: warned
  { const ri = (DB[id].rows || []).findIndex(r => /sling/i.test(r.desc)), rid = DB[id].rows[ri].id, sel = '#s' + ri;
    const setNo = async v => { if (!(await p.$(sel))){ await p.click(`[data-tog="${rid}"]`); await p.waitForTimeout(500); } await p.fill(sel, v); await p.locator(sel).dispatchEvent('input'); await p.locator(sel).dispatchEvent('change'); await p.waitForTimeout(1000); };
    await setNo('SW-002'); const tx = (await p.innerText('main')).replace(/\s+/g, ' ');
    check('an item no already on the client\'s inventory is warned about (with what it is, and the next free number)', /Item no SW-002 is already on SPIER WINES \(PTY\) LTD's inventory \(Web sling · 2000 kg · Stellenbosch\)\. Keep it only if this new item replaces that one – otherwise use SW-007/.test(tx), (tx.match(/Item no SW-002[^.]*\.[^.]*\./) || [''])[0]);
    await setNo('SW-005');
    check('…set back: the three items are SW-004, SW-005, SW-006 again', (DB[id].rows || []).map(r => r.serial).join() === 'SW-004,SW-005,SW-006', (DB[id].rows || []).map(r => r.serial).join()); }
  // 🔢 Auto no. on a supply item (15 Dec): the next free number for the client (their numbers, this supply's, the office list) – then set back
  { const ri = (DB[id].rows || []).findIndex(r => /sling/i.test(r.desc)), rid = DB[id].rows[ri].id, sel = '#s' + ri;
    if (!(await p.$(sel))){ await p.click(`[data-tog="${rid}"]`); await p.waitForTimeout(500); }
    check('supply items have 🔢 Auto no. even with a number filled in', await p.locator(`[data-autono="${ri}"]`).count() === 1);
    await p.click(`[data-autono="${ri}"]`); await p.waitForTimeout(800);
    if (!(await p.$(sel))){ await p.click(`[data-tog="${rid}"]`); await p.waitForTimeout(500); }
    if (process.env.SHOT_DIR) await p.locator(`.item[data-i="${ri}"]`).screenshot({ path:process.env.SHOT_DIR + '/sup-item.png' });
    const mine = await p.inputValue(sel), nos = (DB[id].rows || []).map((r, k) => k === ri ? mine : r.serial);
    check('Auto no.: a new number, used nowhere at the client (not SW-001…SW-006)', !!mine && !['SW-001', 'SW-002', 'SW-003', 'SW-004', 'SW-005', 'SW-006'].includes(mine) && nos.filter(n => n === mine).length === 1, mine);
    if (!(await p.$(sel))){ await p.click(`[data-tog="${rid}"]`); await p.waitForTimeout(500); }
    await p.fill(sel, 'SW-005'); await p.locator(sel).dispatchEvent('input'); await p.locator(sel).dispatchEvent('change'); await p.waitForTimeout(1000); }
  check('no report number or previous test fields on a supply', !(await p.$('[data-rep]')) && !(await p.$('[data-prev]')));
  await p.screenshot({ path:path.join(SHOTS, 'supply-2-items.png'), fullPage:true });
  // ---- certificates from Admin → Supply equipment ----
  await p.goto(B + 'admin/'); await p.waitForTimeout(1800); await p.click('[data-tab="supply"]'); await p.waitForTimeout(2500);
  t = (await p.innerText('main')).replace(/\s+/g, ' ');
  check('the supply is listed: client, job C7003N, signed by, Load test · 3 monthly, 3 items', /SPIER WINES \(PTY\) LTD · Job C7003N/.test(t) && /signed by Office Admin · Load test · 3 monthly/.test(t) && /3 items/.test(t), t.slice(t.indexOf('Supplies'), t.indexOf('Supplies') + 220));
  await p.click('[data-sumore]'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout:60000 }), p.click('[data-sudl][data-w="certs"]')]);
  const pdf = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(pdf);
  const txt = execFileSync('pdftotext', ['-layout', pdf, '-']).toString(), flat = txt.replace(/\s+/g, ' ');
  const pages = txt.split('\f').filter(x => x.trim());
  check('certificates PDF: 3 certificates, numbered C7003N/1 … C7003N/3 (this supply only)', pages.length === 3 && ['C7003N/1', 'C7003N/2', 'C7003N/3'].every(c => flat.includes(c)), pages.length + ' pages; ' + (flat.match(/C7003\/\d/g) || []).join(','));
  check('chain block: load test certificate, 3 monthly (INSPECTION, THOROUGH INSPECTION, INSPECTION), signer\'s LMI, no understudy', /LOAD TEST/i.test(flat) && /THOROUGH INSPECTION/.test(flat) && /LMI-0420/.test(flat) && !/UNDERSTUDY/i.test(flat), (flat.match(/.{60}THOROUGH INSPECTION.{60}/) || [''])[0]);
  check('shackle and sling: lifting tackle inspection certificates', (flat.match(/LIFTING TACKLE/gi) || []).length >= 2, (flat.match(/LIFTING TACKLE/gi) || []).length + 'x');
  check('signed in the name of Office Admin, client and items on the certificates', /OFFICE ADMIN/i.test(flat) && /SPIER WINES/.test(flat) && /SW-004/.test(flat) && /SW-005/.test(flat) && /SW-006/.test(flat), ['OFFICE ADMIN', 'SPIER WINES', 'SW-004', 'SW-005', 'SW-006'].map(x => x + ':' + new RegExp(x, 'i').test(flat)).join(' ') + ' | rows ' + rows.map(r => r.serial + '/' + r.desc).join(', '));
  // ---- the supply's inventory list: the client's whole inventory with the supplied items marked NEW ITEM ----
  { await p.evaluate(async () => { for (let i = 0; i < 60 && !(window.Cloud && (await window.Cloud.listRegister()).length); i++) await new Promise(r => setTimeout(r, 500)); });
    const [dl2] = await Promise.all([p.waitForEvent('download', { timeout:60000 }), p.click('[data-sudl][data-w="inv"]')]);
    const pdf2 = path.join(OUT, 'inv-' + dl2.suggestedFilename()); await dl2.saveAs(pdf2); const it = execFileSync('pdftotext', ['-layout', pdf2, '-']).toString();
    if (process.env.SHOT_DIR) fs.copyFileSync(pdf2, path.join(process.env.SHOT_DIR, 'sup-inv.pdf'));
    check('supply inventory list: the whole inventory (SW-001 … SW-003) plus the 3 supplied items', ['SW-001', 'SW-002', 'SW-003', 'SW-004', 'SW-005', 'SW-006'].every(x => it.includes(x)) && !/TW-01/.test(it), ['SW-001', 'SW-002', 'SW-003', 'SW-004', 'SW-005', 'SW-006'].filter(x => !it.includes(x)).join(',') || 'all');
    check('supply inventory list: the supplied items say NEW ITEM, the old ones keep their result', (it.match(/NEW ITEM/g) || []).length === 3 && /SW-001[^\n]*/.test(it), (it.match(/NEW ITEM/g) || []).length + 'x'); }
  // ---- not on Paper jobs; joins Client inventories without changing anything there ----
  // ---- is the client's inventory updated? ----
  { const st = await p.getAttribute('[data-suinv]', 'data-suinv'), tx = await p.innerText('[data-suinv]'), at = await p.innerText('#suRegAt');
    check("each supply shows that the client's inventory is updated (all 3 items on the list)", st === 'ok' && /✓ Client's inventory updated – all 3 items on Spier Wines \(Pty\) Ltd's list/.test(tx), tx);
    check('and when Client inventories were last updated, shared with the technicians', /Client inventories updated today \d\d:\d\d · shared with the technicians/.test(at), at); }
  // another admin adds a 4th item later: not on the client's list until it is updated
  DB[id].rows = DB[id].rows.concat([{ id:'x4', serial:'SW-007', desc:'Eye bolt', swl:'500', status:'SAFE', t:Date.now() }]); DB[id].upd = { at:Date.now() + 1000, by:'b@bc.co.za', name:'Other Admin' }; DB[id].savedAt = Date.now() + 1000;   // as a real save by another admin
  await p.click('[data-tab="paper"]'); await p.waitForTimeout(1500); await p.click('[data-tab="supply"]'); await p.waitForTimeout(2500);
  { const st = await p.getAttribute('[data-suinv]', 'data-suinv'), tx = await p.innerText('[data-suinv]');
    check("after a change, it says the client's inventory is not updated yet", st === 'no' && /⚠ Client's inventory not updated yet/.test(tx) && /Update client inventories/.test(tx), tx); }
  await p.click('#suRegUpd'); await p.waitForFunction(() => { const e = document.querySelector('[data-suinv]'); return e && e.dataset.suinv === 'ok'; }, null, { timeout:30000 }).catch(() => {});
  { const tx = await p.innerText('[data-suinv]');
    check('↻ Update client inventories → updated, all 4 items on the list', /✓ Client's inventory updated – all 4 items/.test(tx), tx);
    const reg = await p.evaluate(async () => (await window.Cloud.listRegister()).find(c => /spier/i.test(c.name)));
    check('…and the shared Client inventories has the new item too', !!(reg && reg.items.find(x => x.serial === 'SW-007'))); }
  await p.screenshot({ path:path.join(SHOTS, 'supply-3-list.png'), fullPage:true });
  DB[id].rows = DB[id].rows.filter(r => r.id !== 'x4'); DB[id].savedAt = Date.now() + 2000; DB[id].upd = { at:Date.now() + 2000, by:'b@bc.co.za', name:'Other Admin' };   // back to the 3 supplied items
  await p.click('[data-tab="paper"]'); await p.waitForTimeout(1500); await p.click('[data-tab="supply"]'); await p.waitForTimeout(2000);
  await p.click('#suRegUpd'); await p.waitForTimeout(3000);
  await p.click('[data-tab="paper"]'); await p.waitForTimeout(2500); t = (await p.innerText('main')).replace(/\s+/g, ' ');
  check('the supply is not listed under Paper jobs', !/Job C7003N/.test(t));
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  const reg = await p.evaluate(async () => (await window.Cloud.listRegister()).map(c => ({ name:c.name, items:c.items })));
  const sp = reg.find(c => /spier/i.test(c.name)) || { items:[] }, by = s => sp.items.find(x => x.serial === s) || {};
  check('Client inventories: one Spier Wines list with 6 items (3 old + 3 supplied)', reg.filter(c => /spier/i.test(c.name)).length === 1 && sp.items.length === 6, sp.items.map(x => x.serial).join());
  check('supplied items: Safe, job C7003N', ['SW-004', 'SW-005', 'SW-006'].every(s => by(s).status === 'SAFE' && by(s).job === 'C7003N'));
  check('items already on the list unchanged (results, job 7001), none marked not found', by('SW-001').status === 'SAFE' && by('SW-002').status === 'UNSAFE' && by('SW-002').reason === 'Cut in the webbing' && by('SW-003').job === '7001' && sp.items.every(x => !x.nf), JSON.stringify(by('SW-002')));
  check("the technician's own job is not touched", JSON.stringify(DB['users/u-tiaanbccoza/items/eq-2026-06-01_7001']) === before);
  check('the scheduled jobs are not touched', DB['jobs/J-7003'].task === 'Delivery / supply' && !DB['jobs/J-7003'].inv && DB['jobs/J-7002'].task === 'Inspection');
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
