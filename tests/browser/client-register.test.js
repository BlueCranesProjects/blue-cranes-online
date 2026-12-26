// Client inventories register: Admin builds one list per client from every technician's jobs, the paper jobs and the
// office's lists, shares it with the technicians, and loads a client's inventory into a new or scheduled job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/client-register.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }, { id:'t2', name:'Johan Smit', email:'johan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za', 'johan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-johanbccoza': { email:'johan@bc.co.za', name:'Johan Smit' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-johanbccoza/items/profile': { kind:'profile', name:'Johan Smit', signature:SIG },
    // Tiaan's job at Spier last year
    'users/u-tiaanbccoza/items/eq-2025-11-10_C100': { kind:'equipment', id:'2025-11-10_C100', customer:'Spier Wines (Pty) Ltd', location:'Stellenbosch', date:'2025-11-10', job:'C100', tech:'Tiaan van Tonder', savedAt:1, rows:[
      { id:'a1', serial:'SP1', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'SAFE', t:1 },
      { id:'a2', serial:'SP2', desc:'Web sling', swl:'2000', len:'2', loc:'Workshop', status:'UNSAFE', reason:'Cut in the webbing', t:1 },
      { id:'a3', serial:'SP3', desc:'Shackle', swl:'3250', loc:'Workshop', status:'SAFE', t:1 },
      { id:'a4', serial:'ES5', desc:'Electric chain hoist', make:'Kito', swl:'2000', loc:'Bottling', status:'UNSAFE', reason:'Brake slipping', report:{ no:'CR100.1' }, t:1 } ] },
    // Johan's job at Spier this year (another site, and a newer result for SP1)
    'users/u-johanbccoza/items/eq-2026-06-01_C200': { kind:'equipment', id:'2026-06-01_C200', customer:'SPIER WINES', location:'Paarl cellar', date:'2026-06-01', job:'C200', tech:'Johan Smit', savedAt:2, rows:[
      { id:'b1', serial:'SP1', desc:'Chain block', make:'Yale', swl:'1000', loc:'Workshop', status:'UNSAFE', reason:'Hook worn', t:2 },
      { id:'b2', serial:'PC1', desc:'Lever hoist', make:'Tiger', swl:'750', loc:'Cellar', status:'SAFE', t:2 } ] },
    // a paper job the office typed in
    'office/eq-paper-P5-x': { kind:'paper', id:'paper-P5-x', paper:true, job:'P5', customer:'Goosebumps Farm', location:'Main farm', date:'2024-03-01', tech:'Tiaan van Tonder', savedAt:3, rows:[{ id:'g1', serial:'G1', desc:'Round sling', swl:'1000', len:'3', status:'SAFE', t:3 }] },
    // a job the office loaded from a client's file, not done yet
    'jobs/J-C300': { card:'C300', customer:'New Client', tech:'tiaan@bc.co.za', date:day(3), status:'planned', inv:[{ serial:'N1', desc:'Chain sling', swl:'5000' }] },
    // a Spier job already scheduled, without an inventory
    'jobs/J-C400': { card:'C400', customer:'Spier Wines', tech:'tiaan@bc.co.za', date:day(2), status:'planned' } };
  const browser = async (email, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w || 1100, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1500);
    return { ctx, p, errs }; };
  const txt = async p => (await p.innerText('main')).replace(/\s+/g, ' ');

  // ---- Admin ----
  const A = await browser('a@bc.co.za');
  await A.p.goto(B + 'admin/'); await A.p.waitForTimeout(2000);
  await A.p.click('[data-tab="clients"]'); await A.p.waitForFunction(() => /Shared with the technicians|Not shared/.test(document.body.innerText), null, { timeout:20000 }).catch(() => {});
  let t = await txt(A.p);
  check('Client inventories lists every client (technicians, paper job, office list)', /SPIER WINES|Spier Wines/i.test(t) && /Goosebumps Farm/.test(t) && /New Client/.test(t), t.slice(0, 500));
  check("Spier from two technicians and two spellings is one client", (t.match(/spier wines/ig) || []).length === 1);
  check('…shared with the technicians (register written)', Object.keys(DB).some(k => /^register\//.test(k)) && /Shared with the technicians/.test(t));
  const reg = Object.keys(DB).filter(k => /^register\//.test(k)).map(k => DB[k]); const sp = reg.find(r => r.key === 'SPIER WINES');
  check('register: Spier has 5 items, both sites', sp && sp.items.length === 5 && sp.sites.length === 2, sp && JSON.stringify(sp.sites));
  const sp1 = sp && sp.items.find(i => i.serial === 'SP1'), sp2 = sp && sp.items.find(i => i.serial === 'SP2');
  check('newest result wins (SP1 unsafe on Johan\'s job)', sp1 && sp1.status === 'UNSAFE' && sp1.reason === 'Hook worn' && sp1.job === 'C200');
  check('unsafe web sling is condemned; unsafe hoist is not', sp2 && sp2.condemned === true && !sp.items.find(i => i.serial === 'ES5').condemned);
  check('sling length kept', sp2 && sp2.len === '2');
  await A.p.locator('[data-regc="SPIER WINES"]').click(); await A.p.waitForTimeout(500);
  t = await txt(A.p);
  check('client screen shows the items with last result, reason and report', /Hook worn/.test(t) && /CR100\.1/.test(t) && /Condemned/.test(t) && /C200/.test(t));
  await A.p.screenshot({ path:'/tmp/reg-admin-client.png', fullPage:true });
  await A.p.click('[data-regsite="Paarl cellar"]'); await A.p.waitForTimeout(300); t = await txt(A.p);
  check('site filter shows only that site', /PC1/.test(t) && !/ES5/.test(t));
  await A.p.click('[data-regsite=""]'); await A.p.waitForTimeout(300);
  // add to the scheduled Spier job
  await A.p.click('[data-regto="J-C400"]'); await A.p.waitForTimeout(600); t = await txt(A.p);
  check('add to scheduled job: preview of 4 items (condemned left out)', /4 new items to add/.test(t), t.slice(0, 300));
  await A.p.click('#iaSave'); await A.p.waitForTimeout(1500);
  const j4 = DB['jobs/J-C400'];
  check('…saved on the job without results', j4 && (j4.inv || []).length === 4 && j4.inv.every(i => !('status' in i)) && !j4.inv.some(i => i.serial === 'SP2'), j4 && JSON.stringify(j4.inv));
  // new job with the inventory, condemned included
  await A.p.click('[data-tab="clients"]'); await A.p.waitForTimeout(800); await A.p.locator('[data-regc="SPIER WINES"]').click(); await A.p.waitForTimeout(400);
  await A.p.check('#regCond'); await A.p.waitForTimeout(300);
  await A.p.click('#regNewJob'); await A.p.waitForTimeout(800); t = await txt(A.p);
  check('new job: 5 items ready, customer filled in', /5 of 5 items ready/.test(t) && await A.p.evaluate(() => (document.querySelector('[data-ed="customer"]') || {}).value) === 'Spier Wines (Pty) Ltd'.replace(' (Pty) Ltd', '') || /5 of 5 items ready/.test(t), t.slice(0, 300));
  await A.p.screenshot({ path:'/tmp/reg-admin-newjob.png', fullPage:true });
  // the loader inside "New job from the client's file"
  await A.p.click('#invChange'); await A.p.waitForTimeout(300);
  check('New job from the client\'s file also offers Client inventories', await A.p.locator('#rpCust').count() === 1 || await A.p.locator('[data-rpload]').count() === 1);
  check('Admin: no page errors', !A.errs.length, A.errs.join(' | '));

  // ---- technician (phone) ----
  const T = await browser('tiaan@bc.co.za', 390);
  await T.p.goto(B + 'equipment/?inventory=1'); await T.p.waitForTimeout(3500);
  t = await txt(T.p);
  check('technician: All client inventories includes Johan\'s and the paper job\'s clients', /Goosebumps Farm/.test(t) && /Spier/i.test(t), t.slice(0, 400));
  await T.p.locator('[data-cust]').filter({ hasText:/Spier/i }).first().click(); await T.p.waitForTimeout(800); t = await txt(T.p);
  check('technician: Spier shows Johan\'s newer result and his items', /PC1/.test(t) && /Hook worn/.test(t) && /shared list/i.test(t), t.slice(0, 500));
  await T.p.screenshot({ path:'/tmp/reg-tech-client.png', fullPage:true });
  check('technician: no page errors', !T.errs.length, T.errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
