// Paper jobs: Inspection / Load test and 6 / 3 monthly are chosen on the paper job page only (not on the New paper job form).
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/paper-type.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const SHOT = process.env.SHOT_DIR;
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1000, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(1500); await p.click('[data-tab="paper"]'); await p.waitForTimeout(1500); await p.click('#pjNewOpen'); await p.waitForTimeout(400);
  check('New paper job form: no Inspection / Load test or 6 / 3 monthly buttons', !(await p.$('[data-pjtype]')) && !(await p.$('[data-pjfreq]')));
  await p.selectOption('#pjTech', { index:1 }); await p.fill('#pjJobNo', '7101'); await p.dispatchEvent('#pjJobNo', 'input'); await p.fill('#pjCust', 'TEST CO'); await p.fill('#pjDate', '2026-12-09');   // job number box: C + number + N / Q (15 Dec)
  for (const id of ['#pjJob', '#pjCust', '#pjDate']) await p.locator(id).dispatchEvent('input'); await p.locator('#pjTech').dispatchEvent('change'); await p.waitForTimeout(300);
  check('Start paper job is ready without choosing the type', !(await p.$eval('#pjGo', b => b.disabled)), await p.innerText('#pjGo'));
  await Promise.all([p.waitForNavigation({ timeout:15000 }).catch(() => {}), p.click('#pjGo')]); await p.waitForTimeout(2500);
  let t = await p.innerText('main');
  check('paper job page asks: "Choose for the lifting machinery" – nothing picked yet', /Choose for the lifting machinery/.test(t) && (await p.$$eval('[data-ptype]', a => a.filter(x => x.classList.contains('primary')).length)) === 0, p.url());
  if (SHOT) await p.locator('section', { has:p.locator('[data-ptype]') }).first().screenshot({ path:SHOT + '/ptype-before.png' });
  await p.click('[data-ptype="LOAD TEST"]'); await p.waitForTimeout(600); t = await p.innerText('main');
  check('Load test picked: 6 monthly / 3 monthly and the previous test date show', /6 monthly/.test(t) && /3 monthly/.test(t) && /Previous test date/.test(t) && !/Choose for the lifting machinery/.test(t));
  if (SHOT) await p.locator('section', { has:p.locator('[data-ptype]') }).first().screenshot({ path:SHOT + '/ptype-after.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
