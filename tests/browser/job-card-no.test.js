// Job card number (13 Dec): the box starts with C; N (not quoted, default) or Q (quoted) goes at the end.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/job-card-no.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-OLD':{ card:'C125269Q', customer:'BB CRANES', tech:'tiaan@bc.co.za', date:'2026-12-14', status:'planned', task:'Delivery / supply' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-13T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/?xmas=0'); await a.waitForTimeout(3500);
  await a.click('#newJob'); await a.waitForTimeout(500);
  check('the box starts with C, N picked', await a.innerText('.jcard .pre') === 'C' && await a.getAttribute('[data-jcq="N"]', 'aria-pressed') === 'true');
  await a.fill('#edCust', 'NEW CO'); await a.selectOption('#edTask', 'Breakdown'); await a.selectOption('#edTech', { index:1 }).catch(() => {}); await a.fill('#edCard', '125300');
  await a.click('[data-jcq="Q"]'); await a.waitForTimeout(300);
  check('Q picked, number kept', await a.inputValue('#edCard') === '125300' && await a.getAttribute('[data-jcq="Q"]', 'aria-pressed') === 'true' && /Quoted – no hours billed/.test(await a.innerText('main')));
  if (SH) await a.locator('section.card').first().screenshot({ path:SH + '/jobcard-no.png' });
  await a.click('#edSave'); await a.waitForTimeout(1200);
  const saved = Object.values(DB).find(d => d && d.customer === 'NEW CO') || {};
  check('saved as C125300Q', saved.card === 'C125300Q', saved.card);
  await a.click('[data-tab="jobs"]').catch(() => {}); await a.waitForTimeout(500); await a.selectOption('#per', 'all'); await a.waitForTimeout(600);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(400);
  await a.click('[data-edit="J-OLD"]'); await a.waitForTimeout(500);
  check('an existing job opens split: 125269 + Q', await a.inputValue('#edCard') === '125269' && await a.getAttribute('[data-jcq="Q"]', 'aria-pressed') === 'true');
  await a.fill('#edCard', 'c125269'); await a.click('[data-jcq="N"]'); await a.waitForTimeout(300);
  check('a typed C is not doubled', await a.inputValue('#edCard') === '125269');
  await a.click('#edSave'); await a.waitForTimeout(1000);
  check('changed to N: saved C125269N', DB['jobs/J-OLD'].card === 'C125269N', DB['jobs/J-OLD'].card);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
