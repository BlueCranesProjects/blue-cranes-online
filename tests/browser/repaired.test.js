// 17 Dec: after repairs – Admin sets Safe / Unsafe with the repair date, job no and who repaired it; the inventory updates; 📄 Repair cert.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const cp = require('child_process'), os = require('os'), fs = require('fs'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-01';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 123' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:{ kind:'equipment', id:D + '_C125100N', date:D, job:'C125100N', customer:'REPAIR FOODS', location:'Paarl', tech:'Tiaan van Tonder', task:'Load test', rows:[
      { id:'a', serial:'CB7', desc:'CHAIN BLOCK', make:'YALE', swl:'2000', status:'UNSAFE', reason:'Hook latch broken', at:D + 'T09:00:00' },
      { id:'b', serial:'SH4', desc:'SHACKLE BOW', swl:'3250', status:'UNSAFE', reason:'Pin bent', at:D + 'T09:05:00' },
      { id:'c', serial:'CB8', desc:'CHAIN BLOCK', swl:'1000', status:'SAFE', at:D + 'T09:10:00' } ],
      signoff:{ name:'Piet', sig:SIG, at:D + 'T10:00:00.000Z' } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:new Date('2026-12-17T09:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(3000);
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000); await p.click('[data-regc="REPAIR FOODS"]'); await p.waitForTimeout(800);
  const key = sn => p.evaluate(s => { const b = [...document.querySelectorAll('[data-regedit]')].find(x => (x.getAttribute('aria-label') || '').includes(s)); return b && b.dataset.regedit; }, sn);
  // the chain block: Safe after repairs
  const kc = await key('CB7'); await p.click('[data-regedit="' + kc + '"]'); await p.waitForTimeout(500);
  check('edit box has 🔧 After repairs with Unsafe selected', /After repairs/.test(await p.innerText('#rpBox')) && await p.getAttribute('[data-rpst="UNSAFE"]', 'aria-pressed') === 'true');
  await p.click('[data-rpst="SAFE"]'); await p.waitForTimeout(300);
  check('Safe fills in today as the repair date', await p.inputValue('#rpDate') === '2026-12-17', await p.inputValue('#rpDate'));
  await p.fill('#rpDate', '2026-12-16'); await p.fill('#rpJob', 'c125500n'); await p.selectOption('#rpBy', 'u-tiaanbccoza');
  if (SH) await p.locator('#regEdCard').screenshot({ path:SH + '/rp-edit.png' });
  await p.click('#reSave'); await p.waitForTimeout(2500);
  const row = async sn => p.evaluate(s => { const tr = [...document.querySelectorAll('tbody tr')].find(x => x.cells[0] && x.cells[0].innerText.trim() === s); return tr ? tr.innerText.replace(/\s+/g, ' ') : ''; }, sn);
  const r1 = await row('CB7');
  check('inventory: CB7 now Safe, 🔧 Repaired (Wed, )?16 Dec 2026 · Tiaan van Tonder · job C125500N', /Safe/i.test(r1) && !/Hook latch broken/.test(r1) && /🔧 Repaired (Wed, )?16 Dec 2026 · Tiaan van Tonder · job C125500N/.test(r1), r1);
  if (SH) await p.locator('table').first().screenshot({ path:SH + '/rp-list.png' });
  // the repair certificate
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout:30000 }).catch(() => null), p.click('[data-regrpcert="' + kc + '"]')]);
  await p.waitForTimeout(500); console.log('toast:', await p.evaluate(() => [...document.querySelectorAll('.toast,#toast,[role=status]')].map(x => x.textContent).join(' | ')));
  let txt = ''; if (dl){ const o = os.tmpdir() + '/rp.pdf'; await dl.saveAs(o); txt = cp.execSync('pdftotext -layout ' + o + ' -').toString(); if (SH) fs.copyFileSync(o, SH + '/rp.pdf'); }
  check('📄 Repair cert: one certificate for CB7, SAFE, job C125500N, Tiaan', /CB7/.test(txt) && /SAFE FOR USE/.test(txt) && !/UNSAFE/.test(txt) && /C125500N/.test(txt) && /TIAAN VAN TONDER|Tiaan van Tonder/i.test(txt), (dl && dl.suggestedFilename()) + ' | ' + txt.replace(/\s+/g, ' ').slice(0, 300));
  check('📄 Repair cert: previous test date = the last test (01/12/2026)', /PREVIOUS TEST DATE:\s+01\/12\/2026/.test(txt), (txt.match(/PREVIOUS TEST DATE.*$/m) || [''])[0]);
  check('📄 Repair cert: dated the repair date', /16\/12\/2026|16 DEC(EMBER)? 2026|DECEMBER 2026/i.test(txt), (txt.match(/[^\n]*2026[^\n]*/) || [''])[0]);
  // the shackle: still unsafe needs a reason; then Safe – no longer condemned
  const ks = await key('SH4'); await p.click('[data-regedit="' + ks + '"]'); await p.waitForTimeout(500);
  await p.fill('#rpWhy', ''); await p.fill('#rpDate', '2026-12-16'); await p.locator('#rpWhy').dispatchEvent('input'); await p.click('#reSave'); await p.waitForTimeout(500);
  check('Unsafe after repairs needs a reason', /why it is still unsafe/.test(await p.innerText('#reWarn')), await p.innerText('#reWarn'));
  await p.click('[data-rpst="SAFE"]'); await p.waitForTimeout(300); await p.click('#reSave'); await p.waitForTimeout(2500);
  const r2 = await row('SH4');
  check('inventory: SH4 (condemned rule) Safe after replacement, not condemned – 🔁 Replaced, 📄 Replacement cert', /Safe/i.test(r2) && !/CONDEMNED|Pin bent/i.test(r2) && /🔁 Replaced (Wed, )?16 Dec 2026/.test(r2) && /Replacement cert/.test(r2), r2);
  // 🖨 Inventory PDF: the list as it is now, after the repairs (rule: README "Client inventories – updated inventory PDF")
  { const [dl2] = await Promise.all([p.waitForEvent('download', { timeout:30000 }).catch(() => null), p.click('#regPdf')]); let t2 = '';
    if (dl2){ const o = os.tmpdir() + '/inv.pdf'; await dl2.saveAs(o); t2 = cp.execSync('pdftotext -layout ' + o + ' -').toString().replace(/\s+/g, ' '); if (SH){ fs.copyFileSync(o, SH + '/inv.pdf'); cp.execSync('pdftoppm -png -r 70 -f 1 -l 1 ' + o + ' ' + SH + '/inv'); } }
    check('🖨 Inventory PDF: census layout dated this month, CB7 and SH4 with REPAIRED / REPLACED 16/12/2026', /CENSUS OF LIFTING EQUIPMENT/.test(t2) && /DECEMBER 2026/.test(t2) && /CB7/.test(t2) && /REPAIRED 16\/12\/2026/.test(t2) && /REPLACED 16\/12\/2026/.test(t2) && /^Inventory_.*\.pdf$/.test(dl2 && dl2.suggestedFilename()), (dl2 && dl2.suggestedFilename()) + ' | ' + t2.replace(/\s+/g, ' ').slice(0, 500)); }
  // 🕘 History: the repairs as their own dated line, with the updated inventory and the repair certificates
  { await p.click('#regHist'); await p.waitForTimeout(2500); const ht = await p.evaluate(() => [...document.querySelectorAll('div')].filter(d => /History –/.test(d.textContent) && d.querySelector('[data-hupd]')).map(d => d.innerText).pop() || document.body.innerText);
    check('History: 🔧 Repairs · job C125500N on 16 Dec, CB7 repaired, SH4 replaced, Updated inventory + Repair cert CB7', /🔧 Repairs · job C125500N/.test(ht) && /16 Dec 2026/.test(ht) && /CB7 repaired/.test(ht) && /SH4 replaced/.test(ht) && /Updated inventory/.test(ht) && /Repair cert CB7/.test(ht), ht.replace(/\s+/g, ' ').slice(0, 600));
    if (SH) await p.screenshot({ path:SH + '/rephist.png' });
    const [dl3] = await Promise.all([p.waitForEvent('download', { timeout:30000 }).catch(() => null), p.click('[data-hupd]')]);
    check('History: 🖨 Updated inventory downloads the inventory PDF', !!dl3 && /^Inventory_.*\.pdf$/.test(dl3.suggestedFilename()), dl3 && dl3.suggestedFilename()); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
