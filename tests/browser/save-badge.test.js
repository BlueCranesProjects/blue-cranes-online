// 14 Dec: the save badge on weak signal – "Saving…" first; when changes are still on their way after 20 s (phone online), it says
// "Weak signal · n waiting", and tapping it says they are kept on the phone; back to the ✓ cloud once they are saved.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/save-badge.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] }, 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:360, height:640 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  // stand in for the cloud's save reports, so the test can say "2 changes on their way"
  await ctx.addInitScript(() => { window.__cbs = []; window.__sync = st => window.__cbs.forEach(cb => cb(st));
    const iv = setInterval(() => { if (window.Cloud && window.Cloud.onSync && !window.Cloud.__w){ const o = window.Cloud.onSync; window.Cloud.onSync = cb => { window.__cbs.push(cb); return o(cb); }; window.Cloud.__w = 1; clearInterval(iv); } }, 5); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time:new Date('2026-12-14T12:10:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000); await p.waitForFunction(() => window.__cbs && window.__cbs.length > 0, null, { timeout:20000 });
  const txt = () => p.evaluate(() => (document.getElementById('bcSave') || {}).textContent || '');
  await p.evaluate(() => window.__sync({ pending:2, error:null, last:0 })); await p.waitForTimeout(100);
  check('changes on their way: "Saving…"', /Saving/.test(await txt()), await txt());
  await p.clock.runFor(26000); await p.waitForTimeout(100);
  check('after 20 s still not saved: "Weak signal · 2 waiting"', /Weak signal · 2 waiting/.test(await txt()), await txt());
  await p.click('#bcSave'); await p.waitForTimeout(200);
  const tip = await p.innerText('#bcSaveTip').catch(() => '');
  check('tap: kept on this phone since 12:10, goes by itself, don\'t sign out', /2 changes are kept on this phone \(since 12:10\)/.test(tip) && /don't sign out/i.test(tip), tip);
  if (SH) await p.screenshot({ path:SH + '/badge.png' });
  await p.evaluate(() => window.__sync({ pending:0, error:null, last:Date.now() })); await p.waitForTimeout(100);
  check('saved: back to the small ✓ cloud', (await txt()) === '' && await p.evaluate(() => document.getElementById('bcSave').title) === 'Saved');
  await p.evaluate(() => window.__sync({ pending:1, error:null, last:0 })); await p.waitForTimeout(100);
  check('a new change starts again at "Saving…" (the 20 s count starts again)', /Saving/.test(await txt()), await txt());
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
