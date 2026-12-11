// Technician fixes (11 Dec): "All good (A)" on the vehicle check; today's sheet date hidden behind "Other day";
// an office job opens as a summary card (Start job first, then customer, What to do, inventory); Back up / Restore
// moved from History to Home → My profile.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/tech-fixes.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const D = '2026-12-14', SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = {
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-tiaanbccoza/items/settings': { kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123' },
    'jobs/J-1': { card:'C900', customer:'SPIER WINES', site:'Cellar 2', contact:'Johan', order:'PO55', tech:'tiaan@bc.co.za', date:D, time:'08:00', days:1, status:'planned', task:'Inspection', todo:'Inspect all slings in the cellar\nCheck the 2T hoist', notes:'Gate code 1234' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:new Date(D + 'T06:45:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  // the date
  check('today: no date box, "Other day" link instead', await p.locator('#dayPick').count() === 0 && await p.locator('#dayOther').count() === 1 && /Sheet for\s*today/i.test(await p.innerText('main')));
  await p.click('#dayOther'); await p.waitForTimeout(400);
  check('"Other day" shows the date box', await p.locator('#dayPick').count() === 1);
  await p.fill('#dayPick', '2026-12-12'); await p.dispatchEvent('#dayPick', 'change'); await p.waitForTimeout(800);
  check('another day: the date box and Back to today show', await p.locator('#dayPick').count() === 1 && await p.locator('#dayToday').count() === 1);
  await p.click('#dayToday'); await p.waitForTimeout(800);
  check('back to today: hidden again', await p.locator('#dayPick').count() === 0 && await p.locator('#dayOther').count() === 1);
  // the vehicle check
  if (await p.locator('[data-allgood]').count() === 0){ const f = p.locator('#firstOdo, input[inputmode="numeric"]').first(); if (await f.count()) await f.fill('10000'); }
  const allGood = p.locator('[data-allgood]');
  check('vehicle check has "All good (A)"', await allGood.count() === 1, (await p.innerText('main')).slice(0, 400).replace(/\n/g, ' | '));
  if (await allGood.count()){ await allGood.click(); await p.waitForTimeout(200);
    const pressed = await p.$$eval('[data-cond][data-val="A"]', b => b.map(x => x.getAttribute('aria-pressed')));
    check('one tap rates all five parts A', pressed.length === 5 && pressed.every(x => x === 'true'), pressed.join());
    await p.click('[data-cond="Body"][data-val="W"]'); await p.waitForTimeout(100);
    check('a part can still be changed after', await p.getAttribute('[data-cond="Body"][data-val="W"]', 'aria-pressed') === 'true' && await p.getAttribute('[data-cond="Body"][data-val="A"]', 'aria-pressed') === 'false');
    if (SH) await p.screenshot({ path:SH + '/tf-check.png' }); }
  // the office job
  await p.locator('nav button', { hasText:'Schedule' }).click(); await p.waitForTimeout(800);
  if (!await p.locator('[data-schedit="A_J-1"]').count()) await p.getByText('1 job – SPIER WINES').click(); await p.waitForTimeout(500);
  await p.waitForSelector('[data-schedit="A_J-1"]', { state:'attached' }); await p.$eval('[data-schedit="A_J-1"]', b => b.click()); await p.waitForTimeout(800);
  const t = await p.innerText('main');
  check('office job: summary card, no locked form', await p.locator('#schedForm').isHidden() && /SPIER WINES/.test(t) && /Cellar 2/.test(t) && /Johan/.test(t) && /PO55/.test(t), t.slice(0, 600).replace(/\n/g, ' | '));
  check('office job: What to do and notes in the card', /Inspect all slings in the cellar/.test(t) && /Gate code 1234/.test(t));
  const order = await p.evaluate(() => { const i = el => el ? [...document.querySelectorAll('main *')].indexOf(el) : -1;
    const inv = [...document.querySelectorAll('main a, main button')].find(x => /inventory/i.test(x.textContent));
    return { start:i(document.querySelector('[data-schedstart]')), inv:i(inv), cust:i([...document.querySelectorAll('main div')].find(x => x.textContent.trim() === 'SPIER WINES')) }; });
  check('office job: Start job before the inventory button', order.start >= 0 && order.inv > order.start, JSON.stringify(order));
  if (SH) await p.screenshot({ path:SH + '/tf-job.png', fullPage:true });
  // backup
  await p.evaluate(() => { const b = [...document.querySelectorAll('nav button')].find(x => /History/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(800);
  check('History: no Back up / Restore any more', await p.locator('#backupBtn').count() === 0 && await p.locator('#restoreBtn').count() === 0);
  await p.goto(B + '?home=1'); await p.waitForTimeout(2000);
  check('Home → My profile has Back up / restore', await p.locator('#backupLink').count() === 1);
  await p.click('#backupLink'); await p.waitForTimeout(3000);
  check('…which opens the backup screen in the time sheet', await p.locator('#backupBtn').count() === 1 && await p.locator('#restoreBtn').count() === 1, p.url());
  if (SH) await p.screenshot({ path:SH + '/tf-backup.png' });
  check('fits the phone, no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
