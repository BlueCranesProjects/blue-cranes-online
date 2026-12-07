// Admin → Email: version 3 of the Google script sends the office a hidden copy; version 2 shows "update the script".
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/mail-copy.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    'settings/email': { url:'https://script.example/exec', v:2, fromName:'Blue Cranes', replyTo:'' } };
  for (const [ver, w] of [[2, 1200], [3, 1200], [3, 390]]) {
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    await ctx.route('https://script.example/**', r => r.fulfill({ contentType:'application/json', body:JSON.stringify({ ok:true, service:'Blue Cranes email', version:ver }) }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.goto(B + 'admin/'); await p.waitForTimeout(1500); await p.click('[data-tab="techs"]'); await p.waitForTimeout(500); await p.click('[data-tab="mail"]'); await p.waitForTimeout(2500);
    const t = await p.innerText('main');
    if (ver === 2) {
      check('version 2: still secure, and asks to update the script for the office copy', /Secure script \(version 2\)/.test(t) && /Update the script .*reports\.bluecranes@gmail\.com/.test(t));
      check('version 2: set-up steps stay open', /set up \(once/i.test(t));
      const scr = await p.evaluate(async () => (await (await fetch('email-script.gs')).text()));
      check('the script to copy is version 3 with the office copy', /version: 3 \}/.test(scr) && /COPY_TO = 'reports\.bluecranes@gmail\.com'/.test(scr) && /opts\.bcc = COPY_TO/.test(scr));
      await p.screenshot({ path:process.env.SHOT_DIR ? process.env.SHOT_DIR + '/mail-v2.png' : '/dev/null' });
    } else {
      check(w + ' px: version 3 folds to one line: switched on, secure', /Switched on · 🔒 Secure/.test(t) && !/Update the script/.test(t));
      await p.click('#mlOpen'); await p.waitForTimeout(300);
      check(w + ' px: settings say a copy goes to reports.bluecranes@gmail.com', /A copy of every client email goes to reports\.bluecranes@gmail\.com/.test(await p.innerText('main')));
      if (w === 390) await p.screenshot({ path:process.env.SHOT_DIR ? process.env.SHOT_DIR + '/mail-v3-phone.png' : '/dev/null', fullPage:true });
    }
    check(w + ' px v' + ver + ': page not wider than the screen; no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
    await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
