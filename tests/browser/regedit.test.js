// Client inventories – admin corrections: admins correct, add and remove items on a client's list without a paper job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/regedit.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const path = require('path'), os = require('os'), fs = require('fs');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const SHOTS = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'regedit-'));
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true }, 'admins/b@bc.co.za': {},
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'', sig:SIG }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-bbccoza': { email:'b@bc.co.za', name:'Second Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG }, 'users/u-bbccoza/items/profile': { kind:'profile', name:'Second Admin', signature:SIG },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-tiaanbccoza/items/eq-2026-06-01_7001': { kind:'equipment', id:'2026-06-01_7001', customer:'Spier Wines (Pty) Ltd', location:'Stellenbosch', date:'2026-06-01', job:'7001', tech:'Tiaan van Tonder', savedAt:1, signoff:{ at:'2026-06-01T14:00:00Z' }, rows:[
      { id:'a1', serial:'SW-001', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'SAFE', t:1 },
      { id:'a2', serial:'SW-002', desc:'Web sling', swl:'2000', len:'2', loc:'Workshop', status:'UNSAFE', reason:'Cut in the webbing', t:1 },
      { id:'a3', serial:'SW-003', desc:'Shackle', swl:'3250', loc:'Workshop', status:'SAFE', t:1 } ] },
    'users/u-tiaanbccoza/items/eq-2026-06-02_7002': { kind:'equipment', id:'2026-06-02_7002', customer:'Other Farm', location:'Paarl', date:'2026-06-02', job:'7002', tech:'Tiaan van Tonder', savedAt:1, signoff:{ at:'2026-06-02T14:00:00Z' }, rows:[ { id:'b1', serial:'OF-1', desc:'Shackle', swl:'1000', loc:'Shed', status:'SAFE', t:1 } ] } };
  const techJob = JSON.stringify(DB['users/u-tiaanbccoza/items/eq-2026-06-01_7001']);
  const open = async (email) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:1000 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1200);
    await p.goto(B + 'admin/'); await p.waitForTimeout(1500); await p.click('[data-tab="clients"]'); await p.waitForTimeout(4000); return { p, ctx }; };
  const { p } = await open('a@bc.co.za');
  const spier = async pg => { await pg.locator('[data-regc]', { hasText:'Spier' }).click(); await pg.waitForTimeout(600); };
  await spier(p);
  const row = async (pg, no) => (await pg.locator('tbody tr', { hasText:no }).first().innerText()).replace(/\s+/g, ' ');
  const reg = async pg => (await pg.evaluate(async () => (await window.Cloud.listRegister()).find(c => /spier/i.test(c.name)))) || { items:[] };
  const regIt = (r, no) => r.items.find(x => x.serial === no);
  const editId = () => Object.keys(DB).find(k => /^office\/reg-edit-/.test(k));
  const setF = async (id, v) => { await p.fill('#' + id, v); await p.locator('#' + id).dispatchEvent('input'); };
  check('before any correction: "Updated 1 Jun 2026 by Tiaan van Tonder (job 7001)"', /🕓 Updated 0?1 Jun 2026 by Tiaan van Tonder \(job 7001\)/.test(await p.innerText('[data-regupd]')), await p.innerText('[data-regupd]'));
  check('each item has ✎ Edit, and there is ＋ Add item', await p.locator('[data-regedit]:visible').count() === 3 && await p.isVisible('#regAdd'));
  // ---- correct SW-001 ----
  await p.locator('tbody tr', { hasText:'SW-001' }).locator('[data-regedit]').click(); await p.waitForTimeout(300);
  check('✎ Edit opens the form with the item\'s details', (await p.inputValue('#reSerial')) === 'SW-001' && (await p.inputValue('#reSwl')) === '1000' && (await p.inputValue('#reLoc')) === 'WORKSHOP' && (await p.inputValue('#reMake')) === 'YALE');
  await setF('reSwl', '2000'); await setF('reLoc', 'Bay 2'); await setF('reMake', 'Kito');
  await p.screenshot({ path:path.join(SHOTS, 'regedit-1-form.png'), fullPage:true });
  const otherKey = () => Object.keys(DB).find(k => /^register\//.test(k) && DB[k].key && /OTHER FARM/.test(DB[k].key));
  const otherAt = otherKey() && DB[otherKey()].builtAt; const spKey = Object.keys(DB).find(k => /^register\//.test(k) && /SPIER/.test(DB[k].key || ''));
  DB[spKey + '~1'] = Object.assign({}, DB[spKey], { part:1, items:[] });   // an old extra part that is no longer needed
  await p.click('#reSave'); await p.waitForTimeout(2500);
  check('fast save: only the changed client is shared again – the other clients are not rewritten', !!otherKey() && DB[otherKey()].builtAt === otherAt && DB[spKey].builtAt > otherAt, otherKey() + ' ' + otherAt);
  check('fast save: the changed client\'s old extra part is removed', !DB[spKey + '~1']);
  let t = await row(p, 'SW-001');
  check('saved: SW-001 shows the new SWL, make and location, marked "Corrected by Office Admin"', /KITO/i.test(t) && /2 TON/.test(t) && /Bay 2/i.test(t) && /✎ Corrected by Office Admin/.test(t), t);
  { const u = await p.innerText('[data-regupd]'); check('after a correction: "Updated <today>, <time> by Office Admin" on the client\'s page', /🕓 Updated \d{1,2} \w{3} \d{4}, \d\d:\d\d by Office Admin/.test(u), u); }
  await p.click('#regBack'); await p.waitForTimeout(300);
  { const u = await p.locator('[data-regc]', { hasText:'Spier' }).innerText(); check('…and on the client in the list of all clients', /🕓 Updated \d{1,2} \w{3} \d{4}, \d\d:\d\d by Office Admin/.test(u), u.replace(/\s+/g, ' ')); }
  await spier(p);
  check('the result stays the inspection\'s (Safe, job 7001)', /Safe/.test(t) && /7001/.test(t), t);
  const eid = editId(), ed = eid && DB[eid];
  check('stored in the office\'s shared copy (one record per client): only the changed fields, who and when', !!ed && ed.kind === 'regedit' && ed.items['S:SW-001'] && JSON.stringify(ed.items['S:SW-001'].set) === JSON.stringify({ desc:'CHAIN BLOCK', make:'KITO', swl:'2000', loc:'BAY 2' }) && ed.items['S:SW-001'].by === 'a@bc.co.za' && ed.items['S:SW-001'].name === 'Office Admin', eid + ' ' + JSON.stringify(ed && ed.items));
  let R = await reg(p);
  check('shared with the technicians: Client inventories has SWL 2000, Kito, Bay 2 – still Safe, job 7001', regIt(R, 'SW-001') && regIt(R, 'SW-001').swl === '2000' && regIt(R, 'SW-001').make === 'KITO' && regIt(R, 'SW-001').loc === 'BAY 2' && regIt(R, 'SW-001').status === 'SAFE' && regIt(R, 'SW-001').job === '7001', JSON.stringify(regIt(R, 'SW-001')));
  // ---- an item no can't be used twice; renumber SW-003 ----
  await p.locator('tbody tr', { hasText:'SW-003' }).locator('[data-regedit]').click(); await p.waitForTimeout(300);
  await setF('reSerial', 'SW-001'); await p.click('#reSave'); await p.waitForTimeout(400);
  check('an item no already on the list is refused', /Item no SW-001 is already on Spier Wines \(Pty\) Ltd's list \(Chain block, 2 TON\)/i.test(await p.innerText('#reWarn')), await p.innerText('#reWarn'));
  await setF('reSerial', 'SW-030'); await p.click('#reSave'); await p.waitForTimeout(2500);
  t = await row(p, 'SW-030');
  check('item no corrected: SW-003 → SW-030, keeps its result', /SW-030/.test(t) && /Shackle/i.test(t) && /Safe/.test(t) && !(await p.locator('tbody tr', { hasText:'SW-003' }).count()), t);
  // ---- add an item ----
  await p.click('#regAdd'); await p.waitForTimeout(300);
  check('＋ Add item: the client\'s only site is filled in', (await p.inputValue('#reSite')) === 'Stellenbosch');
  await setF('reSerial', 'SW-010'); await setF('reDesc', 'Eye bolt'); await setF('reSwl', '500'); await setF('reLoc', 'Store'); await p.click('#reSave'); await p.waitForTimeout(2500);
  t = await row(p, 'SW-010');
  check('added: SW-010 Eye bolt, "Not inspected yet", "Added by the office"', /Eye bolt/i.test(t) && /Not inspected yet/.test(t) && /Added by the office/.test(t) && /＋ Added by Office Admin/.test(t), t);
  // ---- remove and put back ----
  await p.locator('tbody tr', { hasText:'SW-002' }).locator('[data-regedit]').click(); await p.waitForTimeout(300);
  await p.click('#reDel'); await p.waitForTimeout(300); await p.fill('#rdWhy', 'Scrapped'); await p.click('#rdYes'); await p.waitForTimeout(2500);
  check('removed: SW-002 off the list, under "Removed from the list by the office" with the reason', !(await p.locator('tbody tr', { hasText:'SW-002' }).count()) && /Removed from the list by the office \(1\)/.test(await p.innerText('#regRm')), await p.innerText('#regRm'));
  R = await reg(p);
  check('the technicians no longer get SW-002; SW-010 and SW-030 are there', !regIt(R, 'SW-002') && !!regIt(R, 'SW-010') && !!regIt(R, 'SW-030'), R.items.map(x => x.serial).join());
  await p.click('#regRm summary'); await p.waitForTimeout(200); await p.screenshot({ path:path.join(SHOTS, 'regedit-2-list.png'), fullPage:true });
  await p.click('[data-regback="S:SW-002"]'); await p.waitForTimeout(2500);
  check('↩ Put back: SW-002 is on the list again, with its result (condemned web sling)', /Condemned/.test(await row(p, 'SW-002').catch(() => '')));
  await p.locator('tbody tr', { hasText:'SW-002' }).locator('[data-regedit]').click(); await p.waitForTimeout(300); await p.click('#reDel'); await p.waitForTimeout(300); await p.click('#rdYes'); await p.waitForTimeout(2500);
  // ---- a refresh keeps every correction; another admin sees the same ----
  await p.click('#regBack'); await p.waitForTimeout(300); await p.click('#regRefresh'); await p.waitForTimeout(4000); await spier(p);
  t = (await p.innerText('main')).replace(/\s+/g, ' ');
  check('↻ Refresh (rebuilt from every job) keeps the corrections, the added item and the removal', /SW-030/.test(t) && /SW-010/.test(t) && /Kito/i.test(t) && !(await p.locator('tbody tr', { hasText:'SW-002' }).count()));
  { const o = await open('b@bc.co.za'); await spier(o.p); const t2 = (await o.p.innerText('main')).replace(/\s+/g, ' ');
    check('a second admin on another computer sees the same corrections', /SW-030/.test(t2) && /SW-010/.test(t2) && /Kito/i.test(t2) && /Bay 2/i.test(t2) && !(await o.p.locator('tbody tr', { hasText:'SW-002' }).count()));
    check('…no page errors there', !o.p._errs.length, o.p._errs.join(' | ')); await o.ctx.close(); }
  // ---- the next job loads the corrected list ----
  await p.click('#regNewJob'); await p.waitForTimeout(1500); t = (await p.innerText('main')).replace(/\s+/g, ' ');
  check('＋ New job with this inventory: loads the corrected items (SW-030, SW-010, Bay 2), not the removed SW-002', /SW-030/.test(t) && /SW-010/.test(t) && /Bay 2/i.test(t) && !/SW-002/.test(t) && !/SW-003\b/.test(t), (t.match(/(\d+) items? from/) || [''])[0]);
  check("the technician's job is not changed", JSON.stringify(DB['users/u-tiaanbccoza/items/eq-2026-06-01_7001']) === techJob);
  // ---- a technician's job on a later day wins ----
  DB['users/u-tiaanbccoza/items/eq-' + day(1) + '_7050'] = { kind:'equipment', id:day(1) + '_7050', customer:'Spier Wines (Pty) Ltd', location:'Stellenbosch', date:day(1), job:'7050', tech:'Tiaan van Tonder', savedAt:Date.now(), signoff:{ at:new Date().toISOString() }, rows:[
    { id:'n1', serial:'SW-001', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'SAFE', t:2 },
    { id:'n2', serial:'SW-002', desc:'Web sling', swl:'2000', len:'2', loc:'Workshop', status:'SAFE', t:2 } ] };
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(500); if (await p.$('#regBack')) { await p.click('#regBack'); await p.waitForTimeout(300); }
  await p.click('#regRefresh'); await p.waitForTimeout(4000); await spier(p);
  t = await row(p, 'SW-001');
  check("a technician's job on a later day takes over: SW-001 back to Yale, 1 t, Workshop (job 7050), no longer marked corrected", /Yale/i.test(t) && /Workshop/i.test(t) && /7050/.test(t) && !/Corrected/.test(t), t);
  t = await row(p, 'SW-002').catch(() => '');
  check('a removed item listed by a later job comes back by itself (SW-002, Safe, job 7050)', /Safe/.test(t) && /7050/.test(t), t);
  check('corrections a later job did not touch stay (SW-030, SW-010)', (await p.locator('tbody tr', { hasText:'SW-030' }).count()) === 1 && (await p.locator('tbody tr', { hasText:'SW-010' }).count()) === 1);
  // ---- on a phone: everything fits (cards instead of the table, all tabs visible) ----
  { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, isMobile:true, hasTouch:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const q = await ctx.newPage(); const qe = []; q.on('pageerror', e => qe.push(String(e)));
    await q.goto(B); await q.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await q.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await q.waitForTimeout(1000);
    await q.goto(B + 'admin/'); await q.waitForTimeout(1500);
    const tabsFit = await q.evaluate(() => [...document.querySelectorAll('nav.seg [data-tab]')].every(t => t.getBoundingClientRect().right <= innerWidth));
    await q.click('[data-tab="clients"]'); await q.waitForTimeout(4000); await q.locator('[data-regc]', { hasText:'Spier' }).click(); await q.waitForTimeout(800);
    const m = await q.evaluate(() => ({ over:document.documentElement.scrollWidth - innerWidth, cards:document.querySelectorAll('.rcard').length, table:getComputedStyle(document.querySelector('.regTable')).display,
      edits:[...document.querySelectorAll('.rcard [data-regedit]')].every(e => { const r = e.getBoundingClientRect(); return r.width && r.right <= innerWidth; }), search:document.getElementById('regIQ').getBoundingClientRect().height }));
    await q.locator('[data-regedit]:visible').first().click(); await q.waitForTimeout(400);
    const f = await q.evaluate(() => ({ over:document.documentElement.scrollWidth - innerWidth, inside:['reSerial', 'reDesc', 'reSite', 'reSave', 'reDel'].every(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; }) }));
    await q.screenshot({ path:path.join(SHOTS, 'regedit-3-phone.png') });
    check('phone (390 px): all tabs fit; the items are cards with their ✎ Edit on screen; full-height search; nothing wider than the screen', tabsFit && m.over === 0 && m.cards > 0 && m.table === 'none' && m.edits && m.search === 46, JSON.stringify(m) + ' tabs ' + tabsFit);
    check('phone: the edit form fits the screen (every field and button)', f.over === 0 && f.inside, JSON.stringify(f));
    check('phone: no page errors', !qe.length, qe.join(' | ')); await ctx.close(); }
  check('no page errors', !p._errs.length, p._errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
