// Full backup: Admin's "Full backup now" and the office PC's Friday run (?backup=auto) save ALL the app's data
// (jobs, everybody's items, office records, client inventories, settings, admins) in BC-FULL-BACKUP_<date>.zip.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/full-backup.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'full-'));
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:'data:image/png;base64,AAAA' },
    [U + '/items/eq-2026-12-01_7001']: { kind:'equipment', id:'2026-12-01_7001', date:'2026-12-01', job:'7001', customer:'SPIER WINES', rows:[{ id:'c1', serial:'CB-01', desc:'Chain block', status:'SAFE' }] },
    [U + '/items/sheet-2026-12-01']: { kind:'sheet', date:'2026-12-01', jobs:[{ card:'7001', customer:'SPIER WINES' }] },
    'jobs/J-7001': { card:'7001', customer:'SPIER WINES', tech:'tiaan@bc.co.za', date:'2026-12-01', status:'done', task:'Load test' },
    'jobs/J-7002': { card:'7002', customer:'DISTELL', tech:'tiaan@bc.co.za', date:'2026-12-02', status:'planned', task:'Service' },
    'office/eq-paper-2026-11-20_6001-1': { kind:'equipment', paper:true, job:'6001', customer:'KWV', rows:[{ id:'p1', serial:'SH-1', desc:'Shackle', status:'SAFE' }] },
    'office/reg-edit-kwv-x': { kind:'regedit', client:'kwv', fields:{ loc:'Store' } },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] },
    'settings/email': { url:'https://script.example/exec', v:3 },
    'register/spier-wines': { name:'SPIER WINES', items:[{ k:'cb-01', serial:'CB-01' }] } };
  const run = async (url, friday) => {
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    if (friday) await ctx.addInitScript(() => { const T = new Date('2026-12-11T05:45:00+02:00').getTime(), D = Date, off = D.now() - T; window.Date = class extends D { constructor(...a){ super(...(a.length ? a : [D.now() - off])); } static now(){ return D.now() - off; } }; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); const dls = []; p.on('download', d => dls.push(d));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.goto(B + url); await p.waitForTimeout(2500); return { ctx, p, errs, dls }; };
  const unzip = async (d, name) => { const fp = path.join(OUT, name); await d.saveAs(fp); const dir = fs.mkdtempSync(path.join(OUT, 'x-')); execFileSync('unzip', ['-q', fp, '-d', dir]); return dir; };
  // 1. Admin → Export → Full backup now
  { const { ctx, p, errs, dls } = await run('admin/', false);
    await p.click('[data-tab="techs"]').catch(() => {}); await p.waitForTimeout(400); await p.click('[data-tab="export"]').catch(() => {}); await p.waitForTimeout(1200);
    const t0 = await p.innerText('main'); check('Admin shows the full backup line (none yet) and the button', /Full backup \(everything in the app\):\s*none yet/.test(t0) && await p.locator('#bkFull').count() === 1);
    await p.click('#bkFull'); for (let i = 0; i < 40 && !dls.length; i++) await p.waitForTimeout(250);
    const d = dls.find(x => /^BC-FULL-BACKUP_\d{4}-\d{2}-\d{2}\.zip$/.test(x.suggestedFilename()));
    check('saves BC-FULL-BACKUP_<date>.zip', !!d, dls.map(x => x.suggestedFilename()).join(', '));
    if (d) { const dir = await unzip(d, 'full.zip'); const j = JSON.parse(fs.readFileSync(path.join(dir, 'blue-cranes-data.json'), 'utf8')), C = j.collections;
      check('jobs, office, settings, register, admins all in it', C.jobs.length === 2 && C.office.length >= 2 && C.settings.length === 2 && C.register.length === 1 && C.admins.length === 1, JSON.stringify(j.counts));
      const t = C.users.find(u => u.id === 'u-tiaanbccoza');
      check('every person with all their items (inventory, time sheet, profile)', !!t && t.items.length === 3 && t.items.some(i => i.id === 'eq-2026-12-01_7001' && i.data.rows[0].serial === 'CB-01') && t.items.some(i => i.data.kind === 'sheet'), t ? t.items.map(i => i.id).join(',') : 'no user');
      check('paper jobs and client inventory corrections (office) are in it', C.office.some(o => o.id === 'eq-paper-2026-11-20_6001-1') && C.office.some(o => o.id === 'reg-edit-kwv-x'));
      check('READ ME.txt explains the file', /full backup of/.test(fs.readFileSync(path.join(dir, 'READ ME.txt'), 'utf8'))); }
    await p.waitForTimeout(800); const t1 = await p.innerText('main');
    check('Admin now shows the last full backup', /Full backup \(everything in the app\):\s*last .* 2 jobs/.test(t1), (t1.match(/Full backup \(everything.*/) || [''])[0]);
    // switch off the daily job PDFs
    await p.uncheck('#bkPdfDaily'); await p.waitForTimeout(500);
    check('the daily job PDFs can be switched off (saved for everyone)', (DB['office/backup-settings'] || {}).pdfDaily === false || await p.evaluate(async () => ((await window.Cloud.getItem('backup-settings')) || {}).pdfDaily === false));
    check('no page errors', !errs.length, errs.join(' | '));
    await p.screenshot({ path:path.join(process.env.SHOT_DIR || OUT, 'full-admin.png'), fullPage:false }); await ctx.close(); }
  // 2. the office PC on a Friday morning (daily PDFs switched off): only the full backup, then the DONE note; the window has its "BC Backup" title
  { const { ctx, p, errs, dls } = await run('admin/?backup=auto', true);
    for (let i = 0; i < 60 && !dls.some(x => /BC-BACKUP_DONE_/.test(x.suggestedFilename())); i++) await p.waitForTimeout(250);
    const names = dls.map(x => x.suggestedFilename());
    check('Friday: full backup zip, then the DONE note', names.some(n => /^BC-FULL-BACKUP_2026-12-11\.zip$/.test(n)) && /^BC-BACKUP_DONE_2026-12-11\.txt$/.test(names[names.length - 1] || ''), names.join(', '));
    const dn = dls.find(x => /DONE/.test(x.suggestedFilename())); if (dn) { const fp = path.join(OUT, 'done.txt'); await dn.saveAs(fp); const tx = fs.readFileSync(fp, 'utf8');
      check('DONE note: daily PDFs off, full backup made, OK', /Daily job PDFs: switched off/.test(tx) && /Full backup: BC-FULL-BACKUP_2026-12-11\.zip/.test(tx) && /OK/.test(tx), tx.replace(/\r?\n/g, ' | ')); }
    check('the window title starts with "BC Backup" (so the office PC can close it)', /^BC Backup done/.test(await p.title()), await p.title());
    check('no page errors', !errs.length, errs.join(' | ')); await ctx.close(); }
  // 3. Restore from backup: something was deleted and something changed since the backup → only the missing ones come back
  { const zipPath = path.join(OUT, 'full.zip');
    delete DB['jobs/J-7002']; delete DB['users/u-tiaanbccoza/items/sheet-2026-12-01']; delete DB['office/reg-edit-kwv-x'];
    DB['jobs/J-7001'].status = 'changed-after-backup';
    const { ctx, p, errs } = await run('admin/', false);
    await p.click('[data-tab="techs"]').catch(() => {}); await p.waitForTimeout(400); await p.click('[data-tab="export"]').catch(() => {}); await p.waitForTimeout(1200);
    await p.setInputFiles('#rsFile', zipPath); await p.waitForTimeout(1200);
    let t = await p.innerText('#rsCard'); check('restore: shows what is in the backup', /In it: 2 jobs/.test(t) && /saved items/.test(t), t.replace(/\n/g, ' | ').slice(0, 200));
    await p.click('#rsCheck'); await p.waitForTimeout(2500); t = await p.innerText('#rsCard');
    check('restore: finds exactly what is missing (1 job, 1 office record, 1 saved item)', /Missing in the app now: 1 jobs, 1 office records \(paper jobs, corrections\), 1 saved items/.test(t), (t.match(/Missing.*/) || [t.slice(0, 160)])[0]);
    await p.click('#rsSure'); await p.waitForTimeout(300); await p.click('#rsGo'); await p.waitForTimeout(3000); t = await p.innerText('#rsCard');
    check('restore: puts back 3 records', /Put back 3 records/.test(t), (t.match(/Put back.*/) || [''])[0]);
    const now = await p.evaluate(async () => ({ j2:await window.Cloud.restoreDoc(['jobs', 'J-7002'], {}), j1:(await window.Cloud.allJobs()).find(j => j.id === 'J-7001') }));
    check('the deleted job is back; the job changed after the backup is NOT overwritten', now.j2 === 'there' && now.j1 && now.j1.status === 'changed-after-backup', JSON.stringify(now.j1 && now.j1.status));
    check('the time sheet and the correction are back', !!DB['users/u-tiaanbccoza/items/sheet-2026-12-01'] && !!DB['office/reg-edit-kwv-x'] || await p.evaluate(async () => !!(await window.Cloud.getItemOf('u-tiaanbccoza', 'sheet-2026-12-01'))));
    await p.click('#rsCheck').catch(() => {}); await p.waitForTimeout(400);
    await p.setInputFiles('#rsFile', zipPath); await p.waitForTimeout(1000); await p.click('#rsCheck'); await p.waitForTimeout(2500);
    check('checking again: nothing is missing', /Nothing is missing/.test(await p.innerText('#rsCard')));
    await p.locator('#rsCard').evaluate(e => e.scrollIntoView({ block:'start' })); await p.screenshot({ path:path.join(process.env.SHOT_DIR || OUT, 'restore.png') });
    check('restore: no page errors', !errs.length, errs.join(' | ')); await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
