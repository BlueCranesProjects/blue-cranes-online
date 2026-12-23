// 19 Dec: to-do rows 27–30, 32 – one Reports tile on Home; one search icon; no empty Time column; one ⬇ Files button per job; bigger buttons for gloves.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-12';
  const rows = [{ id:'r1', serial:'DH 1', desc:'CHAIN BLOCK', make:'YALE', swl:'2000', status:'SAFE', t:1 }, { id:'r2', serial:'DH 2', desc:'SHACKLE BOW', make:'', swl:'2000', status:'SAFE', t:1 }];
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 1' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-E2':{ card:'C125311', customer:'Easy Foods', site:'Paarl', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Load test', doneAt:D + 'T12:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125311']:{ kind:'equipment', id:D + '_C125311', sched:'A_J-E2', date:D, job:'C125311', customer:'Easy Foods', location:'Paarl', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, rows } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => { window.__filesOpenAll = false; });
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-14T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  // 27. Home: one Reports tile
  await a.goto(B); await a.waitForTimeout(2500); await a.setViewportSize({ width:390, height:900 });
  { const n = await a.locator('.tiles .tile').count(), rl = await a.locator('#repList').count();
    check('Home: Time Sheet, Client Inventories and one Reports tile – the report list folded', n === 3 && rl === 0 && /Reports/i.test(await a.innerText('#repTog')), n + ' tiles'); }
  await a.click('#repTog'); await a.waitForTimeout(300);
  { const links = await a.$$eval('#repList a', x => x.map(e => e.getAttribute('href') + ':' + e.innerText.replace(/\s*›\s*/g, '').trim()));
    check('Reports opens the six report kinds as links', links.length === 6 && links.some(l => /^crane\/\?reports=1:Crane/.test(l)) && links.some(l => /^mstacker\//.test(l)), links.join(' | '));
    if (SH) await a.screenshot({ path:SH + '/e2-home.png', fullPage:true }); }
  await a.setViewportSize({ width:1200, height:900 });
  // 28 + 29 + 30. Admin
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000); await a.selectOption('#per', 'all'); await a.waitForTimeout(600);
  await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(500);
  { const ph = await a.getAttribute('#gq', 'placeholder'); check('search box: no 🔍 in the text (the box has its own icon)', !/🔍/.test(ph), ph); }
  { const th = await a.$$eval('table.jobs thead th', x => x.map(e => e.innerText.trim().toUpperCase())); check('Jobs: no Time column when no job has a time', !th.includes('TIME') && th.includes('JOB'), th.join('|')); }
  { const f = await a.locator('[data-files="J-E2|' + D + '"]').count(), c = await a.locator('[data-certs="J-E2"]').count();
    check('job row: one ⬇ Files button, the downloads folded away', f === 1 && c === 0, f + '/' + c); }
  await a.click('[data-files="J-E2|' + D + '"]'); await a.waitForTimeout(400);
  { const c = await a.locator('[data-certs="J-E2"]').count(), al = await a.locator('[data-allpdf="J-E2"]').count(), jp = await a.locator('[data-jobpdf="J-E2"]').count(), g = await a.locator('[data-gtj="J-E2"]').count(), t = await a.innerText('[data-files="J-E2|' + D + '"]');
    check('⬇ Files opens: Certificates, All files, Job PDF, 👷 – and counts them', c === 1 && al === 1 && jp === 1 && g === 1 && /Files \(\d+\)/.test(t), [c, al, jp, g, t].join(' '));
    if (SH) await a.locator('table.jobs').screenshot({ path:SH + '/e2-admin.png' }); }
  { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }).catch(() => null), a.click('[data-certs="J-E2"]')]); check('a download from the menu still works (Certificates)', !!dl, dl ? dl.suggestedFilename() : 'none'); }
  // a job with a time brings the Time column back
  await a.evaluate(async () => { await window.Cloud.updateJob('J-E2', { time:'08:00' }); }); await a.goto(B + 'admin/'); await a.waitForTimeout(4000); await a.selectOption('#per', 'all'); await a.waitForTimeout(600);
  { const th = await a.$$eval('table.jobs thead th', x => x.map(e => e.innerText.trim().toUpperCase())); check('a job with a time: the Time column is back', th.includes('TIME'), th.join('|')); }
  // 32. bigger buttons for gloves
  await a.setViewportSize({ width:390, height:900 });
  await a.goto(B + 'crane/'); await a.waitForTimeout(2500);
  await a.evaluate(() => { const h = document.querySelector('[aria-expanded="false"]'); if (h) h.click(); }); await a.waitForTimeout(400);
  { const s = await a.evaluate(() => { const bs = [...document.querySelectorAll('.opts button')]; if (!bs.length) return null; const r1 = bs[0].getBoundingClientRect(), r2 = bs[1].getBoundingClientRect(); return [Math.round(r1.width), Math.round(r1.height), Math.round(r2.left - r1.right), Math.round(bs[3].getBoundingClientRect().right)]; });
    check('crane report: ✓ / W / X / N/A buttons 48 px, 8 px apart, all on the phone screen', s && s[0] === 48 && s[1] === 48 && s[2] === 8 && s[3] <= 390, JSON.stringify(s));
    if (SH) await a.screenshot({ path:SH + '/e2-crane.png' }); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); })();
