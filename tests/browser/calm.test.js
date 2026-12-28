// 22 Dec: Calm pages – Needs attention never judges before the signatures are in, a failed read is not "not signed", ✓ Clear these…, tabs open at once,
// no redraw when nothing changed, the phone's home and time sheet open straight away. Run: node tests/browser/calm.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/'; const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const NOW = Date.parse('2026-12-17T09:00:00+02:00');   // a Thursday: the Jobs page shows one week at a time
  const kd = n => { const d = new Date(NOW - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const T = 'users/u-tiaanbccoza', D = kd(2); const job = (cust, card, x) => Object.assign({ card, customer:cust, tech:'tiaan@bc.co.za', date:D, sheetDate:D, status:'done', task:'Service' }, x || {});
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    [T]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [T + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'jobs/S1':job('SIGNED CO', 'C1N'), 'jobs/N1':job('PAPER CO', 'C2N'), 'jobs/N2':job('OWN DELIVERY', 'C3N', { task:'Delivery / supply' }), 'jobs/N3':job('STILL WAITING', 'C4N'), 'jobs/P1':job('PLANNED CO', 'C5N', { date:kd(0), sheetDate:'', status:'planned' }) };
  ['S1', 'N1', 'N2', 'N3'].forEach((k, i) => { DB[T + '/items/eq-' + k] = { kind:'equipment', id:D + '_C' + (i + 1) + 'N', sched:'A_' + k, date:D, job:'C' + (i + 1) + 'N', customer:DB['jobs/' + k].customer, tech:'Tiaan van Tonder', rows:[] }; });
  DB[T + '/items/eq-S1'].signoff = { name:'Piet', sig:SIG, at:D + 'T13:00:00Z', mail:'sent' };
  const errs = []; let lat = 0;
  const mk = async (email, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w, height:850 }, deviceScaleFactor:w < 500 ? 2 : 1 }); await fake(ctx, DB); await ctx.clock.install({ time:NOW }); await ctx.route(/fonts\.g/, r => r.abort());
    await ctx.route(/\/__fs\/(get|set|del|list|batch)$/, async r => { const bd = JSON.parse(r.request().postData() || '{}'); if (lat) await new Promise(z => setTimeout(z, lat)); r.fallback(); });
    await ctx.addInitScript(() => { const t = setInterval(() => { const C = window.Cloud; if (!C || !C.listKindOf || C._tf) return; C._tf = 1; clearInterval(t); const lk = C.listKindOf.bind(C); C.listKindOf = (u, k) => k === 'equipment' && sessionStorage.getItem('t-fail') ? Promise.reject(new Error('no signal')) : lk(u, k); }, 1); });
    await ctx.addInitScript(() => { window.__att = []; window.__draws = 0; const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'); Object.defineProperty(Element.prototype, 'innerHTML', { get(){ return d.get.call(this); }, set(v){ d.set.call(this, v); if (this.id === 'app'){ window.__draws++; (window.__h = window.__h || []).push(v); const a = document.querySelector('#attCard'); if (a) window.__att.push(a.textContent); } }, configurable:true }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e)); await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(900); return p; };
  const a = await mk('a@bc.co.za', 1200); const att = () => a.innerText('#attCard').then(x => x.replace(/\s+/g, ' '));
  lat = 250; await a.goto(B + 'admin/'); await a.waitForTimeout(4500);
  let seen = await a.evaluate(() => window.__att); check('the signed job is never shown as not signed, not even for a moment', seen.length && !seen.some(x => /SIGNED CO/.test(x)), seen.length + ' draws');
  check('3 really unsigned jobs are listed, with ✓ Clear these…', /3 not signed by the client/.test(await att()) && await a.locator('#sgClear').count() === 1, (await att()).slice(0, 200));
  if (SH) await a.locator('#attCard').screenshot({ path:SH + '/calm-att.png' });
  // tabs
  await a.click('[data-tab="jobs"]'); const n0 = await a.evaluate(() => window.__draws); await a.waitForTimeout(1500); check('Jobs tab with fresh jobs: opens at once and is not drawn again', (await a.evaluate(() => window.__draws)) === n0);
  // clear
  await a.click('#sgClear'); const i1 = await a.evaluate(() => [...document.querySelectorAll('#sgBox label')].findIndex(x => /PAPER CO/.test(x.textContent))), i2 = await a.evaluate(() => [...document.querySelectorAll('#sgBox label')].findIndex(x => /OWN DELIVERY/.test(x.textContent)));
  await a.selectOption('#sg' + i1, 'paper'); await a.selectOption('#sg' + i2, 'none'); if (SH) await a.locator('#sgBox > div').screenshot({ path:SH + '/calm-clear.png' }); await a.click('#sgGo'); await a.waitForTimeout(1200);
  check('Clear these: paper and no-signature jobs leave, the waiting one stays; the jobs stay done', /1 not signed by the client/.test(await att()) && /STILL WAITING/.test(await att()) && DB['jobs/N1'].paperSigned && !DB['jobs/N1'].paperSigned.none && DB['jobs/N2'].paperSigned.none === true && DB['jobs/N1'].status === 'done' && !DB['jobs/N3'].paperSigned, (await att()).slice(0, 160));
  await a.click('#daysOpen').catch(() => {}); const bt = await a.innerText('body'); check('the rows say so', /Signed on paper/.test(bt) && /No signature needed/.test(bt));
  // open again: at once, with last time's attention
  lat = 400; await a.goto(B + 'admin/'); await a.waitForSelector('table.jobs', { timeout:9000 }); seen = await a.evaluate(() => window.__att); check('Admin opened again: straight away with what needed attention last time', /1 not signed/.test(seen[0] || ''), (seen[0] || '').slice(0, 80)); await a.waitForTimeout(5500);
  seen = await a.evaluate(() => window.__att); check('… and it did not jump', seen.every(x => /1 not signed/.test(x)), seen.length + ' draws');
  // a failed read
  lat = 0; await a.evaluate(() => { localStorage.removeItem('bco-admin-cache'); sessionStorage.setItem('t-fail', '1'); }); await a.goto(B + 'admin/'); await a.waitForTimeout(3500); check('signatures could not be read: says so, no job called unsigned', /could not be read/.test(await att()) && !/not signed by/.test(await att()), await att()); await a.evaluate(() => sessionStorage.removeItem('t-fail'));
  await a.click('#refresh'); await a.waitForTimeout(1800); check('↻ checks again', /1 not signed by the client/.test(await att()) && !/could not be read/.test(await att()));
  // ---- phone ----
  const p = await mk('tiaan@bc.co.za', 390); await p.goto(B + '?home=1'); await p.waitForTimeout(1200); lat = 1500;
  await p.goto(B + '?home=1'); await p.waitForTimeout(500); check('phone: home opens straight away on a slow connection', /Technicians/i.test(await p.innerText('body')));
  await p.waitForTimeout(5000); check('… and is not drawn again', (await p.evaluate(() => window.__draws)) === 1, String(await p.evaluate(() => { const [x, y] = window.__h; if (!y) return 1; let i = 0; while (x[i] === y[i]) i++; return x.slice(i - 60, i + 90) + ' ## ' + y.slice(i - 60, i + 90); })));
  await p.goto(B); await p.waitForTimeout(700); check('phone: the app opens on the time sheet without a loading screen', /timesheet/.test(p.url()) && !/^\s*Loading/.test(await p.innerText('#app')), p.url());
  lat = 0; await p.goto(B + 'timesheet/'); await p.waitForTimeout(2500); const d0 = await p.evaluate(() => window.__draws); await p.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); window.dispatchEvent(new Event('bc-sync')); }); await p.waitForTimeout(1500);
  check('time sheet: signal off / on and coming back to the app do not redraw it', (await p.evaluate(() => window.__draws)) === d0, d0 + ' → ' + await p.evaluate(() => window.__draws));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
