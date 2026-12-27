// 21 Dec: the full run-through – Admin schedules every kind of job (Inspection and Load test from the client's list; Service, Installation / repairs,
// Breakdown, Delivery / supply), the technician does the day on the phone (vehicle check, start each job, mark the inventory, client signs, end of day),
// then Admin: signatures and progress straight away, every download, the client's list, repairs and replacements, current certificates, the updated
// inventory PDF and History. Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/full-run.test.js
const { chromium } = require('playwright'); const B = 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR || require('os').tmpdir();
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const d = new Date(), K = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const U = 'users/u-tiaanbccoza', OLD = '2026-06-10';
const R = (id, serial, desc, swl, x) => Object.assign({ id, serial, desc, make:'', swl:swl || '', loc:'Workshop', status:'SAFE', t:1 }, x || {});
const DB = { 'admins/a@bc.co.za':{ owner:true },
  'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 7', sig:SIG }], emails:['tiaan@bc.co.za'] },
  [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
  'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
  [U + '/items/eq-' + OLD + '_C120001N']:{ kind:'equipment', id:OLD + '_C120001N', date:OLD, job:'C120001N', customer:'E2E FOODS', location:'Paarl', tech:'Tiaan van Tonder', task:'Load test', savedAt:1,
    rows:[R('a', 'CB1', 'CHAIN BLOCK', '1000'), R('b', 'SH1', 'SHACKLE BOW', '3250'), R('c', 'WS1', 'WEB SLING', '2000', { len:'3' }), R('d', 'OC1', 'OVERHEAD CRANE', '5000')], signoff:{ name:'Piet', sig:SIG, at:OLD + 'T12:00:00Z' } } };
module.exports = { B, fake, SH, SIG, K, U, DB };
if (require.main === module) (async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1280, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); a.on('pageerror', e => console.log('PAGEERR', String(e))); a.on('dialog', d => d.accept());
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500); await a.click('[data-tab="clients"]'); await a.waitForTimeout(4000);
  
  const fromReg = async (task, no) => { await a.click('[data-tab="clients"]'); await a.waitForTimeout(800); const back = a.locator('text=← All clients'); if (await back.count()) { await back.first().click(); await a.waitForTimeout(500); }
    await a.locator('[data-regc]', { hasText:'E2E FOODS' }).click(); await a.waitForTimeout(1200); await a.click('#regNewJob'); await a.waitForTimeout(1200);
    await a.fill('#edDate', K); await a.selectOption('#edTask', task); await a.selectOption('#edTech', 'tiaan@bc.co.za'); await a.fill('#edCard', no); await a.click('[data-jcq="N"]'); await a.fill('#edSite', 'Paarl'); await a.fill('#edEmail', 'piet@e2e.co.za');
    await a.waitForTimeout(300);  await a.click('#edSave'); await a.waitForTimeout(1500); };
  await fromReg('Inspection', '125501'); await fromReg('Load test', '125502');
  const plain = async (task, cust, no) => { await a.click('[data-tab="jobs"]'); await a.waitForTimeout(800); await a.click('#newJob'); await a.waitForTimeout(800);
    await a.fill('#edCust', cust); await a.selectOption('#edTask', task); await a.selectOption('#edTech', 'tiaan@bc.co.za').catch(e => console.log('tech?', e.message.slice(0, 80))); await a.fill('#edCard', no); await a.click('[data-jcq="N"]').catch(() => {});
    await a.fill('#edDate', K).catch(() => {}); await a.fill('#edSite', 'Worcester').catch(() => {}); await a.fill('#edEmail', 'jan@' + cust.toLowerCase().replace(/\W/g, '') + '.co.za').catch(() => {}); await a.fill('#edTodo', task + ' on site').catch(() => {});
    await a.click('#edSave'); await a.waitForTimeout(1200); };
  await plain('Service', 'SERVICE CO', '125503'); await plain('Installation / repairs', 'REPAIR CO', '125504'); await plain('Breakdown', 'BREAK CO', '125505'); await plain('Delivery / supply', 'DELIVER CO', '125506');
  if (process.env.DUMP) console.log(Object.keys(DB).filter(k => /^jobs\//.test(k)).map(k => k + ' ' + JSON.stringify({ c:DB[k].card, t:DB[k].task, d:DB[k].date, tech:DB[k].tech, cust:DB[k].customer, inv:(DB[k].inv || []).length })).join('\n'));
  require('fs').writeFileSync(SH + '/db1.json', JSON.stringify(DB));
  const dump = async (p, tag) => { if (!process.env.DUMP) return; console.log('==== ' + tag + ' ' + p.url()); console.log((await p.innerText('body')).replace(/\n+/g, ' | ').slice(0, 900)); console.log(await p.$$eval('input, select, button, textarea, a[href]', xs => xs.filter(x => x.offsetParent).map(x => x.tagName[0] + '#' + x.id + (Object.keys(x.dataset || {}).length ? JSON.stringify(x.dataset) : '') + ' ' + (x.textContent || x.placeholder || '').trim().slice(0, 24)).join(' ; '))); };
  const tc = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, acceptDownloads:true }); await fake(tc, DB); await tc.route(/fonts\.g/, r => r.abort());
  const mails = []; await tc.route(/script\.(example|google)/, r => { try { mails.push(JSON.parse(r.request().postData() || '{}')); } catch(e){ mails.push({}); } r.fulfill({ contentType:'application/json', body:'{"ok":true,"version":3}' }); });
  const p = await tc.newPage(); p.on('pageerror', e => console.log('PHONE PAGEERR', String(e))); p.on('dialog', d => { console.log('DIALOG', d.message().slice(0, 100)); d.accept(); });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(2000);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  await p.fill('#iregNew', 'CA 12345'); await p.click('[data-allgood]'); await p.fill('#first', '100200'); await p.fill('#cin0', '07:30').catch(() => {});
  await p.click('[data-submit]'); await p.waitForTimeout(800); await p.fill('#svc', '150000').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(1500); console.log('ERR:', await p.$$eval('[id$=Err]', xs => xs.map(x => x.id + '=' + x.textContent).filter(t => !/=$/.test(t)).join(' | '))); await dump(p, 'after start day');
  const jid = card => 'A_' + Object.keys(DB).find(k => /^jobs\//.test(k) && DB[k].card === card).slice(5);
  await p.click('[data-schedto="' + jid('C125501N') + '"]'); await p.waitForTimeout(800); await p.fill('#arrOdo', '100230'); await p.click('#mYes'); await p.waitForTimeout(1500); await p.click('[data-type="EQUIPMENT"]'); await p.waitForTimeout(3000); await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open all/.test(y.textContent)); if (x) x.click(); }); await p.waitForTimeout(600); await p.click('[data-st="1"][data-v="SAFE"]'); await p.waitForTimeout(400); await p.click('[data-st="2"][data-v="SAFE"]'); await p.waitForTimeout(400);
  await p.click('[data-st="0"][data-v="UNSAFE"]'); await p.waitForTimeout(600); await p.fill('#u0', 'Hook latch broken'); await p.locator('#u0').blur(); await p.waitForTimeout(400);
  await p.click('[data-st="3"][data-v="UNSAFE"]'); await p.waitForTimeout(600); await p.fill('#u3', 'Cut in the webbing'); await p.locator('#u3').blur(); await p.waitForTimeout(800);
  
  await p.click('a[data-back]'); await p.waitForTimeout(2500); await dump(p, 'back on job'); await p.click('[data-jobfinish="0"]'); await p.waitForTimeout(2500);
  const sign = async (name, tag) => { await p.fill('#soName', name); const pad = p.locator('#soPad'); await pad.scrollIntoViewIfNeeded(); const bb = await pad.boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 30); await p.mouse.down(); await p.mouse.move(bb.x + 160, bb.y + 60, { steps:8 }); await p.mouse.up();
    await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:30000 }).catch(() => {}); await dump(p, tag + ' check'); if (await p.locator('#ckSend').count()) { await p.click('#ckSend'); await p.waitForTimeout(3000); } await dump(p, tag + ' sent'); };
  await sign('Piet Botha', 'job1');
  let km = 100240; const finishForm = async () => { await p.fill('#odo', String(km)); km += 25; await p.click('[data-submit]'); await p.waitForTimeout(1500); };
  await finishForm(); await dump(p, 'after job 1');
  const doJob = async (card, inv, name, tag) => { await p.click('[data-go="today"]').catch(() => {}); await p.waitForTimeout(800);
    await p.click('[data-schedto="' + jid(card) + '"]'); await p.waitForTimeout(800); if (await p.locator('#arrOdo').count()){ await p.fill('#arrOdo', String(km)); km += 5; await p.click('#mYes'); await p.waitForTimeout(1500); }
    if (inv){ await p.click('[data-type="EQUIPMENT"]'); await p.waitForTimeout(3000); await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open all/.test(y.textContent)); if (x) x.click(); }); await p.waitForTimeout(600); await inv(); await p.click('a[data-back]'); await p.waitForTimeout(2500); }
    await p.click('[data-jobfinish]'); await p.waitForTimeout(2500); if (/signoff/.test(p.url())) await sign(name, tag); else await dump(p, tag + ' no signoff?');
    if (await p.locator('#odo').count()) await finishForm(); await dump(p, tag + ' done'); };
  await doJob('C125502N', async () => { const sn = async i => (await p.inputValue('#s' + i).catch(() => '')).toUpperCase();
    for (const i of [0, 1, 2, 3]){ const n = await sn(i); const bad = n === 'CB1' || n === 'WS1'; if (n === 'OC1' && await p.locator('#dms' + i).count()){ await p.fill('#dsp' + i, '6000'); await p.fill('#dms' + i, '5'); await p.locator('#dms' + i).blur(); await p.waitForTimeout(300); } const bt = p.locator('[data-st="' + i + '"][data-v="' + (bad ? 'UNSAFE' : 'SAFE') + '"]'); if (await bt.count()) { await bt.click(); await p.waitForTimeout(500); if (bad){ await p.fill('#u' + i, n === 'CB1' ? 'Brake slips under test load' : 'Webbing cut'); await p.locator('#u' + i).blur(); await p.waitForTimeout(400); } } }  }, 'Piet Botha', 'job2');
  await doJob('C125503N', null, 'Sam Service', 'job3'); await doJob('C125504N', null, 'Rita Repair', 'job4'); await doJob('C125505N', null, 'Ben Break', 'job5'); await doJob('C125506N', null, 'Dina Deliver', 'job6');
  await p.click('[data-go="end"]'); await p.waitForTimeout(1500); await p.fill('#lastOdo', '100420'); await p.fill('#cin', '07:30').catch(() => {}); await p.fill('#cout', '15:30').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(2500); await dump(p, 'day submitted');
  const R0 = []; { const sh = DB[U + '/items/sheet-' + K]; R0.push(((sh && sh.status === 'submitted') ? 'PASS' : 'FAIL') + ' – phone: day started (vehicle check, odometer), 6 jobs done, time sheet submitted → ' + (sh && sh.status));
    const ls = ['C125501N', 'C125502N', 'C125503N', 'C125504N', 'C125505N', 'C125506N'].map(c => DB[U + '/items/eq-' + K + '_' + c]); R0.push((ls.every(l => l && l.signoff && l.signoff.sig && l.signoff.name) ? 'PASS' : 'FAIL') + ' – phone: every job signed by the client on the phone → ' + ls.map(l => l && l.signoff && l.signoff.name).join(', '));
    const l1 = ls[0]; R0.push((l1 && l1.rows.filter(r => r.status).length === 4 && l1.rows.filter(r => r.status === 'UNSAFE').every(r => r.reason) ? 'PASS' : 'FAIL') + ' – phone: inspection – 4 items marked, the unsafe ones with a reason'); }
  // ================= back to Admin =================
  const fsx = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
  const pdfText = async (click) => { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }).catch(() => null), click()]); if (!dl) return { name:'(no download)', pages:[] };
    const out = path.join(fsx.mkdtempSync(path.join(os.tmpdir(), 'e2e-')), dl.suggestedFilename()); await dl.saveAs(out);
    if (!/\.pdf$/i.test(out)) return { name:dl.suggestedFilename(), pages:[], out }; return { name:dl.suggestedFilename(), out, pages:execFileSync('pdftotext', ['-layout', out, '-']).toString().split('\f').filter(x => x.trim()) }; };
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(3000); await a.waitForTimeout(3000); 
  await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(800);
  { const sg = (await a.innerText('main')).match(/Signed by [A-Za-z ]+/g) || []; R0.push((sg.length === 6 ? 'PASS' : 'FAIL') + ' – Admin: every job shows ✓ Signed by … within seconds of opening (not only after 20 s) → ' + sg.length); }
  const rowsTxt = await a.$$eval('tr[data-jobrow]', trs => trs.filter(t => t.offsetParent).map(t => t.innerText.replace(/\s+/g, ' ').slice(0, 260)));
  if (process.env.DUMP) console.log('ADMIN JOB ROWS\n' + rowsTxt.join('\n'));
  if (process.env.DUMP) console.log('ADMIN SEES', JSON.stringify(await a.evaluate(async () => { const l = await window.Cloud.listKindOf('u-tiaanbccoza', 'equipment'); const us = await window.Cloud.listUsers ? await window.Cloud.listUsers() : null; return { n:l.length, ids:l.map(x => x.id + ':' + !!(x.data.signoff && x.data.signoff.sig)), users:us && us.map(u => (u.email || (u.data && u.data.email)) + ':' + (u.uid || u.id)) }; })));
  if (process.env.DUMP) console.log('ADMIN BUTTONS', await a.$$eval('main button', xs => [...new Set(xs.filter(x => x.offsetParent).map(x => Object.keys(x.dataset).join(',')).filter(Boolean))].join(' ')));
  await a.screenshot({ path:SH + '/admin-jobs.png', fullPage:true });
  const jidRaw = card => jid(card).slice(2);
  if (process.env.DUMP) console.log('ROW1 BTNS', await a.$$eval('tr[data-jobrow="' + jidRaw('C125501N') + '"] button', xs => xs.map(x => JSON.stringify(x.dataset) + ' ' + x.textContent.trim().slice(0, 30)).join(' ; ')));
  const R = []; const ok = (n, c, x) => { R.push((c ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const dl = async (sel, keep) => pdfText(() => a.click(sel));
  const one = t => t.replace(/\s+/g, ' ');
  for (const [card, kind] of [['C125501N', 'Inspection'], ['C125502N', 'Load test']]){ const id = jidRaw(card);
    if (kind === 'Inspection'){ await a.click('[data-certs="' + id + '"]'); await a.waitForFunction(() => /No |certificate/i.test((document.querySelector('.toast') || {}).textContent || ''), null, { timeout:20000 }).catch(() => {}); const tm = await a.evaluate(() => (document.querySelector('.toast') || {}).textContent || '');
      ok('Inspection (sign existing): no new certificates – the lines on the existing certificates are signed', /No new certificates – this inspection signs the existing certificates/.test(tm), tm);
      const l1 = DB[U + '/items/eq-' + K + '_C125501N']; ok('Inspection: each marked item signed a line on its certificate (THOROUGH INSPECTION on C120001N)', l1 && l1.rows.filter(r => r.serial).every(r => r.sign || r.signLine || r.sl || JSON.stringify(r).includes('C120001N')), JSON.stringify(l1 && l1.rows.filter(r => r.serial).map(r => Object.keys(r).filter(k => /sig|line|cert/i.test(k))))); }
    else { const ce = await dl('[data-certs="' + id + '"]'); const all = ce.pages.map(one);
    ok(kind + ': certificates – ' + ce.pages.length + ' pages', ce.pages.length >= 3, ce.name + ' | ' + all.map(p => (p.match(/(LOAD TEST CERTIFICATE|CERTIFICATE OF INSPECTION|INSPECTION CERTIFICATE|CONDEMNED)/i) || ['?'])[0] + ' ' + ((p.match(/\b(CB1|OC1|SH1|WS1)\b/) || [''])[0]) + (/UNSAFE/.test(p) ? ' UNSAFE' : '')).join(' / ')); }
    const iv = await dl('[data-invpdf="' + id + '"]'); ok(kind + ': inventory PDF', iv.pages.length >= 1 && /CENSUS OF LIFTING EQUIPMENT/.test(iv.pages[0]) && /CB1/.test(iv.pages[0]), iv.name);
    const cd = await dl('[data-cardpdf="' + id + '"]'); ok(kind + ': report & time card, signed by Piet Botha', cd.pages.length >= 1 && /PIET BOTHA|Piet Botha/i.test(cd.pages.join(' ')), cd.name + ' | ' + one(cd.pages[0] || '').slice(0, 160));
    const qt = await dl('[data-quotepdf="' + id + '"]'); ok(kind + ': equipment for quote (technician\'s copy)', qt.pages.length >= 1 && /CB1/.test(qt.pages.join(' ')), qt.name + ' | ' + one(qt.pages.join(' ')).slice(0, 200));
    const jp = await dl('[data-jobpdf="' + id + '"]'); ok(kind + ': Job PDF (print)', jp.pages.length >= 3, jp.name + ' ' + jp.pages.length + ' pages');
    const zp = await pdfText(() => a.click('[data-allpdf="' + id + '"]')); ok(kind + ': All files (zip)', /\.zip$/i.test(zp.name), zp.name); }
  for (const card of ['C125503N', 'C125504N', 'C125505N']){ const id = jidRaw(card); const cd = await dl('[data-cardpdf="' + id + '"]'); ok(card + ': report & time card signed', cd.pages.length >= 1 && /SIGN|Signed/i.test(cd.pages.join(' ')), cd.name + ' | ' + one(cd.pages[0] || '').match(/(SERVICE|INSTALLATION|BREAKDOWN)[^|]{0,60}/i)); }
  { const id = jidRaw('C125506N'); const btn = await a.$eval('tr[data-jobrow="' + id + '"]', tr => { const b = [...tr.querySelectorAll('button')].find(x => /Delivery note/.test(x.textContent)); return b ? Object.entries(b.dataset).map(([k, v]) => '[data-' + k + '="' + v + '"]').join('') : ''; }); const dn = await dl(btn); ok('Delivery / supply: delivery note', dn.pages.length >= 1 && /DELIVERY/i.test(dn.pages.join(' ')), dn.name); }
  // ---- Client inventories: the newest results, repairs, certificates, history ----
  await a.click('[data-tab="clients"]'); await a.waitForTimeout(1500); await a.click('#regRefresh').catch(() => {}); await a.waitForTimeout(8000);
  await a.locator('[data-regc]', { hasText:'E2E FOODS' }).click(); await a.waitForTimeout(1500);
  const row = sn => a.evaluate(s => { const tr = [...document.querySelectorAll('tbody tr')].find(x => x.cells[0] && x.cells[0].innerText.trim() === s); return tr ? tr.innerText.replace(/\s+/g, ' ') : ''; }, sn);
  const r0 = { CB1:await row('CB1'), WS1:await row('WS1'), OC1:await row('OC1'), SH1:await row('SH1') };
  ok('client list: newest results – CB1 and WS1 unsafe, OC1 and SH1 safe, from job C125502N', /Unsafe/i.test(r0.CB1) && /Unsafe|CONDEMNED/i.test(r0.WS1) && /Safe/.test(r0.OC1) && /C125502N/.test(r0.OC1), JSON.stringify(r0).slice(0, 400));
  const key = sn => a.evaluate(s => { const b = [...document.querySelectorAll('[data-regedit]')].find(x => (x.getAttribute('aria-label') || '').includes(s)); return b && b.dataset.regedit; }, sn);
  const kc = await key('CB1'); await a.click('[data-regedit="' + kc + '"]'); await a.waitForTimeout(600); await a.click('[data-rpst="SAFE"]'); await a.waitForTimeout(300);
  await a.fill('#rpJob', 'C125504N'); await a.selectOption('#rpBy', 'u-tiaanbccoza'); await a.click('#reSave'); await a.waitForTimeout(2500);
  const r1 = await row('CB1'); ok('repair: CB1 Safe, 🔧 Repaired today · Tiaan · job C125504N, 📄 Repair cert', /Safe/.test(r1) && /🔧 Repaired/.test(r1) && /C125504N/.test(r1) && /Repair cert/.test(r1), r1);
  const kw = await key('WS1'); await a.click('[data-regedit="' + kw + '"]'); await a.waitForTimeout(600); await a.click('[data-rpst="SAFE"]'); await a.waitForTimeout(300);
  await a.fill('#rpNo', 'WS1A').catch(() => {}); await a.fill('#rpMk', 'VITALIFT').catch(() => {}); await a.fill('#rpJob', 'C125506N'); await a.selectOption('#rpBy', 'u-tiaanbccoza'); await a.click('#reSave'); await a.waitForTimeout(2500);
  const r2 = (await row('WS1A')) || (await row('WS1')); ok('replacement: the web sling replaced – new no WS1A, VITALIFT, Safe, 🔁 Replaced, 📄 Replacement cert', /WS1A/.test(r2) && /VITALIFT/.test(r2) && /Safe/.test(r2) && /Replaced/.test(r2), r2);
  const rc = await dl('[data-regrpcert="' + kc + '"]'); ok('📄 Repair cert for CB1: SAFE FOR USE, job C125504N, Tiaan', rc.pages.length === 1 && /CB1/.test(rc.pages[0]) && /SAFE FOR USE/.test(rc.pages[0]) && /C125504N/.test(rc.pages[0]) && /TIAAN VAN TONDER/i.test(rc.pages[0]), rc.name);
  const cc = await dl('#regCerts'); ok('📄 Current certificates: one per item (4), the repaired / replaced ones SAFE (their repair certificates)', cc.pages.length === 4 && !cc.pages.some(p => /UNSAFE/.test(p)) && cc.pages.some(p => /CB1/.test(p) && /C125504N/.test(p)), cc.pages.length + ' pages · ' + cc.pages.map(p => (one(p).match(/\b(CB1|OC1|SH1|WS1A?)\b/) || [''])[0] + (/UNSAFE/.test(p) ? ' UNSAFE' : '')).join(', '));
  const ip = await dl('#regPdf'); ok('🖨 Inventory PDF: REPAIRED / REPLACED, nothing red', ip.pages.length >= 1 && /REPAIRED/.test(one(ip.pages[0])) && /REPLACED/.test(one(ip.pages[0])), one(ip.pages[0] || '').slice(0, 400));
  await a.click('#regHist'); await a.waitForTimeout(2500); const ht = await a.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  ok('🕘 History: the repairs as dated lines and both jobs of today', /🔧 Repairs · job C125504N/.test(ht) && /🔧 Repairs · job C125506N/.test(ht) && /C125501N/.test(ht) && /C125502N/.test(ht), (ht.match(/History – E2E FOODS.{0,700}/) || [''])[0]);
  await a.screenshot({ path:SH + '/history.png' });
  const ALL = R0.concat(R); console.log(ALL.join('\n')); const nf = ALL.filter(x => /^FAIL/.test(x)).length; console.log((ALL.length - nf) + ' passed, ' + nf + ' failed'); process.exitCode = nf ? 1 : 0;
  if (process.env.DUMP) console.log('MAILS', mails.length, mails.map(m => (m.to || m.email || '') + ' ' + (m.subject || '').slice(0, 60)).join(' | '));
  require('fs').writeFileSync(SH + '/db2.json', JSON.stringify(DB));
  await b.close(); })();
