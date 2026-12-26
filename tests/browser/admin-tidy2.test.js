// Admin tidy-up part 2 (11 Dec): the job form starts with the client (suggestions from earlier jobs, site / contact / email
// filled from the client's last job), then the job, then What to do; a client's inventory page has its actions on top:
// certificates, census Excel, schedule a job, then the items, then the client's settings.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-tidy2.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-OLD': { card:'C500', customer:'SPIER WINES', site:'Stellenbosch', contact:'Johan', email:'johan@spier.co.za', tech:'tiaan@bc.co.za', date:'2026-12-01', status:'done', sheetDate:'2026-12-01', task:'Inspection', inv:[{ serial:'S1' }] },
    [U + '/items/eq-2026-12-01_C500']: { kind:'equipment', id:'2026-12-01_C500', sched:'A_J-OLD', date:'2026-12-01', job:'C500', customer:'SPIER WINES', location:'Stellenbosch', tech:'Tiaan van Tonder', savedAt:1,
      rows:[{ id:'r1', serial:'S1', desc:'Chain block', swl:'1000', status:'SAFE', t:1 }, { id:'r2', serial:'S2', desc:'Shackle', swl:'2000', status:'SAFE', t:1 }] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-11T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3000);
  // the job form
  await a.click('#newJob'); await a.waitForTimeout(600);
  const ids = await a.$$eval('section.card input, section.card select, section.card textarea', els => els.map(e => e.id).filter(Boolean));
  check('job form: Customer is the first field', ids[0] === 'edCust', ids.join(','));
  const heads = await a.$$eval('.edh', h => h.map(x => x.textContent.trim()));
  check('job form: 1 Client, 2 Job, 3 What to do', heads.join('|') === '1 · Client|2 · Job|3 · What to do|4 · Client\'s inventory', heads.join('|'));
  check('job form: customer suggestions from earlier jobs', (await a.$$eval('#edCusts option', o => o.map(x => x.value))).includes('SPIER WINES'));
  await a.fill('#edCust', 'SPIER WINES'); await a.dispatchEvent('#edCust', 'change'); await a.waitForTimeout(300);
  check('picking a known client fills site, contact and email from its last job', await a.inputValue('#edSite') === 'Stellenbosch' && await a.inputValue('#edCon') === 'Johan' && await a.inputValue('#edEmail') === 'johan@spier.co.za');
  await a.fill('#edCon', 'Piet'); await a.fill('#edCust', 'Spier Wines'); await a.dispatchEvent('#edCust', 'change'); await a.waitForTimeout(300);
  check('…but never overwrites what the office typed', await a.inputValue('#edCon') === 'Piet');
  if (SH) await a.locator('section.card').first().screenshot({ path:SH + '/t2-form.png' });
  await a.click('#edCancel'); await a.waitForTimeout(300);
  // the client page
  await a.click('[data-tab="clients"]'); await a.waitForSelector('[data-regc]', { timeout:20000 }).catch(() => {});
  await a.locator('[data-regc]').first().click(); await a.waitForTimeout(600);
  const order = await a.evaluate(() => { const all = [...document.querySelectorAll('main *')], i = el => el ? all.indexOf(el) : -1;
    const h2 = t => [...document.querySelectorAll('main h2')].find(h => h.textContent.trim() === t);
    return { xls:i(document.getElementById('regXls')), sched:i(h2('Schedule a job with this inventory')), items:i(h2('Items')), table:i(document.querySelector('.regTable')), settings:i(h2('Settings for this client')), lay:i(document.querySelector('[data-laycl]')) }; });
  check('client page: Excel, then Schedule a job, then Items, then Settings', order.xls >= 0 && order.xls < order.sched && order.sched < order.items && order.items < order.table && order.table < order.settings && order.settings < order.lay, JSON.stringify(order));
  check('client page: help is folded away', await a.locator('details.howto').count() >= 2 && !(await a.locator('details.howto').first().evaluate(d => d.open)));
  if (SH) await a.screenshot({ path:SH + '/t2-client.png', fullPage:true });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
