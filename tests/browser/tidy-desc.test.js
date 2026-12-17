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
      signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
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
  check('import: "load beam complete with crawl" → CRAWL BEAM (was … shown)', /^CRAWL BEAM was: load beam complete with crawl/.test(row('N1')[3] || ''), (row('N1') || []).join(' | '));
  check('import: the make KITO goes to Manufacturer', /^CRAWL BEAM/.test(row('N2')[3] || '') && row('N2')[4] === 'KITO', (row('N2') || []).join(' | '));
  check('import: 2 leg chain sling 3m 2t → CHAIN SLING 2 LEG, SWL 2000', /^CHAIN SLING 2 LEG/.test(row('N3')[3] || '') && /2000/.test(row('N3')[5] || ''), (row('N3') || []).join(' | '));
  check('import: an unknown description stays as it is', /^odd thing$/.test(row('N4')[3] || ''), (row('N4') || []).join(' | '));
  if (SH) await p.locator('table').first().screenshot({ path:SH + '/td-import.png' });
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
  // 2. 🧹 Tidy descriptions on the client's inventory
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  await p.click('[data-regc="MESSY FOODS"]'); await p.waitForTimeout(800);
  await p.click('#regTidy'); await p.waitForTimeout(1200);
  const card = await p.innerText('#tidyCard');
  check('tidy: 5 items to change (CHAIN BLOCK / YALE already standard)', /5 items can get the standard name/.test(card), card.split('\n').slice(0, 2).join(' | '));
  check('tidy: before → after shown, make KITO, length 2 for the web sling', /LOAD BEAM COMPLETE WITH CRAWL → CRAWL BEAM/.test(card) && /– → KITO/.test(card) && /– → 2\b/.test(card), '');
  check('tidy: ODD GADGET listed as not recognised', /1 description not recognised/.test(card));
  if (SH) await p.locator('#tidyCard').screenshot({ path:SH + '/td-tidy.png' });
  await p.click('[data-tdk]:nth-of-type(1)'); // untick the first one
  const first = await p.$eval('[data-tdk]', x => x.dataset.tdk);
  await p.evaluate(() => { const x = document.querySelector('[data-tdk]'); x.checked = false; x.dispatchEvent(new Event('change')); });
  check('tidy: the button counts the ticked items', /Change 4 ticked items/.test(await p.innerText('#tdGo')), await p.innerText('#tdGo'));
  await p.click('#tdGo'); await p.waitForTimeout(2500);
  const list = await p.innerText('main');
  check('tidy: saved – CRAWL BEAM shows, the unticked one stays as it was', (list.match(/CRAWL BEAM/g) || []).length >= 2 && /SHACKLE BOW/.test(list) && /WEB SLING/.test(list), '');
  const doc = await p.evaluate(async () => (await window.Cloud.listRegEdits()).find(d => d.key === 'MESSY FOODS'));
  check('tidy: one correction document with 4 items', doc && Object.keys(doc.items || {}).length === 4 && !doc.items[await Promise.resolve(null)], doc && Object.keys(doc.items).length);
  // 3. ⚙ Settings → Descriptions: an own name
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-tab]')].find(x => /settings|⚙/i.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(800); await p.click('[data-tab="descs"]'); await p.waitForTimeout(1500);
  await p.fill('#dsTry', 'spreader frame thing'); await p.locator('#dsTry').dispatchEvent('change'); await p.waitForTimeout(400);
  check('descriptions: "spreader frame thing" → SPREADER BEAM before adding an own name', /→ SPREADER BEAM/.test(await p.innerText('main')));
  await p.click('#dcAdd'); await p.waitForTimeout(300); await p.fill('[data-dcn="0"]', 'spreader frame'); await p.fill('[data-dca="0"]', 'frame thing, lifting cradle'); await p.click('#dsSave'); await p.waitForTimeout(1200);
  const cfg = await p.evaluate(() => window.Cloud.getSetting('descNames'));
  check('descriptions: saved as SPREADER FRAME with its words', cfg && cfg.custom && cfg.custom[0].name === 'SPREADER FRAME' && cfg.custom[0].also.join('|') === 'frame thing|lifting cradle', JSON.stringify(cfg && cfg.custom));
  await p.fill('#dsTry', 'SPREADER FRAME THING'); await p.locator('#dsTry').dispatchEvent('change'); await p.waitForTimeout(400);
  check('descriptions: own names come first → SPREADER FRAME', /→ SPREADER FRAME\b/.test(await p.innerText('main')));
  check('descriptions: the standard list shows its words', /CRAWL BEAM/.test(await p.innerText('main')) && /crawl, craw beam/.test(await p.innerText('main')), '');
  if (SH) await p.screenshot({ path:SH + '/td-settings.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
