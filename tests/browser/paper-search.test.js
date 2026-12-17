// Admin → Paper jobs: the search box (same look as every search box) finds by client, job no, technician, site or item no.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/paper-search.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const pj = (id, cust, job, tech, site, nos) => ({ kind:'paper', id, paper:true, paperType:'INSPECTION', customer:cust, location:site, date:'2026-11-0' + job.slice(-1), job, tech, savedAt:1, rows:nos.map((n, i) => ({ id:'r' + i, serial:n, desc:'Shackle', swl:'2000', status:'SAFE', t:1 })) });
  const DB = { 'admins/a@bc.co.za': { owner:true }, 'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:'' },
    'office/eq-paper-p1': pj('paper-p1', 'SPIER WINES', '6101', 'Tiaan van Tonder', 'Stellenbosch', ['SW-001', 'SW-002']),
    'office/eq-paper-p2': pj('paper-p2', 'TULBAGH WINERY', '6102', 'Johan Smit', 'Tulbagh', ['TW-01']),
    'office/eq-paper-p3': pj('paper-p3', 'DISTELL', '6103', 'Tiaan van Tonder', 'Paarl', ['DS-7']) };
  for (const w of [1200, 390]) {
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.goto(B + 'admin/'); await p.waitForTimeout(1500); await p.click('[data-tab="paper"]'); await p.waitForTimeout(2500);
    const n = async () => (await p.locator('[data-pjmore]').count());
    const look = await p.$eval('#pjQ', e => { const s = getComputedStyle(e); return { h:e.getBoundingClientRect().height, r:s.borderTopLeftRadius, icon:/svg/.test(s.backgroundImage), right:e.getBoundingClientRect().right <= innerWidth }; });
    check(w + ' px: Paper jobs has a search box with the same look as the others (46 px, rounded, magnifier, fits)', look.h === 46 && look.r === '10px' && look.icon && look.right, JSON.stringify(look));
    check(w + ' px: all 3 paper jobs listed', await n() === 3);
    // the list updates a moment after typing: wait (up to 6 s) for the count instead of a fixed pause
    const nIs = async k => { for (let i = 0; i < 30; i++){ if (await n() === k) return true; await p.waitForTimeout(200); } return false; };
    const typ = async v => { await p.fill('#pjQ', ''); await p.click('#pjQ'); await p.keyboard.type(v, { delay:20 }); await p.waitForTimeout(300); };
    await typ('tulbagh'); check(w + ' px: client name → 1 (Tulbagh)', await nIs(1) && /TULBAGH/.test(await p.innerText('main')) && /1 of 3 paper jobs/.test(await p.innerText('main')));
    await typ('6103'); check(w + ' px: job number → 1 (Distell)', await nIs(1) && /DISTELL/.test(await p.innerText('main')));
    await typ('tiaan'); { const ok = await nIs(2); check(w + ' px: technician → 2', ok, ok ? '' : 'box: "' + await p.inputValue('#pjQ') + '", shown ' + await n()); }
    await typ('sw-002'); check(w + ' px: item number → 1 (Spier)', await nIs(1) && /SPIER/.test(await p.innerText('main')));
    await typ('tiaan paarl'); check(w + ' px: two words → both must match (Distell)', await nIs(1) && /DISTELL/.test(await p.innerText('main')));
    check(w + ' px: typing keeps the cursor in the box', await p.evaluate(() => document.activeElement && document.activeElement.id === 'pjQ'));
    await typ('xyz'); check(w + ' px: nothing found says so', await nIs(0) && /Nothing found for “xyz”/.test(await p.innerText('main')));
    await p.fill('#pjQ', ''); await p.locator('#pjQ').dispatchEvent('input'); await p.waitForTimeout(300); check(w + ' px: cleared → all 3 again', await nIs(3));
    check(w + ' px: page not wider than the screen; no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
    await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
