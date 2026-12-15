// two office PCs, two admins, one shared office copy (real shared/cloud.js on a fake Firestore)
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/shared-office.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'admins/a@bc.co.za': { owner:true }, 'admins/b@bc.co.za': { by:'a@bc.co.za' },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Admin A' }, 'users/u-bbccoza': { email:'b@bc.co.za', name:'Admin B' },
    'users/u-abccoza/items/profile': { kind:'profile', name:'Admin A', signature:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' }, 'users/u-bbccoza/items/profile': { kind:'profile', name:'Admin B', signature:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' },
    // a paper job admin A made before this change: in A's own account only
    'users/u-abccoza/items/eq-paper-P100-old': { kind:'paper', id:'paper-P100-old', paper:true, paperType:'INSPECTION', job:'P100', customer:'OLD CO', date:'2026-11-20', rows:[{ id:'r1', serial:'S1', desc:'Shackle 2T', status:'SAFE', t:1 }], savedAt:1000 } };
  const pc = async (email) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1100, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(1500);
    return { ctx, p, errs }; };
  const paperList = async p => { await p.goto(B + 'admin/'); await p.waitForTimeout(1800); await p.click('[data-tab="paper"]'); await p.waitForTimeout(2500); return (await p.innerText('main')).replace(/\s+/g, ' '); };
  // PC 1: admin A
  const A = await pc('a@bc.co.za');
  let t = await paperList(A.p);
  check('A sees the paper job from before (moved into the office copy)', /OLD CO/.test(t));
  check('…the office copy now has it', !!DB['office/eq-paper-P100-old']);
  check('…and A\'s own old copy is kept, not deleted', !!DB['users/u-abccoza/items/eq-paper-P100-old']);
  // A makes a new paper job
  await A.p.click('#pjNewOpen').catch(() => {}); await A.p.waitForTimeout(300); await A.p.fill('#pjJobNo', 'P200'); await A.p.dispatchEvent('#pjJobNo', 'input'); await A.p.fill('#pjCust', 'Shared Farm'); await A.p.locator('#pjJobNo').dispatchEvent('input');
  await A.p.locator('#pjTech').selectOption({ index:1 }); await A.p.locator('#pjTech').dispatchEvent('change');
  // Inspection / Load test is chosen on the paper job page now
  await A.p.fill('#pjDate', '2026-11-30').catch(()=>{}); for (const id of ['#pjJob','#pjCust','#pjDate']) await A.p.locator(id).dispatchEvent('input'); await A.p.locator('#pjTech').dispatchEvent('change'); await A.p.waitForTimeout(300); console.log('form:', await A.p.evaluate(()=>JSON.stringify([...document.querySelectorAll('[data-pj]')].map(e=>[e.id,e.value])))); await A.p.click('#pjGo'); await A.p.waitForTimeout(3000);
  const newId = Object.keys(DB).find(k => /^office\/eq-paper-CP200N-/.test(k));
  check('A\'s new paper job is saved in the office copy', !!newId, newId);
  // A adds an item on that paper job (inventory page, paper mode)
  if (newId){ const pid = DB[newId].id; await A.p.goto(B + 'equipment/?paper=' + encodeURIComponent(pid)); await A.p.waitForTimeout(3000);
    await A.p.click('#add').catch(()=>{}); await A.p.waitForTimeout(800); await A.p.locator('[data-f="desc"]').last().fill('Web sling 3m').catch(()=>{}); await A.p.locator('[data-f="desc"]').last().dispatchEvent('change').catch(()=>{}); await A.p.waitForTimeout(3500);
    check('item typed on the paper job reaches the office copy', (DB[newId].rows || []).some(r => /web sling/i.test(r.desc || '')), (DB[newId].rows || []).length + ' rows'); }
  // backup marker shared
  await A.p.evaluate(() => window.Cloud.putItem('backup', { kind:'backup', at:Date.now(), by:'a@bc.co.za' })); await A.p.waitForTimeout(500);
  // A schedules a job with the client's inventory (Jobs tab saves it in the shared jobs list)
  await A.p.evaluate(() => window.Cloud.putJobs([{ id:'J-C9001', card:'C9001', customer:'SPIER WINES', site:'Stellenbosch', tech:'tiaan@bc.co.za', date:new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10), status:'new',   /* today (SA): only today's day is open on the Jobs tab */
    inv:[{ serial:'SP1', desc:'Chain block 1T', swl:'1000' }, { serial:'SP2', desc:'Web sling 2m', swl:'2000', len:'2' }], invAt:new Date().toISOString() }]));
  await A.p.waitForTimeout(800);
  // PC 2: admin B
  const Bp = await pc('b@bc.co.za');
  t = await paperList(Bp.p);
  check('B (other PC) sees A\'s new paper job', /SHARED FARM/.test(t));
  check('B sees the older paper job too', /OLD CO/.test(t), t.slice(t.indexOf('PAPER JOBS'), t.indexOf('PAPER JOBS')+700));
  check('B sees the item A typed', await Bp.p.evaluate(async id => { const d = await window.Cloud.getItem(id); return !!(d && (d.rows || []).some(r => /web sling/i.test(r.desc || ''))); }, newId && newId.split('/')[1]));
  check('B sees A\'s backup (red dot shared)', await Bp.p.evaluate(async () => { const d = await window.Cloud.getItem('backup'); return !!(d && d.by === 'a@bc.co.za'); }));
  const jt = (await (async () => { await Bp.p.goto(B + 'admin/'); await Bp.p.waitForTimeout(1500); await Bp.p.click('[data-tab="jobs"]'); await Bp.p.waitForTimeout(2500); return (await Bp.p.innerText('main')).replace(/\s+/g, ' '); })());
  check('B sees the job A scheduled (Jobs tab)', /C9001/.test(jt) && /SPIER/i.test(jt), jt.slice(0,400));
  check('…with the client\'s inventory A uploaded', await Bp.p.evaluate(async () => { const j = (await window.Cloud.allJobs()).find(x => x.id === 'J-C9001'); return !!(j && j.inv && j.inv.length === 2); }));
  t = await paperList(Bp.p);
  // B deletes the old one
  await Bp.p.locator('[data-pjmore="paper-P100-old"]').click().catch(() => {}); await Bp.p.waitForTimeout(300);
  const del = Bp.p.locator('[data-pjdel]').filter({ hasText:'' }); const n0 = await Bp.p.locator('[data-pjdel]').count();
  const ids = await Bp.p.locator('[data-pjdel]').evaluateAll(x => x.map(b => b.dataset.pjdel)); const k = ids.indexOf('paper-P100-old');
  if (k >= 0){ await Bp.p.locator('[data-pjdel]').nth(k).click(); await Bp.p.waitForTimeout(400); await Bp.p.click('#pdYes').catch(()=>{}); await Bp.p.waitForTimeout(1500); }
  check('B deleted it from the office copy', !DB['office/eq-paper-P100-old'] && k >= 0);
  // back on PC 1: A's computer and A's own account still have the old copy – it must not come back
  t = await paperList(A.p);
  check('A no longer sees the job B deleted (no old copy brings it back)', !/OLD CO/.test(t) && /SHARED FARM/.test(t));
  check('…and it was not copied back into the office', !DB['office/eq-paper-P100-old']);
  check('no page errors', !A.errs.length && !Bp.errs.length, JSON.stringify(A.errs.concat(Bp.errs)).slice(0, 300));
  console.log(`RESULT: ${pass} passed, ${fail} failed`); await b.close(); process.exitCode = fail ? 1 : 0; })();
