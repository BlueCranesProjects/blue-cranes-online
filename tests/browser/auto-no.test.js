// 14 Dec: 🔢 Auto no. gives an item the next item number nobody at this client uses yet: the style of the same type's numbers
// (SH 14 → SH 15), or the type's code from 1 (EB 1); never a number already on the client's inventory (this job, other jobs, office register).
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/auto-no.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
  const today = new Date().toISOString().slice(0, 10), id = today + '_C600N', old = '2026-06-01_C400N';
  const rows = [{ id:'a', serial:'SH 13', desc:'BOW SHACKLE', swl:'2000' }, { id:'b', serial:'SH 14', desc:'BOW SHACKLE', swl:'2000' },
    { id:'n1', serial:'', desc:'BOW SHACKLE', swl:'3250' }, { id:'n2', serial:'', desc:'EYE BOLT', swl:'500' }, { id:'n3', serial:'', desc:'EYE BOLT', swl:'500' }, { id:'n4', serial:'', desc:'' }];
  await p.evaluate(([id, old, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'C600N', customer:'NUMBER CO', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({
      [old]:{ id:old, date:'2026-06-01', job:'C400N', customer:'NUMBER CO', location:'Site', tech:'Tiaan van Tonder', task:'Inspection', rows:[{ id:'o1', serial:'SH 15', desc:'BOW SHACKLE', swl:'1000', status:'SAFE' }, { id:'o2', serial:'EB 1', desc:'SOMETHING ELSE', swl:'1' }], savedAt:1 },
      [id]:{ id, date:today, job:'C600N', customer:'NUMBER CO', location:'Site', tech:'Tiaan van Tonder', task:'Inspection', rows, savedAt:2 } })); }, [id, old, today, rows]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Open all/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await p.waitForTimeout(300);
  const ser = i => p.evaluate(([id, i]) => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[i].serial, [id, i]);
  const click = async i => { await p.evaluate(i => { const x = document.querySelector('[data-autono="' + i + '"]'); if (!x) throw new Error('no button ' + i); x.click(); }, i); await p.waitForTimeout(400); await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await p.waitForTimeout(200); };
  check('Auto no. only on items without a number', await p.locator('[data-autono]').count() === 4 && await p.locator('[data-autono="0"]').count() === 0);
  if (SH) { await p.locator('[data-autono="2"]').scrollIntoViewIfNeeded(); await p.screenshot({ path:SH + '/btn.png' }); }
  await click(2);
  check('shackle: SH 13, SH 14 here and SH 15 on an older job → SH 16', await ser(2) === 'SH 16', await ser(2));
  await click(3);
  check('first eye bolt: no eye bolt numbers yet → EB 1 is taken (by another item) → EB 2', await ser(3) === 'EB 2', await ser(3));
  await click(4);
  check('next eye bolt follows: EB 3', await ser(4) === 'EB 3', await ser(4));
  await p.evaluate(() => { const x = document.querySelector('[data-autono="5"]'); x.click(); }); await p.waitForTimeout(300);
  check('no description: asks for it first, no number', await ser(5) === '');
  if (SH) { await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await p.locator('#s3').scrollIntoViewIfNeeded(); await p.screenshot({ path:SH + '/after.png' }); }
  // Copy last: the copy gets the next free number when the last item has one
  const before = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows.length, id);
  await p.evaluate(() => { const x = document.getElementById('copy'); if (x) x.click(); }); await p.waitForTimeout(500);
  const rowsNow = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows, id);
  check('Copy last of an item without a number: the copy has no number', rowsNow.length === before + 1 && rowsNow[rowsNow.length - 1].serial === '', JSON.stringify(rowsNow.slice(-1)));
  await p.evaluate(id => { const all = JSON.parse(localStorage.getItem('bco-equipment')); const rs = all[id].rows; rs[rs.length - 1].serial = 'SH 16B'; rs[rs.length - 1].desc = 'BOW SHACKLE'; rs.push({ id:'z', serial:'EB 3', desc:'EYE BOLT', swl:'500' }); rs.splice(rs.length - 2, 1); localStorage.setItem('bco-equipment', JSON.stringify(all)); }, id);
  await p.reload(); await p.waitForTimeout(2500);
  await p.evaluate(() => { const x = document.getElementById('copy'); if (x) x.click(); }); await p.waitForTimeout(500);
  const last = await p.evaluate(id => { const rs = JSON.parse(localStorage.getItem('bco-equipment'))[id].rows; return rs[rs.length - 1]; }, id);
  check('Copy last of EB 3 → the copy is EB 4 (same description)', last.serial === 'EB 4' && last.desc === 'EYE BOLT', JSON.stringify(last));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
