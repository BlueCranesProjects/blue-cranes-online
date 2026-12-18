// 16 Dec: What's new – shown once in Admin after an update; 🆕 opens it again.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } });
  await fake(ctx, { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' } });
  await ctx.addInitScript(() => { window.__noNews = false; });
  await ctx.route(/fonts\.g/, r => r.abort()); const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  // this computer last saw an older version: it gets the changes since then
  const vs = await (async () => { await a.goto(B + 'shared/news.js'); return a.evaluate(() => { eval(document.body.innerText); return window.BC_NEWS.map(n => n.v); }); })();
  await a.goto(B); await a.evaluate(v => localStorage.setItem('bco-news-seen', v), vs[3]); await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const box = await a.innerText('#newsBox').catch(() => '');
  check('after an update: What\'s new opens with the 3 newer versions', /What's new/.test(box) && box.includes(vs[0]) && box.includes(vs[2]) && !box.includes(vs[3] + '\n'), box.split('\n').slice(0, 3).join(' | '));
  if (SH) await a.screenshot({ path:SH + '/news.png' });
  await a.click('#newsOk'); await a.waitForTimeout(300);
  check('Got it closes it and remembers the version', !(await a.locator('#newsBox').count()) && await a.evaluate(() => localStorage.getItem('bco-news-seen') === window.BC_NEWS[0].v));
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  check('next time: not shown again', !(await a.locator('#newsBox').count()));
  await a.click('#newsBtn'); await a.waitForTimeout(300);
  check('🆕 opens it again', await a.locator('#newsBox').count() === 1);
  await a.click('#newsOk'); await a.evaluate(() => localStorage.removeItem('bco-news-seen')); await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const first = await a.innerText('#newsBox').catch(() => '');
  check('a computer that never looked: only the latest version', first.includes(vs[0]) && !first.includes('\n' + vs[1] + '\n'), first.split('\n').slice(0, 4).join(' | '));
  // the technician's phone: the changes for technicians since the phone last looked (versions with nothing for them are left out)
  const t = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 } });
  await fake(t, { 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' } });
  await t.addInitScript(() => { window.__noNews = false; }); await t.route(/fonts\.g/, r => r.abort());
  const p = await t.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  const tv = await (async () => { await p.goto(B + 'shared/news.js'); return p.evaluate(() => { eval(document.body.innerText); return window.BC_NEWS.map(n => ({ v:n.v, t:!!(n.tech && n.tech.length) })); }); })();
  // a version the phone saw with at least one newer technician change after it (office-only releases in between are fine)
  const old = tv.find((n, i) => i >= 3 && tv.slice(0, i).some(x => x.t)) || tv[tv.length - 1];
  await p.goto(B); await p.evaluate(v => localStorage.setItem('bco-news-seen-tech', v), old.v); await p.goto(B + 'timesheet/'); await p.waitForTimeout(3500);
  const tb = await p.innerText('#newsBox').catch(() => '');
  const want = tv.slice(0, tv.findIndex(n => n.v === old.v)).filter(n => n.t).map(n => n.v), skip = tv.slice(0, tv.findIndex(n => n.v === old.v)).filter(n => !n.t).map(n => n.v);
  check('phone: What\'s new shows the technician changes since last time', want.length && want.every(v => tb.includes(v)) && skip.every(v => !tb.includes('\n' + v + '\n')), want.join(',') + ' | ' + tb.split('\n').slice(0, 4).join(' | '));
  if (SH) await p.screenshot({ path:SH + '/news-tech.png' });
  await p.click('#newsOk'); await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  check('phone: not shown again after Got it', !(await p.locator('#newsBox').count()));
  await t.close();
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
