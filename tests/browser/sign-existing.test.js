// Inspection – sign existing certificates: an Inspection job set to "Sign the existing certificates" makes no new certificates;
// each item shows which line to sign on which certificate, the app fills that line on its copy of the certificate (Admin),
// and the client's inventory shows the certificate and the line signed.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/sign-existing.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'sign-')), SHOTS = process.env.SHOT_DIR || OUT;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TODAY = '2026-12-07';
const L1rows = [
  { id:'c1', serial:'CB-01', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'SAFE', at:'2026-12-01', t:1 },
  { id:'c2', serial:'LH-01', desc:'Lever hoist', make:'Kito', swl:'750', loc:'Workshop', status:'SAFE', at:'2026-12-01', t:1 },
  { id:'c3', serial:'WS-01', desc:'Web sling', swl:'2000', len:'2', loc:'Store', status:'SAFE', at:'2026-12-01', t:1 },
  { id:'c4', serial:'WS-02', desc:'Web sling', swl:'2000', len:'3', loc:'Store', status:'SAFE', at:'2026-12-01', t:1 },
  { id:'c5', serial:'SH-01', desc:'Bow shackle', swl:'4750', loc:'Store', status:'SAFE', at:'2026-12-01', t:1 } ];
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const L1 = { kind:'equipment', id:'2026-12-01_7001', sched:'A_J-7001', date:'2026-12-01', job:'7001', customer:'SPIER WINES', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, signoff:{ at:'2026-12-01T14:00:00Z', name:'Jan' }, rows:L1rows };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI-0099', sig:SIG }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-7001': { card:'7001', customer:'SPIER WINES', tech:'tiaan@bc.co.za', date:'2026-12-01', days:1, status:'done', sheetDate:'2026-12-01', task:'Load test', inv:[{ serial:'CB-01' }] },
    'jobs/J-7100': { card:'7100', customer:'SPIER WINES', tech:'tiaan@bc.co.za', date:TODAY, days:1, status:'planned', task:'Inspection', sign:true },
    [U + '/items/eq-2026-12-01_7001']: L1 };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:new Date(TODAY + 'T10:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
  // the technician's phone: the load test job of 1 Dec, and today's inspection (scheduled from the office, "sign existing")
  const id = TODAY + '_7100';
  await p.evaluate(([L1, id, TODAY]) => {
    localStorage.setItem('dts-v1', JSON.stringify({ sheets:{}, schedule:{ 'A_J-7100':{ id:'A_J-7100', date:TODAY, card:'7100', customer:'SPIER WINES', task:'Inspection', sign:true, freq:6, assigned:true, jobId:'J-7100' } } }));
    localStorage.setItem('bco-active-job', JSON.stringify({ date:TODAY, card:'7100', customer:'SPIER WINES', sched:'A_J-7100' }));
    const rows = [{ id:'n1', serial:'CB-01', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'' }, { id:'n2', serial:'LH-01', desc:'Lever hoist', make:'Kito', swl:'750', loc:'Workshop', status:'' },
      { id:'n3', serial:'WS-01', desc:'Web sling', swl:'2000', len:'2', loc:'Store', status:'' }, { id:'n4', serial:'SH-09', desc:'Bow shackle', swl:'3250', loc:'Store', status:'', office:true }, { id:'n5', serial:'CB-09', desc:'Chain block', make:'Yale', swl:'2000', loc:'Workshop', status:'' }, { id:'n6', serial:'WS-02', desc:'Web sling', swl:'2000', len:'3', loc:'Store', status:'', office:true }, { id:'n7', serial:'SH-01', desc:'Bow shackle', swl:'4750', loc:'Store', status:'', office:true }];
    const L = {}; L[L1.id] = L1; L[id] = { id, sched:'A_J-7100', date:TODAY, job:'7100', customer:'SPIER WINES', location:'Stellenbosch', tech:'Tiaan van Tonder', rows, savedAt:2 };
    localStorage.setItem('bco-equipment', JSON.stringify(L)); }, [L1, id, TODAY]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  // open every item
  await p.click('#togAll'); await p.waitForTimeout(400);
  for (const rid of ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']) { const t = p.locator(`[data-tog="${rid}"]`); if (await t.count() && !(await p.locator(`[data-st]`).count() >= 14)) { await t.first().click(); await p.waitForTimeout(150); } }
  const txt = async () => p.innerText('main');
  if (process.env.SHOT_DIR) { for (const [re, nm] of [['C7001/1', 'p1-chainblock'], ['No certificate in the app', 'p2-noCert'], ['1ST INSPECTION', 'p3-websling'], ['to be load tested', 'p6-newmachine']]) { const el = p.locator('.certbar', { hasText:re }).first(); await el.evaluate(e => e.scrollIntoView({ block:'center' })); await p.waitForTimeout(200); await p.screenshot({ path:SHOTS + '/' + nm + '.png' }); } }
  let t = await txt();
  check('chain block: sign THOROUGH INSPECTION on certificate C7001/…', /Sign THOROUGH INSPECTION on certificate C7001\/\d/.test(t), (t.match(/Sign .*C7001\/\d/g) || []).join(' | '));
  check('web sling: sign 1ST INSPECTION on its inspection certificate', /Sign 1ST INSPECTION on certificate C7001\/\d/.test(t));
  check('shackle from the client\'s list without a certificate: office must enter its last job, or "New item"', /No certificate in the app for this item/.test(t) && /New item – make a certificate/.test(t));
  check('chain block added on site: new inspection certificate, to be load tested', /📄 Inspection certificate C7100\/\d · new item · to be load tested/.test(t), (t.match(/📄 .*C7100.*/g) || []).join(' | '));
  await p.click('button:has-text("New item – make a certificate")'); await p.waitForTimeout(300); t = await txt();
  if (process.env.SHOT_DIR) { await p.locator('.certbar', { hasText:'Not new' }).first().evaluate(e => e.scrollIntoView({ block:'center' })); await p.waitForTimeout(200); await p.screenshot({ path:SHOTS + '/p7-marknew.png' }); }
  check('"New item" on the shackle: it gets a new inspection certificate (and can be undone)', /📄 Inspection certificate C7100\/\d · new item(?! · to be)/.test(t) && /Not new/.test(t));
  // mark the results
  const st = async (rid, v) => { const i = await p.evaluate(rid => { const l = JSON.parse(localStorage.getItem('bco-equipment'))[Object.keys(JSON.parse(localStorage.getItem('bco-equipment'))).find(k => k.endsWith('_7100'))]; return l.rows.findIndex(r => r.id === rid); }, rid);
    await p.click(`[data-st="${i}"][data-v="${v}"]`); await p.waitForTimeout(250); return i; };
  await st('n1', 'SAFE'); await st('n3', 'SAFE'); await st('n4', 'SAFE'); await st('n5', 'SAFE'); const iu = await st('n2', 'UNSAFE');
  const rs = p.locator(`[data-f="reason"]`); if (await rs.count()) { await rs.first().fill('Pawl worn'); await rs.first().dispatchEvent('input'); await p.waitForTimeout(600); }
  await st('n7', 'UNSAFE'); const rs2 = p.locator(`[data-f="reason"]`); const nrs = await rs2.count(); for (let k = 0; k < nrs; k++) { if (!(await rs2.nth(k).inputValue())) { await rs2.nth(k).fill('Bent pin'); await rs2.nth(k).dispatchEvent('input'); } } await p.waitForTimeout(1500);
  const saved = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id], id);
  const sg = Object.fromEntries(saved.rows.map(r => [r.serial, r.sign ? r.sign.label + ' @ ' + r.sign.no : '-']));
  check('the list is a sign-existing job', saved.sign === true && saved.task === 'Inspection', JSON.stringify({ sign:saved.sign, task:saved.task }));
  check('each marked item remembers its line', /^THOROUGH INSPECTION @ C7001\//.test(sg['CB-01']) && /^THOROUGH INSPECTION @ C7001\//.test(sg['LH-01']) && /^1ST INSPECTION @ C7001\//.test(sg['WS-01']) && sg['SH-09'] === '-' && sg['CB-09'] === '-' && sg['WS-02'] === '-', JSON.stringify(sg));
  if (await p.locator('#dlTog[aria-expanded="false"]').count()) { await p.click('#dlTog'); await p.waitForTimeout(300); }   // downloads are folded (14 Dec)
  check('phone: Certificates PDF button for the new items', await p.locator('#certOnly').count() === 1);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path:SHOTS + '/so-phone.png', fullPage:true });
  if (process.env.SHOT_DIR) { await p.locator('[data-f="reason"]').first().evaluate(e => e.scrollIntoView({ block:'center' })); await p.waitForTimeout(200); await p.screenshot({ path:SHOTS + '/p4-unsafe.png' });
  }
  await p.goto(B + 'equipment/?signoff=1'); await p.waitForTimeout(2000); if (process.env.SHOT_DIR) await p.screenshot({ path:SHOTS + '/p5-timecard.png' });
  const wk = await p.inputValue('#soWork'); console.log(wk);
  await p.fill('#soName', 'Jan Botha'); await p.locator('#soPad').scrollIntoViewIfNeeded(); const pad = await p.locator('#soPad').boundingBox();
  await p.mouse.move(pad.x + 20, pad.y + 30); await p.mouse.down(); await p.mouse.move(pad.x + 120, pad.y + 60, { steps:8 }); await p.mouse.move(pad.x + 200, pad.y + 25, { steps:8 }); await p.mouse.up();
  await Promise.all([p.waitForNavigation({ timeout:8000 }).catch(() => {}), p.click('#soSign')]); await p.waitForTimeout(1500);
  const fin = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id], id);
  const ws2 = fin.rows.find(r => r.serial === 'WS-02');
  check('client signed: the web sling not found uses its line (1ST INSPECTION, not found)', !!(fin.signoff && ws2 && ws2.sign && ws2.sign.at === 'NF' && ws2.sign.label === '1ST INSPECTION'), JSON.stringify({ so:!!fin.signoff, sign:ws2 && ws2.sign }));
  check('time card: existing certificates signed, new certificates and what to load test', /4 existing certificates signed/.test(wk) && /New items: 2 new inspection certificates\./.test(wk) && /To be load tested – Chain blocks: 1 \(CB-09\)\./.test(wk));
  // the new items' certificates (inspection certificates, also for the chain block)
  const nl = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id], id);
  await p.goto(B + 'equipment/?embed=1'); await p.waitForFunction(() => window.BCE && window.jspdf);
  const nb = await p.evaluate(async l => { const idx = window.BCE.certIdx(l); const f = await window.BCE.certDoc(l, idx, { name:'Tiaan van Tonder', signature:'' }); const buf = new Uint8Array(await f.blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return [idx.length, btoa(s)]; }, nl);
  const np = path.join(OUT, 'new-certs.pdf'); fs.writeFileSync(np, Buffer.from(nb[1], 'base64')); const nt = execFileSync('pdftotext', ['-layout', np, '-']).toString();
  check('two new certificates (shackle and chain block), both inspection certificates', nb[0] === 2 && (nt.match(/INSPECTION CERTIFICATE/g) || []).length === 2 && /CB-09/.test(nt) && /SH-09/.test(nt) && !/LOAD TEST CERTIFICATE/.test(nt), String(nb[0]));
  if (process.env.SHOT_DIR) execFileSync('pdftoppm', ['-png', '-r', '60', '-f', '1', '-l', '2', np, path.join(SHOTS, 'new-cert')]);
  check('phone: no page errors', !errs.length, errs.join(' | '));
  // push to the cloud and let Admin build the client's inventory and the certificates
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(1500);
  // the inventory list of this job: the unsafe and not-found lists fit in the free space under the list – one page
  { const ib = await p.evaluate(async l => { const f = await window.BCE.listDoc(l); const buf = new Uint8Array(await f.blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, fin);
    const ip = path.join(OUT, 'inv.pdf'); fs.writeFileSync(ip, Buffer.from(ib, 'base64')); const pages = +(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [ip]).toString()) || [])[1], it = execFileSync('pdftotext', ['-layout', ip, '-']).toString();
    const pg = it.split('\f'); check('inventory PDF: the list page stays clean; UNSAFE ITEMS and NOT FOUND together on the next page', pages === 2 && !/UNSAFE ITEMS/.test(pg[0]) && /UNSAFE ITEMS/.test(pg[1]) && /NOT FOUND/.test(pg[1]) && /their certificate says NOT FOUND AT TIME OF INSPECTION/.test(it), pages + ' page(s)');
    if (process.env.SHOT_DIR) execFileSync('pdftoppm', ['-png', '-r', '70', ip, path.join(SHOTS, 'inv')]); }
  // a job finished on an older app version: the not-found web sling has no line on the phone – Admin still gives it one
  { const k = Object.keys(DB).find(x => /items\/eq-.*_7100$/.test(x)); check('(test set-up: the job is in the cloud)', !!k); if (k) DB[k].rows.forEach(r => { if (r.serial === 'WS-02') delete r.sign; }); }
  const ctx2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx2, DB); await ctx2.route(/fonts\.g/, r => r.abort());
  const a = await ctx2.newPage(); const aerr = []; a.on('pageerror', e => aerr.push(String(e))); a.on('dialog', d => { console.log('dialog:', d.message().slice(0, 200)); d.dismiss(); });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500);
  await a.selectOption('#per', 'all').catch(() => {}); await a.waitForTimeout(600); await a.click('text=Open all days').catch(() => {}); await a.waitForTimeout(400);
  const jl = await a.innerText('main');
  if (process.env.SHOT_DIR) { await a.click('[data-edit="J-7100"]').catch(() => {}); await a.waitForTimeout(800); const f = a.locator('#edTask'); if (await f.count()) { await f.scrollIntoViewIfNeeded(); await a.evaluate(() => window.scrollBy(0, -250)); }
    await a.screenshot({ path:SHOTS + '/a1-jobform.png' }); await a.click('#edCancel').catch(() => {}); await a.goto(B + 'admin/'); await a.waitForTimeout(3000); } check('Admin job list shows "sign existing" on the inspection', /Inspection · ✍ sign existing/.test(jl));
  // client inventories
  await a.click('[data-tab="clients"]').catch(() => {}); await a.waitForTimeout(500);
  const rb = a.locator('#regRefresh'); if (await rb.count()) { await rb.click(); }
  await a.waitForTimeout(6000);
  const cl = a.locator('[data-regc]').first(); if (await cl.count()) { await cl.click(); await a.waitForTimeout(800); }
  const ct = await a.innerText('main');
  check('client inventory: chain block shows its certificate and the line signed', /C7001\/1 · load test .*01 Dec 2026/.test(ct) && /THOROUGH INSPECTION signed .*07 Dec 2026 · Tiaan/.test(ct), ct.slice(0, 0));
  check('client inventory: web sling shows 1ST INSPECTION signed', /1ST INSPECTION signed/.test(ct));
  check('client inventory: WS-02 shows 1ST INSPECTION signed: not found', /1ST INSPECTION signed: not found/.test(ct));
  check('client inventory: new chain block has its inspection certificate and "To be load tested"', /C7100\/\d · inspection .*07 Dec 2026\s*\n?\s*⚠ To be load tested/.test(ct), (ct.match(/C7100.*\n.*/g) || []).join(' | '));
  await a.screenshot({ path:SHOTS + '/so-admin-clients.png', fullPage:true });
  // the items' current certificates, straight from the client's inventory
  { const one = a.locator('tr:has-text("CB-01") [data-regcert]').first();
    const [d1] = await Promise.all([a.waitForEvent('download', { timeout:40000 }).catch(() => null), one.click().catch(e => console.log('no cert button', e.message))]);
    if (d1) { const fp = path.join(OUT, 'one.pdf'); await d1.saveAs(fp); const tx = execFileSync('pdftotext', ['-layout', fp, '-']).toString();
      check('client inventory: 📄 Cert on the chain block gives its certificate C7001/… with the THOROUGH INSPECTION line signed', (tx.match(/CERTIFICATE No/g) || []).length === 1 && /C7001\/\d/.test(tx) && /THOROUGH INSPECTION\s+DATE\s+07\/12\/2026\s+NAME\s+T VAN TONDER/.test(tx), d1.suggestedFilename()); }
    else check('client inventory: 📄 Cert downloads the certificate', false);
    const [d2] = await Promise.all([a.waitForEvent('download', { timeout:60000 }).catch(() => null), a.click('#regCerts').catch(e => console.log('no all button', e.message))]);
    if (d2) { const fp = path.join(OUT, 'all.pdf'); await d2.saveAs(fp); const tx = execFileSync('pdftotext', ['-layout', fp, '-']).toString(), n = (tx.match(/CERTIFICATE No/g) || []).length;
      check('client inventory: 📄 Current certificates gives every item\'s newest certificate (old job and the new items\' new ones) in one PDF', n >= 6 && /C7001\//.test(tx) && /C7100\//.test(tx) && /NOT FOUND AT TIME OF INSPECTION/.test(tx), n + ' certificates, ' + d2.suggestedFilename()); }
    else check('client inventory: 📄 Current certificates downloads', false); }
  // the load test job's certificates, as Admin makes them: the lines are filled in
  await a.click('[data-tab="jobs"]').catch(() => {}); await a.waitForTimeout(800);
  await a.selectOption('#per', 'all').catch(() => {}); await a.waitForTimeout(600);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(800);
  await a.screenshot({ path:SHOTS + '/so-admin-jobs.png', fullPage:true });
  const btn = a.locator('tr[data-dayrow="2026-12-01"] button', { hasText:/Certificates/ }).first();
    const [dl] = await Promise.all([a.waitForEvent('download', { timeout:40000 }).catch(() => null), btn.click().catch(e => console.log('no button', e.message))]);
  if (dl) { const fp = path.join(OUT, 'certs.pdf'); await dl.saveAs(fp); const tx = execFileSync('pdftotext', ['-layout', fp, '-']).toString();
    fs.writeFileSync(path.join(OUT, 'certs.txt'), tx);
    check('load test certificate: the THOROUGH INSPECTION line has date, name, job 7100 and SAFE', /THOROUGH INSPECTION\s+DATE\s+07\/12\/2026\s+NAME\s+T VAN TONDER/.test(tx) && /JOB NO\s+7100\s+REMARKS\s+SAFE FOR USE/.test(tx), '');
    check('lever hoist certificate: UNSAFE FOR USE – PAWL WORN on its line', /REMARKS\s+UNSAFE FOR USE – PAWL WORN/.test(tx));
    check('web sling WS-02: NOT FOUND AT TIME OF INSPECTION on its 1ST INSPECTION line', /REMARKS\s+NOT FOUND AT TIME OF INSPECTION/.test(tx));
    // the watermark is faint red text across the page: count its pixels on each page
    const pages = tx.split('\f'), shn = pages.findIndex(pg => /SH-01/.test(pg));
    const redPx = n => { const ppm = execFileSync('pdftoppm', ['-r', '30', '-f', String(n), '-l', String(n), fp]); let i = 0, f = 0; const tok = () => { while (/\s/.test(String.fromCharCode(ppm[i]))) i++; let t = ''; while (!/\s/.test(String.fromCharCode(ppm[i]))) t += String.fromCharCode(ppm[i++]); return t; };
      tok(); const w = +tok(), h = +tok(); tok(); i++; for (let k = 0; k < w * h; k++) { const r = ppm[i + 3 * k], g = ppm[i + 3 * k + 1], b = ppm[i + 3 * k + 2]; if (r > 235 && g > 170 && g < 225 && b > 170 && b < 225) f++; } return f; };
    const reds = pages.slice(0, -1).map((pg, n) => redPx(n + 1));
    check('shackle SH-01 found unsafe (can\'t be repaired): its certificate gets the CONDEMNED watermark, UNSAFE FOR USE – BENT PIN on the line', shn >= 0 && reds[shn] > 800 && /UNSAFE FOR USE – BENT PIN/.test(pages[shn]), JSON.stringify(reds));
    check('the other certificates have no watermark (the lever hoist can be repaired)', reds.every((v, n) => n === shn || v < 200));
    check('web sling certificate: 1ST INSPECTION line filled', /1ST INSPECTION\s+DATE\s+07\/12\/2026/.test(tx));
    const imgs = execFileSync('pdfimages', ['-list', fp]).toString().split('\n').length;
    check('signatures on the lines (more images than the certificates alone)', imgs > 8, String(imgs));
    execFileSync('pdftoppm', ['-png', '-r', '60', '-f', '1', '-l', '1', fp, path.join(SHOTS, 'so-cert')]);
  } else { await a.screenshot({ path:SHOTS + '/so-after.png' }); console.log('toast:', await a.evaluate(() => [...document.querySelectorAll('.toast,[role=status]')].map(x => x.textContent).join(' | '))); check('Certificates button downloads the load test job\'s certificates', false); }
  check('Admin: no page errors', !aerr.length, aerr.join(' | '));
  console.log('files in ' + OUT);
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
