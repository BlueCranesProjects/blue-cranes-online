// 15 Dec: Client inventories – an item with its own report (forklift F…, crane CR…, man cage MC… …) has ⬇ Report: Admin downloads that report.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/reg-report.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-11-25';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-1':{ card:'C124776', customer:'Cellar Co', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Inspection' },
    [U + '/items/eq-' + D + '_C124776']:{ kind:'equipment', id:D + '_C124776', sched:'A_J-1', date:D, job:'C124776', customer:'Cellar Co', location:'Cellar', tech:'Tiaan van Tonder', task:'Inspection', savedAt:1,
      rows:[{ id:'r1', serial:'S4207', desc:'FORKLIFT', make:'Toyota', swl:'1250', status:'SAFE', t:1, report:{ no:'F124776.2', type:'INSPECTION' } }, { id:'r2', serial:'SH 1', desc:'SHACKLE', swl:'1000', status:'SAFE', t:1 }] },
    [U + '/items/fl-1']:{ kind:'forklift', job:'C124776', savedAt:5, state:{ type:'INSPECTION', batt:{ min:'', max:'' }, crack:'', wr:{ insp:false, load:false }, chain:{ ln:'', lm:'', rn:'', rm:'' }, fork:{ lv:'', lh:'', rv:'', rh:'', l2v:'', l2h:'', r2v:'', r2h:'' },
      f:{ docno:'F124776.2', jobno:'C124776', customer:'Cellar Co', date:D, serial:'S4207', make:'Toyota', model:'8FBE15', swl:'1250', location:'Cellar' }, res:Array(80).fill('ok'), val:Array(80).fill(''), note:Array(80).fill(''), status:'SAFE', photo:{}, sig:{ sigEng:null, sigCust:null, sigUt:null } } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1300, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-15T08:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3000);
  await a.click('[data-tab="clients"]'); await a.waitForTimeout(500); const rb = a.locator('#regRefresh'); if (await rb.count()) await rb.click(); await a.waitForTimeout(5000);
  await a.locator('[data-regc]').first().click(); await a.waitForTimeout(800);
  check('the forklift has ⬇ Report, the shackle (no report) not', await a.locator('tr:has-text("S4207") [data-regrep]').count() === 1 && await a.locator('tr:has-text("SH 1") [data-regrep]').count() === 0);
  if (SH) await a.locator('tr:has-text("S4207")').screenshot({ path:SH + '/row.png' });
  const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }), a.locator('tr:has-text("S4207") [data-regrep]').click()]);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rr-')), 'r.pdf'); await dl.saveAs(out);
  const txt = execFileSync('pdftotext', ['-layout', out, '-']).toString();
  check('the forklift report downloads (F124776.2, S4207)', /F124776\.2/.test(txt) && /S4207/.test(txt), dl.suggestedFilename() + ' · ' + txt.replace(/\s+/g, ' ').slice(0, 160));
  if (SH) await a.locator('#regReps').evaluate(e => e.closest('.card, section') ? e.closest('.card, section').scrollIntoView() : 0).catch(() => {});
  if (SH) await a.screenshot({ path:SH + '/reps.png' });
  // 20 Dec: 📋 Current reports – all the items' reports in one PDF
  { const t = await a.innerText('#regReps'); check('📋 Current reports (1) button on the client', /Current reports \(1\)/.test(t), t); }
  { const [d2] = await Promise.all([a.waitForEvent('download', { timeout:60000 }), a.click('#regReps')]);
    const o2 = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rr-')), 'r2.pdf'); await d2.saveAs(o2); const t2 = execFileSync('pdftotext', ['-layout', o2, '-']).toString();
    check('Current reports downloads one PDF with the forklift report', /F124776\.2/.test(t2) && /^Reports_Cellar_Co/.test(d2.suggestedFilename()), d2.suggestedFilename()); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
