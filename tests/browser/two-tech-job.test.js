// 17 Dec: two technicians on one phone job – Admin's 👷 Who did which groups (also after sign-off) puts a group's certificates in the
// other technician's name (office/job-gtech); the technician's own list is not changed. Run: node tests/browser/two-tech-job.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-16';
  const rows = [{ id:'r1', serial:'OC 1', desc:'OVERHEAD CRANE', make:'DEMAG', swl:'2000', status:'SAFE', t:1 },
    { id:'r2', serial:'SH 1', desc:'SHACKLE', swl:'3250', status:'SAFE', t:1 }, { id:'r3', serial:'SH 2', desc:'SHACKLE', swl:'4750', status:'SAFE', t:1 }, { id:'r4', serial:'EB 1', desc:'EYE BOLT', swl:'500', t:1 }];
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 1', sig:SIG }, { id:'t2', name:'Piet Pompies', email:'piet@bc.co.za', lmi:'LMI 2', sig:SIG }], emails:['tiaan@bc.co.za', 'piet@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-2T':{ card:'C125400', customer:'Spier Wines', site:'Stellenbosch', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Load test', doneAt:D + 'T12:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125400']:{ kind:'equipment', id:D + '_C125400', sched:'A_J-2T', date:D, job:'C125400', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, rows, signoff:{ at:1 } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-17T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const open = async () => { await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(500); };
  await open();
  const certs = async () => { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }), a.click('[data-certs="J-2T"]')]);
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tt-')), 'c.pdf'); await dl.saveAs(out); return { out, pages:execFileSync('pdftotext', ['-layout', out, '-']).toString().split('\f').filter(x => x.trim()) }; };
  let c = await certs();
  check('before: all 3 certificates in Tiaan\'s name', c.pages.length === 3 && c.pages.every(p => /TIAAN VAN TONDER/i.test(p)) && !c.pages.some(p => /PIET/i.test(p)), c.pages.length + ' pages');
  check('the job has 👷 Who did which groups', await a.locator('[data-gtj="J-2T"]').count() === 1);
  await a.click('[data-gtj="J-2T"]'); await a.waitForTimeout(4000); await open(); await a.waitForSelector('#gtjBox', { timeout:20000 });
  const gl = await a.$$eval('[data-gtjg]', s => s.map(x => x.dataset.gtjg + ':' + [...x.options].map(o => o.textContent).join('/')));
  check('one picker per group with Safe / Unsafe items (eye bolt not done: not shown), the other technician to pick (not the job technician)', gl.length === 2 && gl.every(x => /Piet Pompies/.test(x) && (x.match(/Tiaan/g) || []).length === 1), gl.join(' | '));
  const sh = await a.$$eval('[data-gtjg]', s => s.map(x => x.dataset.gtjg).find(g => /shackle/i.test(g)));
  await a.check('[data-gtjc="' + sh + '"]'); check('ticking shows 1 ticked and frees Set ticked groups', (await a.textContent('#gtjN')) === '1 ticked' && !(await a.isDisabled('#gtjSet')));
  await a.selectOption('#gtjTo', 't2'); await a.click('#gtjSet'); await a.waitForTimeout(200);
  check('Set ticked groups puts Piet on the ticked group only', await a.inputValue('[data-gtjg="' + sh + '"]') === 't2' && (await a.$$eval('[data-gtjg]', s => s.filter(x => x.value === 't2').length)) === 1);
  if (SH) await a.locator('#gtjBox').screenshot({ path:SH + '/gtj-box.png' });
  await a.click('#gtjSave'); await a.waitForTimeout(1500);
  const ov = DB['office/job-gtech']; check('saved in the office (not on the technician\'s list)', ov && ov.lists && ov.lists[D + '_C125400'] && ov.lists[D + '_C125400'].gtech[sh] === 't2' && !DB[U + '/items/eq-' + D + '_C125400'].gtech, JSON.stringify(ov && ov.lists));
  await open(); c = await certs();
  const piet = c.pages.filter(p => /PIET POMPIES/i.test(p)), tia = c.pages.filter(p => /TIAAN VAN TONDER/i.test(p));
  check('after: the 2 shackle certificates in Piet\'s name (inspection certificates), the crane in Tiaan\'s', piet.length === 2 && piet.every(p => /SH \d/.test(p) && /LIFTING TACKLE/i.test(p)) && tia.length === 1 && /OC 1/.test(tia[0]), piet.length + ' Piet, ' + tia.length + ' Tiaan · ' + (piet[0] || '').replace(/\s+/g, ' ').slice(0, 900));
  if (SH) { try { execFileSync('pdftoppm', ['-r', '60', '-png', '-f', '2', '-l', '2', c.out, SH + '/gtj-cert']); } catch(e){} }
  check('no page errors', !errs.length, errs.join(' | '));
  // ---- the phone: 👷 on the groups of the technician's own job (the other technicians only) ----
  { const c2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:800 } }); await fake(c2, DB); await c2.route(/fonts\.g/, r => r.abort());
    const p = await c2.newPage(); const pe = []; p.on('pageerror', e => pe.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
    const today = new Date().toISOString().slice(0, 10), id = today + '_C700N';
    await p.evaluate(([id, today]) => { localStorage.removeItem('dts-v1'); localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'C700N', customer:'TWO TECH CO', edit:true }));
      localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'C700N', customer:'TWO TECH CO', location:'Site', tech:'Tiaan van Tonder', task:'Load test', savedAt:2,
        rows:[{ id:'a', serial:'OC 9', desc:'OVERHEAD CRANE', swl:'2000' }, { id:'b', serial:'SH 9', desc:'SHACKLE', swl:'2000' }] } })); }, [id, today]);
    await p.goto(B + 'equipment/'); await p.waitForTimeout(3000);
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open all/.test(y.textContent)); if (x) x.click(); }); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await p.waitForTimeout(400);
    const opts = await p.$$eval('[data-gtech]', s => s.map(x => [...x.options].map(o => o.textContent).join('/')));
    check('phone: 👷 on each group, Piet to pick, Tiaan only as the default', opts.length === 2 && opts.every(o => /^Tiaan van Tonder\/Piet Pompies/.test(o) && (o.match(/Tiaan/g) || []).length === 1), opts.join(' | '));
    const g = await p.$$eval('[data-gtech]', s => s.map(x => x.dataset.gtech).find(v => /shackle/i.test(v)));
    await p.selectOption('[data-gtech="' + g + '"]', 't2'); await p.waitForTimeout(600);
    const l = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id], id);
    check('phone: saved on the job (gtech + Piet\'s name and signature)', l.gtech && l.gtech[g] === 't2' && l.techsx && l.techsx.t2 && l.techsx.t2.name === 'Piet Pompies', JSON.stringify(l.gtech));
    if (SH) { await p.locator('[data-gtech="' + g + '"]').scrollIntoViewIfNeeded(); await p.screenshot({ path:SH + '/gtj-phone.png' }); }
    check('phone: no page errors', !pe.length, pe.join(' | ')); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
