// Admin tidy-up (10 Dec): technician names (not emails), multi-day progress once, Remove inside Edit, one New job entry that carries
// over to the client's file screen, help text behind ⓘ, and the Saved badge clear of the phone's bottom bar.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-tidy.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const D = '2026-12-10', SHOT = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 123' }, { id:'t2', name:'Johan Smit', email:'johan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za', 'johan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'jobs/J1': { card:'8101', customer:'SPIER WINES', site:'Stellenbosch', tech:'tiaan@bc.co.za', date:D, time:'08:00', days:1, status:'planned', task:'Inspection' },
    'jobs/J3': { card:'8103Q', customer:'VEOLIA', site:'Hermanus', tech:'johan@bc.co.za', date:D, time:'07:30', days:3, status:'planned', task:'Load test' },
    'jobs/J4': { card:'8099', customer:'DISTELL', site:'Paarl', tech:'johan@bc.co.za', date:'2026-12-09', days:1, status:'done', task:'Service' } };
  const errs = [];
  for (const [w, h, tag] of [[1280, 900, 'desk'], [390, 844, 'phone']]){
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w, height:h }, deviceScaleFactor:SHOT ? 2 : 1 }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const a = await ctx.newPage(); a.on('pageerror', e => errs.push(String(e))); await a.clock.install({ time:new Date('2026-12-10T07:20:00+02:00') });
    await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
    await a.goto(B + 'admin/'); await a.waitForTimeout(3500);
    await a.selectOption('#per', 'all'); await a.waitForTimeout(600);   // the list shows one week at a time (23 Dec)
    await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(400);
    if (SHOT) await a.screenshot({ path:SHOT + '/tidy-jobs-' + tag + '.png', fullPage:true });
    if (tag === 'phone'){
      const nb = await a.$eval('#newJob', e => e.getBoundingClientRect().top), tf = await a.$eval('#tf', e => e.getBoundingClientRect().top), ff = await a.$eval('#per', e => e.getBoundingClientRect().top);
      check('phone: ＋ New job on top, the two filters side by side under it', nb < tf && Math.abs(tf - ff) < 4, nb + ' / ' + tf + ' / ' + ff);
      await ctx.close(); continue; }
    const t = await a.innerText('main');
    check('technician names, not emails (Johan Smit from the Technicians list)', /Johan Smit/.test(t) && !/johan@bc\.co\.za/.test(t));
    const bars = await a.$$eval('tr[data-dayrow]', rs => rs.filter(r => /VEOLIA/.test(r.textContent)).map(r => !!/\d+ of 3 days/.test(r.textContent)));
    check('multi-day job: the progress bar once (first day), not on day 2 and 3', bars.length === 3 && bars[0] && !bars[1] && !bars[2], JSON.stringify(bars));
    const planBtns = await a.$$eval('tr[data-dayrow]', rs => rs.filter(r => /SPIER/.test(r.textContent)).map(r => [...r.querySelectorAll('button')].map(x => x.textContent.trim())).flat());
    check('planned job row: Edit and Inventory, no Remove', planBtns.some(x => /Edit/.test(x)) && !planBtns.some(x => /Remove/.test(x)), planBtns.join(' | '));
    check('finished job (no Edit) keeps its Remove', await a.$$eval('tr[data-dayrow]', rs => rs.some(r => /DISTELL/.test(r.textContent) && /Remove/.test(r.textContent))));
    check('help text behind ⓘ How this list works', !!(await a.$('details.howto')) && !(await a.$eval('details.howto', d => d.open)));
    check('no "New job from client\'s file" button on the list any more', !/New job from client's file/.test(t));
    await a.click('[data-edit="J1"]'); await a.waitForTimeout(500);
    check('Edit has 🗑 Remove this job', /Remove this job/.test(await a.innerText('main')));
    await a.click('#edCancel').catch(() => {}); await a.waitForTimeout(300);
    await a.click('#newJob'); await a.waitForTimeout(500); await a.selectOption('#edTask', 'Inspection'); await a.fill('#edCust', 'NEW CLIENT CO'); await a.fill('#edCard', '9001'); await a.fill('#edTodo', 'Inspect all tackle');
    await a.waitForTimeout(300); if (SHOT) await a.screenshot({ path:SHOT + '/tidy-newjob.png', fullPage:true });
    await a.click('#edToFile'); await a.waitForTimeout(800); const vals = await a.$$eval('[data-ed]', a => Object.fromEntries(a.map(x => [x.dataset.ed, x.value]))); vals.card = 'C' + await a.inputValue('#edCard') + 'N';
    check('New job → ⬆ Add the client\'s inventory: it opens in the same form, nothing to fill in again', await a.locator('#ifile').count() === 1 && vals.customer === 'NEW CLIENT CO' && vals.card === 'C9001N' && vals.task === 'Inspection' && /Inspect all tackle/.test(vals.todo || ''), JSON.stringify(vals));
    await ctx.close(); }
  // the Saved badge on the technician's phone sits above the bottom bar
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(4500);
  const ov = await p.evaluate(() => { const s = document.getElementById('bcSave'); if (!s || s.style.display === 'none') return 'no badge'; const r = s.getBoundingClientRect();
    const bars = [...document.querySelectorAll('body *')].filter(n => n !== s && ['fixed', 'sticky'].includes(getComputedStyle(n).position) && n.getBoundingClientRect().bottom >= innerHeight - 2 && n.getBoundingClientRect().top > innerHeight / 2);
    return bars.every(n => r.bottom <= n.getBoundingClientRect().top + 1) && r.width < 40 ? 'ok' : 'overlap ' + JSON.stringify([r.top, r.bottom, r.width, bars.map(n => n.getBoundingClientRect().top)]); });
  check('phone: the Saved badge is a small round icon above the bottom bar', ov === 'ok', ov);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
