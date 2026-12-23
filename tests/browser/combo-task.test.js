// 14 Dec: combined tasks (e.g. "Installation / repairs + Load test") get the client's inventory and certificates; Admin can change the task
// of a finished job (✎ Task); a job whose task gets no certificates has no Certificates button, and the message says why.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/combo-task.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-12';
  const rows = [{ id:'r1', serial:'DH 1', desc:'OVERHEAD CRANE', make:'DEMAG', swl:'2000', status:'SAFE', t:1 }, { id:'r2', serial:'DH 2', desc:'OVERHEAD CRANE', make:'DEMAG', swl:'2000', status:'SAFE', t:1 }];
  const DB = { 'admins/a@bc.co.za':{ owner:true },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 1' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-DH':{ card:'C125308', order:'4502911868', customer:'Durbanville Hills', site:'Durbanville', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Installation / repairs', doneAt:D + 'T12:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125308']:{ kind:'equipment', id:D + '_C125308', sched:'A_J-DH', date:D, job:'C125308', customer:'Durbanville Hills', location:'Durbanville', tech:'Tiaan van Tonder', task:'Installation / repairs', savedAt:1, rows },
    [U + '/items/crane-DH1']:{ kind:'crane', job:'C125308', state:{ type:'LOAD TEST', f:{ jobno:'C125308', serial:'DH 1', customer:'Durbanville Hills' } } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-14T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const open = async () => { await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(500); };
  await a.selectOption('#per', 'all'); await a.waitForTimeout(600); await open();
  check('helpers: combined task has inventory, repairs alone not', await a.evaluate(() => BC.taskHasInv('Installation / repairs + Load test') && !BC.taskHasInv('Installation / repairs') && BC.taskAllIn('Installation / repairs', ['Installation / repairs']) && !BC.taskAllIn('Installation / repairs + Load test', ['Installation / repairs'])));
  check('repairs job: inventory shows, but no Certificates button', await a.locator('[data-invpdf="J-DH"]').count() === 1 && await a.locator('[data-certs="J-DH"]').count() === 0);
  check('finished job has ✎ Task', await a.locator('[data-chtask="J-DH"]').count() === 1);
  // the crane report on this repairs job → a warning with + Add Load test (we change the task with ✎ Task below instead)
  check('warning: reports on a repairs job, with + Add Load test', /report done on an Installation \/ repairs job/.test(await a.innerText('.ltwarn').catch(() => '')) && await a.locator('[data-addlt="J-DH"]').count() === 1, await a.innerText('.ltwarn').catch(() => 'none'));
  if (SH) await a.locator('tr[data-dayrow="' + D + '"]').first().screenshot({ path:SH + '/warn.png' });

  await a.click('[data-chtask="J-DH"]'); await a.waitForTimeout(300);
  const opts = await a.$$eval('#ctSel option', o => o.map(x => x.textContent));
  check('task list has the combinations', ['Inspection + Load test', 'Service + Load test', 'Installation / repairs + Load test', 'Breakdown + Load test'].every(t => opts.includes(t)), opts.join(' | '));
  if (SH) await a.locator('#chTask > div').screenshot({ path:SH + '/task.png' });
  await a.selectOption('#ctSel', 'Installation / repairs + Load test'); await a.click('#ctSave'); await a.waitForTimeout(1500);
  check('saved on the job (old task kept as taskWas)', DB['jobs/J-DH'].task === 'Installation / repairs + Load test' && DB['jobs/J-DH'].taskWas === 'Installation / repairs', JSON.stringify(DB['jobs/J-DH'].task));
  await open();
  check('now the Certificates button shows, and the warning is gone', await a.locator('[data-certs="J-DH"]').count() === 1 && await a.locator('.ltwarn').count() === 0);
  if (SH) await a.locator('tr[data-dayrow="' + D + '"]').first().screenshot({ path:SH + '/row.png' });
  const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }), a.click('[data-certs="J-DH"]')]);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'combo-')), 'c.pdf'); await dl.saveAs(out);
  const txt = execFileSync('pdftotext', ['-layout', out, '-']).toString();
  const pages = (txt.match(/\f/g) || []).length;
  check('2 load test certificates for the two cranes', /LOAD TEST/i.test(txt) && /DH 1/.test(txt) && /DH 2/.test(txt), 'pages ' + pages + ' · ' + txt.slice(0, 200).replace(/\s+/g, ' '));
  if (SH) { try { execFileSync('pdftoppm', ['-r', '50', '-png', '-f', '1', '-l', '1', out, SH + '/cert']); } catch(e){} }
  // new job form: a combination shows the Inspections (3 / 6 monthly) choice
  await a.click('#newJob'); await a.waitForTimeout(500); await a.selectOption('#edTask', 'Service + Load test'); await a.waitForTimeout(300);
  check('new job: Service + Load test shows the inspections choice', await a.locator('#edFreq').count() === 1);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
