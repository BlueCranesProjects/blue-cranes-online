// 17 Dec: the whole Standard names table is editable (name, group, words, Use, ↺) and Certificates per group picks load test or
// inspection certificates for a group. Run: node tests/browser/std-edit.test.js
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
    'settings/descNames':{ custom:[{ name:'GEARBOX LIFTER', also:['gearbox lifter', 'gb lifter'] }], extra:{ 'WINCH':['capstan'] }, learned:{} },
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
  // ---- Settings → Descriptions ----
  await a.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await a.waitForTimeout(800); await a.click('[data-tab="descs"]'); await a.waitForTimeout(1500);
  { const order = await a.$$eval('section.dsf h2', h => h.map(x => x.textContent.replace(/[▾▸]/g, '').trim()));
    check('boxes in order: own names, groups, certificates per group under each other', order.join('|') === 'Standard descriptions|Your own names|Groups|Certificates per group|Manufacturers|Learned from your fixes|Standard names', order.join('|'));
    await a.click('section.dsf[data-dsf="Standard names"] h2'); await a.waitForTimeout(200);
    const folded = await a.locator('[data-dsn="LOAD BEAM, CRAWL"]').isHidden(); await a.click('section.dsf[data-dsf="Standard names"] h2'); await a.waitForTimeout(200);
    check('tap a heading folds the box, tap again opens it', folded && await a.locator('[data-dsn="LOAD BEAM, CRAWL"]').isVisible());
    await a.click('section.dsf[data-dsf="Learned from your fixes"] h2'); await a.waitForTimeout(200); await a.reload(); await a.waitForTimeout(4000);
    await a.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await a.waitForTimeout(800); await a.click('[data-tab="descs"]'); await a.waitForTimeout(1500);
    check('a folded box stays folded after reopening Admin', await a.getAttribute('section.dsf[data-dsf="Learned from your fixes"] h2', 'aria-expanded') === 'false');
    if (SH){ await a.screenshot({ path:SH + '/fold.png', fullPage:false }); } }
  check('own names pull through: a row in Standard names (marked own), its group in Groups and in Certificates per group',
    await a.locator('section[data-dsf="Standard names"] [data-dcn="0"]').count() === 1 && await a.inputValue('section[data-dsf="Standard names"] [data-dca="0"]') === 'gearbox lifter, gb lifter'
    && await a.locator('[data-dgn="Gearbox lifter"]').count() === 1 && await a.locator('[data-dck="Gearbox lifter"]').count() === 1 && await a.evaluate(() => BC.stdGroupOf('GEARBOX LIFTER', { custom:[{ name:'GEARBOX LIFTER' }] })) === 'Gearbox lifter');
  check('every standard row has Use, Name, Group and Words to change', await a.locator('[data-dsn]').count() > 40 && await a.locator('[data-dsg]').count() === await a.locator('[data-dsn]').count() && await a.locator('[data-dsw]').count() === await a.locator('[data-dsn]').count() && await a.locator('[data-dso]').count() === await a.locator('[data-dsn]').count());
  const w = await a.inputValue('[data-dsw="ELECTRIC CHAIN HOIST"]'), wm = await a.inputValue('[data-dsw="MAN CAGE"]'), ww = await a.inputValue('[data-dsw="WINCH"]');
  check('words read plainly (no code), the old extra words included', w === 'electric * hoist, hoist * electric, elec * hoist' && /personnel cage, personnel basket/.test(wm) && ww === 'winch, capstan', [w, wm, ww].join(' | '));
  await a.fill('[data-dsn="LOAD BEAM, CRAWL"]', 'runway beam'); await a.dispatchEvent('[data-dsn="LOAD BEAM, CRAWL"]', 'input');
  await a.selectOption('[data-dsg="LOAD BEAM, CRAWL"]', 'Load beams & spreaders');
  await a.fill('[data-dsw="JIB CRANE"]', 'jib, swing crane'); await a.dispatchEvent('[data-dsw="JIB CRANE"]', 'input');
  await a.uncheck('[data-dso="DAVIT"]'); await a.waitForTimeout(300);
  check('a changed row gets ↺', await a.locator('[data-dsr="LOAD BEAM, CRAWL"]').count() === 1 && await a.locator('[data-dsr="DAVIT"]').count() === 1 && await a.locator('[data-dsr="SHACKLE"]').count() === 0);
  check('Certificates per group: a choice per group, forklifts and stackers included', await a.locator('[data-dck]').count() > 25 && await a.locator('[data-dck="Forklifts & stackers"]').count() === 1);
  await a.selectOption('[data-dck="Shackles"]', 'lt'); await a.selectOption('[data-dck="Load beams & spreaders"]', 'lt'); await a.selectOption('[data-dck="Cranes & gantries"]', 'insp'); await a.selectOption('[data-dck="Forklifts & stackers"]', 'insp');
  if (SH){ await a.locator('[data-dsn="LOAD BEAM, CRAWL"]').scrollIntoViewIfNeeded(); await a.screenshot({ path:SH + '/std-table.png' }); await a.locator('[data-dck="Shackles"]').scrollIntoViewIfNeeded(); await a.screenshot({ path:SH + '/std-certs.png' }); }
  // ✕ removes a standard name; ↺ brings it back
  await a.click('[data-dsdel="TIRFOR"]'); await a.waitForTimeout(300);
  if (SH){ await a.locator('[data-dsback="TIRFOR"]').scrollIntoViewIfNeeded(); await a.screenshot({ path:SH + '/removed.png' }); }
  check('✕ removes TIRFOR from the table; listed under it to bring back', await a.locator('[data-dsn="TIRFOR"]').count() === 0 && await a.locator('[data-dsback="TIRFOR"]').count() === 1);
  await a.click('[data-dsdel="WINCH"]'); await a.waitForTimeout(200); await a.click('[data-dsback="WINCH"]'); await a.waitForTimeout(200);
  check('↺ brings WINCH back', await a.locator('[data-dsn="WINCH"]').count() === 1 && await a.locator('[data-dsback="WINCH"]').count() === 0);
  // own groups: + Add group, then pick it for a name; it shows in Certificates per group too
  await a.fill('#dgNew', 'Gearbox jacks'); await a.click('#dgAdd'); await a.waitForTimeout(300);
  check('+ Add group: in every Group list and in Certificates per group', await a.locator('[data-dsg="ENGINE CRANE"] option[value="Gearbox jacks"]').count() === 1 && await a.locator('[data-dck="Gearbox jacks"]').count() === 1 && /Gearbox jacks/.test(await a.innerText('main')));
  await a.selectOption('[data-dsg="ENGINE CRANE"]', 'Gearbox jacks');
  // rename a standard group, remove a standard group, bring it back; remove an own group
  await a.fill('[data-dgn="Shackles"]', 'Shackles & pins'); await a.dispatchEvent('[data-dgn="Shackles"]', 'input');
  await a.click('[data-dgx="Bin tippers"]'); await a.waitForTimeout(300);
  check('✕ removes Bin tippers from Groups and the Group lists; listed to bring back', await a.locator('[data-dgn="Bin tippers"]').count() === 0 && await a.locator('[data-dsg="SHACKLE"] option[value="Bin tippers"]').count() === 0 && await a.locator('[data-dgon="Bin tippers"]').count() === 1);
  await a.click('[data-dgx="Eye nuts"]'); await a.waitForTimeout(200); await a.click('[data-dgon="Eye nuts"]'); await a.waitForTimeout(200);
  check('↺ brings Eye nuts back', await a.locator('[data-dgn="Eye nuts"]').count() === 1);
  await a.fill('#dgNew', 'Temp group'); await a.click('#dgAdd'); await a.waitForTimeout(200); await a.click('[data-dgx="Temp group"]'); await a.waitForTimeout(200);
  check('✕ deletes an own group', await a.locator('[data-dgn="Temp group"]').count() === 0);
  check('renamed group shows its new name in the Group lists', /Shackles & pins/.test(await a.locator('[data-dsg="SHACKLE"] option:checked').innerText()));
  if (SH){ await a.locator('[data-dgon="Bin tippers"]').scrollIntoViewIfNeeded(); await a.screenshot({ path:SH + '/groups-edit.png' }); }
  if (SH){ await a.locator('#dgNew').scrollIntoViewIfNeeded(); await a.screenshot({ path:SH + '/groups.png' }); }
  await a.click('#dsSave'); await a.waitForTimeout(1500);
  const cfg = DB['settings/descNames'];
  check('saved: only what changed', cfg.std && cfg.std['LOAD BEAM, CRAWL'].name === 'RUNWAY BEAM' && cfg.std['LOAD BEAM, CRAWL'].group === 'Load beams & spreaders' && cfg.std['JIB CRANE'].words.join('|') === 'jib|swing crane' && cfg.std['DAVIT'].off === true && !cfg.std['SHACKLE'] && cfg.certKind.Shackles === 'lt' && cfg.certKind['Load beams & spreaders'] === 'lt' && cfg.certKind['Cranes & gantries'] === 'insp' && JSON.stringify(cfg.groups) === '["Gearbox jacks"]' && cfg.std['ENGINE CRANE'].group === 'Gearbox jacks' && cfg.std['TIRFOR'].removed === true && cfg.groupNames.Shackles === 'Shackles & pins' && JSON.stringify(cfg.groupOff) === '["Bin tippers"]' && !(cfg.std['WINCH'] && cfg.std['WINCH'].removed), JSON.stringify(cfg.std) + ' ' + JSON.stringify(cfg.certKind));
  const t = await a.evaluate(c => { const L = BC.stdList(c), d = x => BC.tidyDesc(x, '', L).desc; return [d('crawl beam'), d('swing crane 2t'), d('davit arm'), BC.stdGroupOf('RUNWAY BEAM', c), d('electric chain hoist'), d('tirfor 1.6t')]; }, cfg);
  check('tidy uses them: crawl → RUNWAY BEAM (load beams group), swing crane → JIB CRANE, davit switched off', t[0] === 'RUNWAY BEAM' && t[1] === 'JIB CRANE' && t[2] === 'davit arm' && t[3] === 'Load beams & spreaders' && t[4] === 'ELECTRIC CHAIN HOIST' && t[5] !== 'TIRFOR', t.join(' | '));
  // ↺ puts a row back
  await a.click('[data-dsr="DAVIT"]'); await a.waitForTimeout(300); check('↺ ticks Use again', await a.isChecked('[data-dso="DAVIT"]'));
  await a.click('#dsUndo'); await a.waitForTimeout(300);
  // ---- certificates follow Certificates per group ----
  await a.click('[data-tab="jobs"]').catch(() => {}); await a.waitForTimeout(1200);
  c = await certs(); k = byItem(c);
  check('after: shackle and spreader on load test certificates, crane and forklift on inspection certificates', k['OC 1'] === 'INSP' && k['SB 1'] === 'LT' && k['SH 1'] === 'LT' && k['FL 1'] === 'INSP', JSON.stringify(k));
  if (SH) { try { execFileSync('pdftoppm', ['-r', '60', '-png', '-f', '3', '-l', '3', c.out, SH + '/std-cert']); } catch(e){} }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
