// 19 Dec: Client inventories → ✎ Edit list opens the client's list in the job's inventory page; Save brings the changes back as corrections (after-repairs rules for Safe / Unsafe).
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-10';
  const R = (id, serial, desc, make, swl, st, why) => ({ id, serial, desc, make:make || '', swl:swl || '', len:'', loc:'', status:st || 'SAFE', reason:why || '' });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:{ kind:'equipment', id:D + '_C1N', date:D, job:'C1N', customer:'EDIT FOODS', location:'Paarl', tech:'Tiaan van Tonder', rows:[
      R('a', 'CB1', 'CHAIN BLOCK', 'YALE', '1000'), R('b', 'S1', 'SHACKLE BOW', 'CROSBY', '2000', 'UNSAFE', 'Pin bent'), R('c', 'W1', 'WEB SLING', '', '1000'), R('d', 'X1', 'EYE BOLT', '', '500') ],
      signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:420, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  await p.click('[data-regc="EDIT FOODS"]'); await p.waitForTimeout(800);
  await p.click('#regEditList'); await p.waitForURL(/equipment\/\?reg=/); await p.waitForTimeout(2500);
  const t0 = await p.innerText('body');
  check('edit page: the job layout with the client name, To do / Completed, groups and the save bar', /EDIT FOODS/.test(t0) && /completed/i.test(t0) && /Save changes/.test(t0) && /Add item/.test(t0) && !/Job details/.test(t0) && !/Certificates PDF/.test(t0), [/EDIT FOODS/.test(t0), /completed/i.test(t0), /Save changes/.test(t0), /Add item/.test(t0), !/Job details/.test(t0), !/Certificates PDF/.test(t0)].join());
  if (SH) await p.screenshot({ path:SH + '/re-top.png' });
  // open everything
  await p.evaluate(() => { document.querySelectorAll('.fh[aria-expanded="false"], .gh[aria-expanded="false"]').forEach(b => b.click()); }); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelectorAll('.gh[aria-expanded="false"]').forEach(b => b.click()); }); await p.waitForTimeout(400);
  const tog = async sn => { const i = await p.evaluate(sn => { const b = [...document.querySelectorAll('.isum')].find(x => (x.querySelector('b') || {}).textContent === sn); if (b){ b.click(); return b.dataset.tog; } return null; }, sn); await p.waitForTimeout(400); return i; };
  // 1. edit the make of CB1
  await tog('CB1'); const iCB = await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => x.value === 'CB1'); return e && e.id.slice(1); });
  await p.fill('#m' + iCB, 'KITO'); await p.locator('#m' + iCB).blur(); await p.waitForTimeout(500);
  // 2. S1 Unsafe → Safe after repairs: the repair box comes up with today's date
  await tog('S1'); let iS2; const iS = await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => x.value === 'S1'); return e && e.id.slice(1); });
  await p.click(`[data-st="${iS}"][data-v="SAFE"]`); await p.waitForTimeout(500);
  const hasRp = await p.$('#rpd' + iS);
  check('Safe on an Unsafe item: 🔧 After repairs box with the date filled in', !!hasRp && !!(await p.inputValue('#rpd' + iS)), '');
  { const t = await p.evaluate(i => document.getElementById('rpd' + i).closest('div[style*="border"]').innerText, iS);
    check('a shackle (condemned rule) says After replacement / Replaced on / Replaced by – not repair', /After replacement/.test(t) && /Replaced on/i.test(t) && /Replaced by/i.test(t) && !/Repaired (on|by)/i.test(t), t.replace(/\s+/g, ' ')); }
  if (SH) await p.screenshot({ path:SH + '/re-replace.png' });
  await p.fill('#rpn' + iS, 's1n'); await p.locator('#rpn' + iS).dispatchEvent('change'); await p.waitForTimeout(300);
  await p.fill('#rpm' + iS, 'gunnebo'); await p.locator('#rpm' + iS).dispatchEvent('change'); await p.waitForTimeout(300);
  iS2 = await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => x.value === 'S1N'); return e && e.id.slice(1); });
  check('replacement: New item no and New manufacturer go to the item (S1N, GUNNEBO)', !!iS2 && await p.inputValue('#m' + iS2) === 'GUNNEBO', String(iS2));
  await p.fill('#rpj' + iS, 'c125400n'); await p.locator('#rpj' + iS).dispatchEvent('change'); await p.waitForTimeout(400);
  await p.selectOption('#rpb' + iS, { label:'Tiaan van Tonder' }); await p.waitForTimeout(400);
  if (SH) await p.screenshot({ path:SH + '/re-page.png' });
  // 3. remove X1
  const iX = await p.evaluate(() => { const b = [...document.querySelectorAll('.isum')].find(x => x.innerText.includes('X1')); b.click(); return null; }); await p.waitForTimeout(400);
  await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => x.value === 'X1'); document.querySelector('[data-del="' + e.id.slice(1) + '"]').click(); }); await p.waitForTimeout(300);
  await p.click('#mYes'); await p.waitForTimeout(400);
  // 4. add an item
  await p.click('#add'); await p.waitForTimeout(600);
  const iN = await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => !x.value); return e && e.id.slice(1); });
  await p.fill('#s' + iN, 'NEW9'); await p.locator('#s' + iN).blur(); await p.fill('#d' + iN, 'SHACKLE DEE'); await p.locator('#d' + iN).blur(); await p.fill('#w' + iN, '3250'); await p.locator('#w' + iN).blur(); await p.waitForTimeout(500);
  const bar = await p.innerText('#regSave');
  check('save button counts the 4 changes', /Save 4 changes/.test(bar), bar);
  await p.click('#regSave'); await p.waitForURL(/admin\//); await p.waitForTimeout(6000);
  const items = await p.evaluate(() => { const r = []; document.querySelectorAll('main').forEach(m => r.push(m.innerText)); return r.join(' '); });
  const d0 = await p.evaluate(() => window.Cloud.getItem(BC.regEditDocId('EDIT FOODS')).catch(() => null)) || {};
  const e = d0.items || {};
  check('back in Admin: make KITO, S1 Safe after repairs (date, C125400N, Tiaan), X1 removed, NEW9 added',
    e['S:CB1'] && e['S:CB1'].set.make === 'KITO' && e['S:S1'] && e['S:S1'].repair && e['S:S1'].repair.status === 'SAFE' && e['S:S1'].repair.job === 'C125400N' && e['S:S1'].repair.byName === 'Tiaan van Tonder' && e['S:S1'].set.serial === 'S1N' && e['S:S1'].set.make === 'GUNNEBO' && e['S:S1'].repair.oldNo === 'S1' && e['S:S1'].repair.oldMake === 'CROSBY' && e['S:X1'] && e['S:X1'].del && e['S:NEW9'] && e['S:NEW9'].add && e['S:NEW9'].set.swl === '3250',
    JSON.stringify(e).slice(0, 500));
  check('Admin shows the client with the changes', /EDIT FOODS/.test(items) && /KITO/.test(items) && /NEW9/.test(items) && !/\bX1\b/.test(items.split('Removed')[0]), items.replace(/\s+/g, ' ').slice(0, 300));
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-regedit="S:S1"]')].find(x => x.offsetParent) || document.querySelector('[data-regedit="S:S1"]'); b.click(); }); await p.waitForTimeout(600);
  { const t = await p.innerText('#rpBox'); check('Admin ✎ Edit on a shackle: After replacement, Replaced on, 📄 Replacement cert', /After replacement/.test(t) && /Replaced on/i.test(t) && /Replacement job no/i.test(t) && /Replaced by/i.test(t) && /New item no/i.test(t) && await p.inputValue('#rpNo') === 'S1N' && await p.inputValue('#rpMk') === 'GUNNEBO', t.replace(/\s+/g, ' ').slice(0, 200));
    const cb = await p.innerText('main'); check('…and its list shows Replaced S1 … (was CROSBY) and 📄 Replacement cert', /Replaced S1 .*\(was CROSBY\)/.test(cb) && /Replacement cert/.test(cb), '');
    if (SH) await p.locator('#rpBox').screenshot({ path:SH + '/re-admin-replace.png' }); }
  await p.evaluate(() => document.getElementById('reCancel').click()); await p.waitForTimeout(300);
  // the edit box follows the job's rules: Manufacturer, CAPITALS, Length only for slings, Size only for eye bolts
  const edOpen = async k => { await p.evaluate(k => { const b = [...document.querySelectorAll('[data-regedit="' + k + '"]')].find(x => x.offsetParent) || document.querySelector('[data-regedit="' + k + '"]'); b.click(); }, k); await p.waitForTimeout(600); };
  await edOpen('S:CB1');
  { const lab = await p.innerText('label[for="reMake"]'), len = await p.$('#reLen'), tt = await p.evaluate(() => getComputedStyle(document.getElementById('reMake')).textTransform), ml = await p.$$eval('#reMakes option', o => o.length);
    check('edit box on a chain block: Manufacturer (with the makes list), capitals, no Length box', /Manufacturer/.test(lab) && !len && tt === 'uppercase' && ml > 20, [lab, !!len, tt, ml].join(' ')); }
  await p.fill('#reDesc', 'eye bolt'); await p.locator('#reDesc').dispatchEvent('change'); await p.waitForTimeout(400);
  { const sz = await p.$('#reSize'), len = await p.$('#reLen'); check('description changed to an eye bolt: Size (thread) comes, still no Length', !!sz && !len, ''); }
  await p.evaluate(() => document.getElementById('reCancel').click()); await p.waitForTimeout(300);
  await edOpen('S:W1');
  { const len = await p.$('#reLen'), lab = len ? await p.innerText('label[for="reLen"]') : ''; check('edit box on a web sling: Length (m)', !!len && /Length/.test(lab), lab); }
  if (SH){ await p.setViewportSize({ width:1000, height:900 }); await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('reSerial').scrollIntoView(); window.scrollBy(0, -120); }); await p.screenshot({ path:SH + '/re-form.png' }); await p.setViewportSize({ width:420, height:900 }); await p.waitForTimeout(300); }
  await p.fill('#reMake', 'bidsbury'); await p.evaluate(() => document.getElementById('reSave').click()); await p.waitForTimeout(2000);
  { const d1 = await p.evaluate(() => window.Cloud.getItem(BC.regEditDocId('EDIT FOODS'))), e1 = (d1.items || {})['S:W1'] || {};
    check('saved in capitals, and only what changed (no empty length / size)', e1.set && e1.set.make === 'BIDSBURY' && !('size' in e1.set) && !('hol' in e1.set) && Object.keys(e1.set).length === 1, JSON.stringify(e1.set)); }
  // Admin's own ✎ Edit: a replacement with a new item no and make keeps the old ones on record
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-regedit="S:NEW9"]')].find(x => x.offsetParent) || document.querySelector('[data-regedit="S:NEW9"]'); b.click(); }); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('[data-rpst="UNSAFE"]').click()); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-rpst="SAFE"]').click()); await p.waitForTimeout(300);
  await p.fill('#rpNo', 'NEW10'); await p.fill('#rpMk', 'CROSBY'); await p.evaluate(() => document.getElementById('reSave').click()); await p.waitForTimeout(2500);
  { const d1 = await p.evaluate(() => window.Cloud.getItem(BC.regEditDocId('EDIT FOODS'))), e1 = (d1.items || {})['S:NEW9'] || {};
    check('Admin replacement: item no NEW9 → NEW10, make CROSBY, old no kept', e1.set && e1.set.serial === 'NEW10' && e1.set.make === 'CROSBY' && e1.repair && e1.repair.oldNo === 'NEW9', JSON.stringify(e1).slice(0, 300)); }
  // 5. an unsafe change without a reason / repair date can't be saved
  await p.click('#regEditList'); await p.waitForURL(/equipment\/\?reg=/); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelectorAll('.fh[aria-expanded="false"]').forEach(b => b.click()); }); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelectorAll('.gh[aria-expanded="false"]').forEach(b => b.click()); }); await p.waitForTimeout(300);
  await tog('W1'); const iW = await p.evaluate(() => { const e = [...document.querySelectorAll('input[data-f="serial"]')].find(x => x.value === 'W1'); return e && e.id.slice(1); });
  await p.click(`[data-st="${iW}"][data-v="UNSAFE"]`); await p.waitForTimeout(400); await p.fill('#rpd' + iW, ''); await p.locator('#rpd' + iW).dispatchEvent('change'); await p.waitForTimeout(300);
  await p.click('#regSave'); await p.waitForTimeout(500);
  const m = await p.innerText('.modal').catch(() => '');
  check('Unsafe with no reason and no repair date: Fix these first', /Fix these first/.test(m) && /why it is unsafe/.test(m) && /date (of the repair|it was replaced)/.test(m) && /equipment/.test(p.url()), m.replace(/\s+/g, ' '));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); })();
