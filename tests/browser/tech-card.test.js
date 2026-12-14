// Technician's Unplanned job form (14 Dec): the job card starts with C and the technician picks N (not quoted) or Q (quoted),
// the same as Admin's job form. Saved as C<no>N / C<no>Q. Office (planned) jobs keep their card read-only.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/tech-card.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const D = '2026-12-14', SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza'; const cond = {}; ['Tyres','Windows','Water','Oil','Body'].forEach(k => cond[k] = 'A');
  const DB = {
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    [U + '/items/settings']: { kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123' },
    [U + '/items/sheet-' + D]: { kind:'sheet', date:D, tech:'Tiaan van Tonder', firstOdo:10000, clockIn:'07:00', condition:cond, jobs:[] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:new Date(D + 'T08:45:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const x = document.querySelector('[data-addjob]'); if (x) x.click(); }); await p.waitForTimeout(600);
  check('Unplanned job form: C box with N and Q buttons, N picked', await p.locator('.jcard .pre').innerText().catch(() => '') === 'C' && await p.locator('[data-jcq="N"][aria-pressed="true"]').count() === 1 && await p.locator('[data-jcq="Q"]').count() === 1);
  await p.click('#kInt'); await p.waitForTimeout(300);
  check('internal job: no C box', await p.locator('.jcard').count() === 0);
  await p.click('#kClient'); await p.waitForTimeout(300);
  await p.fill('#cardNo', 'c125300'); await p.dispatchEvent('#cardNo', 'input');
  check('typing a C is dropped (the C is already there); saved value C125300N', await p.inputValue('#cardNo') === '125300' && await p.inputValue('#card') === 'C125300N', await p.inputValue('#card'));
  await p.click('[data-jcq="Q"]');
  check('tap Q → C125300Q, Q highlighted', await p.inputValue('#card') === 'C125300Q' && await p.locator('[data-jcq="Q"][aria-pressed="true"]').count() === 1 && await p.locator('[data-jcq="N"][aria-pressed="true"]').count() === 0);
  await p.fill('#customer', 'BREAKDOWN FARM');
  if (SH) await p.screenshot({ path:SH + '/form.png' });
  await p.click('#jobForm [data-submit]'); await p.waitForTimeout(600);
  if (await p.locator('#arrOdo').count()){ await p.fill('#arrOdo', '10020'); await p.click('#mYes'); }
  await p.waitForTimeout(1200);
  if (0) console.log(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('dts-v1')||'{}').sheets||{})), await p.evaluate(() => (document.getElementById('jobErr')||{}).textContent + ' / modal:' + !!document.getElementById('arrOdo')));
  const saved = await p.evaluate(D => { const s = JSON.parse(localStorage.getItem('dts-v1') || '{}'); const sh = (s.sheets || {})[D] || {}; return (sh.jobs || []).map(j => j.card); }, D);
  check('the job is saved as C125300Q', saved.includes('C125300Q'), JSON.stringify(saved));
  // edit it: the card shows as 125300 with Q picked
  await p.evaluate(() => { const x = [...document.querySelectorAll('button,a')].find(b => /Edit job|Job details|✎/i.test(b.textContent)); if (x) x.click(); }); await p.waitForTimeout(600);
  if (await p.locator('#cardNo').count()) check('editing: shows 125300 with Q picked', await p.inputValue('#cardNo') === '125300' && await p.locator('[data-jcq="Q"][aria-pressed="true"]').count() === 1);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
