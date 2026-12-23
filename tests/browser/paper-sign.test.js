// Signed on paper (12 Dec): History → To sign has "✓ Signed on paper" on each job; tapped, the job leaves the list and
// Admin shows "✓ Signed on paper" on that job.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/paper-sign.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-1':{ card:'C125260Q', customer:'BB CRANES', site:'Spier', tech:'tiaan@bc.co.za', date:'2026-12-09', status:'done', sheetDate:'2026-12-09', task:'Delivery / supply' },
    'jobs/J-2':{ card:'C125269Q', customer:'BB CRANES', site:'SPIER', tech:'tiaan@bc.co.za', date:'2026-12-09', status:'done', sheetDate:'2026-12-09', task:'Delivery / supply' },
    'jobs/J-3':{ card:'C125270Q', customer:'SASKO MILLS', site:'Malmesbury', tech:'tiaan@bc.co.za', date:'2026-12-09', status:'done', sheetDate:'2026-12-09', task:'Service' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time:new Date('2026-12-12T09:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const J = (card, sched) => ({ card, customer:'BB CRANES', site:'Spier', sched, task:'Delivery / supply', startedAt:'2026-12-09T08:00:00.000Z', doneAt:'2026-12-09T09:00:00.000Z', done:true, hrs:1, odo:1050 });
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = Object.assign(ts.sheets || {}, { '2026-12-09':{ date:'2026-12-09', clockIn:'07:30', clockOut:'16:00', firstOdo:1000, lastOdo:1100, status:'submitted', jobs:[J('C125260Q', 'A_J-1'), J('C125269Q', 'A_J-2'), J('C125270Q', 'A_J-3')] } });
    localStorage.setItem('dts-v1', JSON.stringify(ts)); });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000);
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*History\s*$/.test(x.textContent)).click()); await p.waitForTimeout(800);
  await p.click('[data-htab="sign"]'); await p.waitForTimeout(600);
  check('To sign (3), each with "Signed on paper" and "No signature needed"', await p.locator('[data-wnone]').count() === 3 && /To sign \(3\)/.test(await p.innerText('[data-htab="sign"]')) && await p.locator('[data-wpaper]').count() === 3);
  if (SH) await p.screenshot({ path:SH + '/paper-list.png' });
  await p.click('[data-wpaper="2026-12-09|0"]'); await p.waitForTimeout(800);
  check('tapped: the job leaves the list (2 left)', /To sign \(2\)/.test(await p.innerText('[data-htab="sign"]')) && !/C125260Q/.test(await p.innerText('main')));
  check('marked on the time sheet', await p.evaluate(() => !!JSON.parse(localStorage.getItem('dts-v1')).sheets['2026-12-09'].jobs[0].paperSigned));
  await p.click('[data-wnone="2026-12-09|2"]'); await p.waitForTimeout(800); check('No signature needed: leaves the list too (1 left), the hours stay', /To sign \(1\)/.test(await p.innerText('[data-htab="sign"]')) && await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('dts-v1')).sheets['2026-12-09'].jobs[2]; return j.paperSigned.none === true && j.hrs === 1 && j.odo === 1050; }));
  await p.waitForTimeout(1500);
  check('saved to the cloud', !!(DB[U + '/items/sheet-2026-12-09'] && DB[U + '/items/sheet-2026-12-09'].jobs[0].paperSigned), Object.keys(DB).filter(k => /sheet/.test(k)).join(','));
  check('phone: no page errors', !errs.length, errs.join(' | '));
  // Admin
  const ctx2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx2, DB); await ctx2.route(/fonts\.g/, r => r.abort());
  const a = await ctx2.newPage(); const errs2 = []; a.on('pageerror', e => errs2.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-12T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/?xmas=0'); await a.waitForTimeout(4000);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(800);
  const rows = await a.evaluate(() => [...document.querySelectorAll('tr[data-dayrow]')].map(tr => tr.innerText.replace(/\s+/g, ' ')));
  const r1 = rows.find(t => /C125260Q/.test(t)) || '', r2 = rows.find(t => /C125269Q/.test(t)) || '';
  check('Admin: the paper-signed job shows "Signed on paper"', /Signed on paper/.test(r1) && !/Not signed/.test(r1), r1);
  const r3 = rows.find(t => /C125270Q/.test(t)) || ''; check('Admin: "No signature needed" on the third', /No signature needed/.test(r3) && !/Not signed|Signed on paper/.test(r3), r3);
  check('Admin: the other job still "Not signed by the client"', /Not signed by the client/.test(r2), r2);
  if (SH) await a.screenshot({ path:SH + '/paper-admin.png' });
  check('Admin: no page errors', !errs2.length, errs2.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
