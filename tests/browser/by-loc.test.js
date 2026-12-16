// Inventory list by item location: Admin sets it per client (settings/layouts, 'loc') and it goes on the client's scheduled jobs;
// the inventory PDF / Excel list each item location under its own heading with the items by type under it.
// The technician can switch By type / By item location / By site per job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/by-loc.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'byloc-')), SHOTS = process.env.SHOT_DIR || OUT;
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), today = day(0);
const rows = [
  { id:'r1', serial:'RTH 4', desc:'Load beam c/w crawl and chain hoist', make:'Liftket', swl:'125', loc:'STAR 1', status:'SAFE', t:1 },
  { id:'r2', serial:'RTH 2', desc:'Load beam, crawl, chain hoist', swl:'500', loc:'STAR 2', status:'SAFE', t:1 },
  { id:'r3', serial:'SSS-1', desc:'Load beam c/w geared crawl', swl:'1000', loc:'SITE', status:'SAFE', t:1 },
  { id:'r4', serial:'ATC 1', desc:'Load beam c/w geared crawl and chain block', make:'Prostar', swl:'1000', loc:'WORKSHOP', status:'SAFE', t:1 },
  { id:'r5', serial:'RTH 3', desc:'Load beam c/w crawl and chain hoist', make:'Nitatchi', swl:'3000', loc:'STAR 1', status:'SAFE', t:1 },
  { id:'r6', serial:'910001', desc:'Lever hoist', make:'Bravo', swl:'750', loc:'WORKSHOP', status:'SAFE', t:1 },
  { id:'r7', serial:'A2', desc:'Lifting basket', swl:'300', loc:'STAR 2', status:'SAFE', t:1 },
  { id:'r8', serial:'A1', desc:'Lifting basket', swl:'300', loc:'Star 1', status:'UNSAFE', reason:'Cracked weld', t:1 } ];
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Test Tech', email:'tester@example.com', lmi:'' }], emails:['tester@example.com'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-testerexamplecom': { email:'tester@example.com', name:'Test Tech' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' }, 'users/u-testerexamplecom/items/profile': { kind:'profile', name:'Test Tech', signature:'' },
    'users/u-testerexamplecom/items/eq-2025-05-01_A100': { kind:'equipment', id:'2025-05-01_A100', customer:'Airport Client', location:'Cape Town', date:'2025-05-01', job:'A100', tech:'Test Tech', savedAt:1, rows },
    'jobs/J-A200': { card:'A200', customer:'AIRPORT CLIENT', tech:'tester@example.com', date:day(2), status:'planned', task:'Inspection' } };
  const browser = async (email, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w || 1100, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1500);
    return { ctx, p, errs }; };

  // ---- Admin: set the client to "By item location" ----
  const A = await browser('a@bc.co.za');
  await A.p.goto(B + 'admin/'); await A.p.waitForTimeout(2000);
  await A.p.click('[data-tab="clients"]'); await A.p.waitForSelector('[data-regc="AIRPORT CLIENT"]', { timeout:20000 }).catch(() => {});
  await A.p.locator('[data-regc="AIRPORT CLIENT"]').click(); await A.p.waitForTimeout(500);
  check('Admin has three layout choices', await A.p.locator('[data-laycl]').count() === 3);
  await A.p.click('[data-laycl="loc"]'); await A.p.waitForTimeout(1200);
  check('saved in settings/layouts', DB['settings/layouts'] && DB['settings/layouts'].by['AIRPORT CLIENT'] === 'loc', JSON.stringify(DB['settings/layouts']));
  check('…and put on the scheduled job', DB['jobs/J-A200'].layout === 'loc');
  check('button shows By item location picked', await A.p.getAttribute('[data-laycl="loc"]', 'aria-pressed') === 'true');
  await A.p.screenshot({ path:SHOTS + '/byloc-admin.png' });
  check('Admin: no page errors', !A.errs.length, A.errs.join(' | '));

  // ---- PDF and Excel ----
  const T = await browser('tester@example.com', 390);
  await T.p.goto(B + 'equipment/?embed=1'); await T.p.waitForFunction(() => window.BCE && window.BCE.listDoc);
  const get = async (fn, layout) => T.p.evaluate(async ([fn, rows, today, layout]) => { const l = { id:today + '_A300', date:today, job:'A300', customer:'Airport Client', location:'Cape Town', tech:'Test Tech', task:'Load test', layout, rows };
    const f = await window.BCE[fn](l); const blob = f.blob || f; const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, [fn, rows, today, layout]);
  const pdf = path.join(OUT, 'loc.pdf'); fs.writeFileSync(pdf, Buffer.from(await get('listDoc', 'loc'), 'base64'));
  const t = execFileSync('pdftotext', ['-layout', '-l', '1', pdf, '-']).toString().toUpperCase(); const at = s => t.indexOf(s);
  check('PDF: a heading per item location, in the order met', at('ITEM LOCATION: STAR 1') > 0 && at('ITEM LOCATION: STAR 2') > at('ITEM LOCATION: STAR 1') && at('ITEM LOCATION: SITE') > at('ITEM LOCATION: STAR 2') && at('ITEM LOCATION: WORKSHOP') > at('ITEM LOCATION: SITE'), t.slice(0, 1500));
  check('PDF: STAR 1 has its load beams and basket, by type', at('RTH 4') > at('ITEM LOCATION: STAR 1') && at('RTH 4') < at('ITEM LOCATION: STAR 2') && at('A1 ') > at('RTH 4') && at('A1 ') < at('ITEM LOCATION: STAR 2'));
  check('PDF: lowest SWL first inside a type', at('RTH 4') < at('RTH 3'));
  check('PDF: workshop groups by type', /WORKSHOP[\s\S]*LOAD BEAMS[\s\S]*LEVER HOISTS|WORKSHOP[\s\S]*LEVER HOIST/.test(t.slice(at('ITEM LOCATION: WORKSHOP'))));
  execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', pdf, path.join(SHOTS, 'byloc-pdf')]);
  const std = path.join(OUT, 'type.pdf'); fs.writeFileSync(std, Buffer.from(await get('listDoc', 'type'), 'base64'));
  check('By type has no location headings', !/ITEM LOCATION: STAR/.test(execFileSync('pdftotext', ['-layout', std, '-']).toString().toUpperCase()));
  const xp = path.join(OUT, 'loc.xlsx'); fs.writeFileSync(xp, Buffer.from(await get('listXlsx', 'loc'), 'base64'));
  const X = JSON.parse(execFileSync('python3', ['-c', `import openpyxl,json;wb=openpyxl.load_workbook(${JSON.stringify(xp)});print(json.dumps([str(c) for ws in wb.worksheets for r in ws.iter_rows(values_only=True) for c in r if c]))`]).toString());
  const xi = s => X.findIndex(c => c.startsWith(s));
  check('Excel: location headings with the items under them', xi('ITEM LOCATION: STAR 1') >= 0 && xi('ITEM LOCATION: WORKSHOP') > xi('ITEM LOCATION: STAR 1') && X.indexOf('910001') > xi('ITEM LOCATION: WORKSHOP'));

  // ---- the inventory page switch ----
  const id = today + '_A400';
  await T.p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'A400', customer:'Other Client', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'A400', customer:'Other Client', location:'Cape Town', tech:'Test Tech', task:'Load test', rows, savedAt:1 } })); }, [id, today, rows]);
  await T.p.goto(B + 'equipment/'); await T.p.waitForTimeout(2500);
  if (await T.p.locator('#dlTog[aria-expanded="false"]').count()) { await T.p.click('#dlTog'); await T.p.waitForTimeout(300); }
  check('inventory page has three choices', await T.p.locator('[data-lay]').count() === 3);
  await T.p.click('[data-lay="loc"]'); await T.p.waitForTimeout(500);
  const saved = await T.p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].layout, id);
  check('switch to By item location is kept on the job', saved === 'loc' && await T.p.getAttribute('[data-lay="loc"]', 'aria-pressed') === 'true', saved);
  await T.p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await T.p.waitForTimeout(4000);   // toast gone
  await T.p.screenshot({ path:SHOTS + '/byloc-phone.png' });
  for (const w of [390, 820, 1280]) { await T.p.setViewportSize({ width:w, height:900 }); await T.p.waitForTimeout(300); check('fits at ' + w, await T.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  check('phone: no page errors', !T.errs.length, T.errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
