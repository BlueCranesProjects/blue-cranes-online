// Client's layout – inventory list by site: Admin sets the layout per client (settings/layouts) and it goes on the client's
// scheduled jobs; the inventory PDF lists each town, each site under it, with the item location per item and the findings in
// red bold under the description; the Excel has one tab per town. The technician can switch By type / By site per job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/by-site.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'bysite-')), SHOTS = process.env.SHOT_DIR || OUT;
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), today = day(0);
const rows = [
  { id:'r1', serial:'GB 1', desc:'Jib crane c/w winch', swl:'200', loc:'Gansbaai – Gaansbaai Waste Water Treatment Works – Inlet works', status:'SAFE', t:1 },
  { id:'r2', serial:'0706590', desc:'Chain block', make:'Yale', swl:'3000', loc:'Gansbaai – Gaansbaai Waste Water Treatment Works – Blower room', status:'SAFE', t:1 },
  { id:'r3', serial:'0703379', desc:'Chain block', make:'Yale', swl:'1000', loc:'Gansbaai – Gaansbaai Waste Water Treatment Works – Blower room', status:'UNSAFE', reason:'Chain rusted', t:1 },
  { id:'r4', serial:'BL 1', desc:'Gantry', swl:'1000', loc:'Gansbaai – Pump stations – Viooltjie street', status:'SAFE', t:1 },
  { id:'r5', serial:'HBW 1', desc:'Spreader', swl:'2000', loc:'Hermanus – Hermanus Water Treatment Plant – Chlorine room', status:'SAFE', t:1 },
  { id:'r6', serial:'999027', desc:'Endless round sling', make:'Vitalift', swl:'2000', len:'3', loc:'Hermanus – Hermanus Water Treatment Plant – Workshop', status:'SAFE', t:1 } ];
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' },
    'users/u-tiaanbccoza/items/eq-2025-05-01_V100': { kind:'equipment', id:'2025-05-01_V100', customer:'Veolia', location:'Hermanus', date:'2025-05-01', job:'V100', tech:'Tiaan van Tonder', savedAt:1, rows },
    'jobs/J-V200': { card:'V200', customer:'VEOLIA', tech:'tiaan@bc.co.za', date:day(2), status:'planned', task:'Inspection' } };
  const browser = async (email, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w || 1100, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1500);
    return { ctx, p, errs }; };

  // ---- Admin: set Veolia to "By site" ----
  const A = await browser('a@bc.co.za');
  await A.p.goto(B + 'admin/'); await A.p.waitForTimeout(2000);
  await A.p.click('[data-tab="clients"]'); await A.p.waitForSelector('[data-regc="VEOLIA"]', { timeout:20000 }).catch(() => {});
  await A.p.locator('[data-regc="VEOLIA"]').click(); await A.p.waitForTimeout(500);
  check('client screen has the Inventory list layout choice', await A.p.locator('[data-laycl="site"]').count() === 1 && /Inventory list layout/i.test(await A.p.innerText('main')));
  await A.p.click('[data-laycl="site"]'); await A.p.waitForTimeout(1200);
  check('saved in settings/layouts', DB['settings/layouts'] && DB['settings/layouts'].by && DB['settings/layouts'].by.VEOLIA === 'site', JSON.stringify(DB['settings/layouts']));
  check('…and put on the scheduled Veolia job', DB['jobs/J-V200'].layout === 'site', JSON.stringify(DB['jobs/J-V200']));
  check('button shows By site picked', await A.p.getAttribute('[data-laycl="site"]', 'aria-pressed') === 'true');
  await A.p.screenshot({ path:SHOTS + '/bysite-admin.png' });
  check('Admin: no page errors', !A.errs.length, A.errs.join(' | '));

  // ---- the PDF and Excel ----
  const T = await browser('tiaan@bc.co.za', 390);
  await T.p.goto(B + 'equipment/?embed=1'); await T.p.waitForFunction(() => window.BCE && window.BCE.listDoc);
  const get = async (fn, layout) => T.p.evaluate(async ([fn, rows, today, layout]) => { const l = { id:today + '_V300', date:today, job:'V300', customer:'Veolia', location:'Hermanus', tech:'Tiaan van Tonder', task:'Inspection', layout, rows };
    const f = await window.BCE[fn](l); const blob = f.blob || f; const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, [fn, rows, today, layout]);
  const pdf = path.join(OUT, 'site.pdf'); fs.writeFileSync(pdf, Buffer.from(await get('listDoc', 'site'), 'base64'));
  const t = execFileSync('pdftotext', ['-layout', pdf, '-']).toString().toUpperCase();
  const at = s => t.indexOf(s);
  check('PDF: towns, then their sites, in order', at('GANSBAAI') >= 0 && at('GAANSBAAI WASTE WATER TREATMENT WORKS') > at('GANSBAAI') && at('PUMP STATIONS') > at('GAANSBAAI WASTE WATER') && at('HERMANUS WATER TREATMENT PLANT') > at('PUMP STATIONS'), t.slice(0, 900));
  check('PDF: item location under each item (area only)', /BLOWER ROOM/.test(t) && /INLET WORKS/.test(t) && !/GANSBAAI – GAANSBAAI/i.test(execFileSync('pdftotext', ['-layout', '-l', '1', pdf, '-']).toString()));
  check('PDF: inside a site by type, then lowest SWL first', at('0703379') < at('0706590') && at('0703379') > 0);
  check('PDF: type group bands inside each site, as the standard list', /CHAIN BLOCKS\s+·\s+2 ITEMS/.test(t) && /CRANES & GANTRIES\s+·\s+1 ITEM/.test(t), t.slice(0, 600));
  check('PDF: REPORT column and the finding under the description', /REPORT/.test(t) && /CHAIN RUSTED/.test(t));
  check('PDF: sling length shown', /3\s*m/i.test(t.slice(at('999027'), at('999027') + 200)));
  execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', pdf, path.join(SHOTS, 'bysite-pdf')]);
  const std = path.join(OUT, 'type.pdf'); fs.writeFileSync(std, Buffer.from(await get('listDoc', 'type'), 'base64'));
  const t2 = execFileSync('pdftotext', ['-layout', std, '-']).toString().toUpperCase();
  check('By type still gives the standard list', /CRANES & GANTRIES/.test(t2) && /CHAIN BLOCKS/.test(t2) && !/^\s*GANSBAAI:/m.test(t2));
  const xp = path.join(OUT, 'site.xlsx'); fs.writeFileSync(xp, Buffer.from(await get('listXlsx', 'site'), 'base64'));
  const xs = execFileSync('python3', ['-c', `import openpyxl,json;wb=openpyxl.load_workbook(${JSON.stringify(xp)},rich_text=True);print(json.dumps({ws.title:[str(c) for r in ws.iter_rows(values_only=True) for c in r if c] for ws in wb.worksheets}))`]).toString();
  const X = JSON.parse(xs), tabs = Object.keys(X);
  check('Excel: one tab per town', tabs.length === 2 && /gansbaai/i.test(tabs[0]) && /hermanus/i.test(tabs[1]), tabs.join(', '));
  check('Excel: Gansbaai tab has both its sites and no Hermanus items', X[tabs[0]].some(c => /PUMP STATIONS/i.test(c)) && !X[tabs[0]].some(c => /999027/.test(c)));
  check('Excel: type group bands', X[tabs[0]].some(c => /^CHAIN BLOCKS\s+·\s+2 ITEMS/.test(c)));
  check('Excel: finding in the description', X[tabs[0]].some(c => /CHAIN RUSTED/.test(c)));

  // ---- the inventory page switch ----
  const id = today + '_V400';
  await T.p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'V400', customer:'Other Client', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'V400', customer:'Other Client', location:'Hermanus', tech:'Tiaan van Tonder', task:'Inspection', rows, savedAt:1 } })); }, [id, today, rows]);
  await T.p.goto(B + 'equipment/'); await T.p.waitForTimeout(2500);
  if (await T.p.locator('#dlTog[aria-expanded="false"]').count()) { await T.p.click('#dlTog'); await T.p.waitForTimeout(300); }   // downloads are folded (14 Dec)
  check('inventory page: standard by default for other clients', await T.p.getAttribute('[data-lay="type"]', 'aria-pressed') === 'true');
  await T.p.click('[data-lay="site"]'); await T.p.waitForTimeout(500);
  const saved = await T.p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].layout, id);
  check('switch to By site is kept on the job', saved === 'site' && await T.p.getAttribute('[data-lay="site"]', 'aria-pressed') === 'true', saved);
  await T.p.screenshot({ path:SHOTS + '/bysite-phone.png' });
  check('phone: fits and no page errors', await T.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !T.errs.length, T.errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
