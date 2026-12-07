// Admin: a new Inspection job starts on "Sign the existing certificates (no new ones)"; an existing job keeps what it was saved with.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/sign-default.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'jobs/J-C800': { card:'C800', customer:'Spier Wines', tech:'tiaan@bc.co.za', date:today, days:1, status:'planned', task:'Inspection' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
  // a new job
  await p.click('#newJob'); await p.waitForTimeout(600);
  await p.selectOption('[data-ed="task"]', 'Inspection'); await p.waitForTimeout(400);
  check('new Inspection job: Certificates starts on "Sign the existing certificates"', await p.inputValue('#edFreqS') === '1', await p.inputValue('#edFreqS').catch(() => 'no box'));
  await p.selectOption('[data-ed="task"]', 'Load test'); await p.waitForTimeout(300);
  check('Load test job: no Certificates choice', await p.locator('#edFreqS').count() === 0);
  await p.click('#edCancel').catch(() => {}); await p.goto(B + 'admin/'); await p.waitForTimeout(2000);
  // an existing Inspection job saved before (no sign) keeps "New certificates"
  await p.click('[data-edit="J-C800"]'); await p.waitForTimeout(600);
  check('existing Inspection job saved with new certificates keeps "New certificates"', await p.inputValue('#edFreqS') === '');
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
