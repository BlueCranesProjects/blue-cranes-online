// Manufacturer type-ahead (12 Dec): one list in capitals without copies, suggestions under the box while typing, a new
// manufacturer added with Enter or "+ Add"; the description is kept in capitals too.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/inv-make.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } });
  await fake(ctx, { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za' }], emails:['tiaan@bc.co.za'] }, 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za' },
    'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:SIG } });
  await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(2500);
  const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }), id = today + '_PG1';
  const rows = [{ id:'r0', serial:'CB1', desc:'Chain block', make:'Prostar', swl:'1000', loc:'Workshop', status:'', t:0 }, { id:'r1', serial:'CB2', desc:'Chain block', make:'PROSTAR', swl:'2000', loc:'Workshop', status:'', t:0 },
    { id:'r2', serial:'CB3', desc:'Chain block', make:'Taurus', swl:'3000', loc:'Workshop', status:'', t:0 }, { id:'r3', serial:'CB4', desc:'Chain block', make:'TAURUS', swl:'3000', loc:'Workshop', status:'', t:0 }];
  await p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'PG1', customer:'Big Client', edit:true }));
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = ts.sheets || {}; ts.sheets[today] = Object.assign(ts.sheets[today] || {}, { date:today, jobs:[{ card:'PG1', customer:'Big Client', startedAt:new Date().toISOString() }] }); localStorage.setItem('dts-v1', JSON.stringify(ts));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'PG1', customer:'Big Client', location:'Cape Town', tech:'Tiaan', task:'Inspection', rows, savedAt:1 } })); }, [id, today, rows]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  const fold = p.locator('[data-fold^="g|todo"]').first(); if (await fold.getAttribute('aria-expanded') !== 'true') await fold.click(); await p.waitForTimeout(300);
  await p.locator('[data-tog]').first().click(); await p.waitForTimeout(400);
  const mk = p.locator('[data-mk]').first();
  check('manufacturer is a type box in capitals', await mk.count() === 1 && await mk.inputValue() === 'PROSTAR', await mk.inputValue());
  await mk.fill(''); await mk.type('ta'); await p.waitForTimeout(200);
  const sug = await p.$$eval('.mkSug.on [data-mkpick]', b => b.map(x => x.dataset.mkpick));
  check('typing shows matches, TAURUS once (no copies)', sug[0] === 'TAURUS' && sug.filter(x => x === 'TAURUS').length === 1 && !sug.includes('Taurus'), sug.join(','));
  const all = await p.evaluate(() => { const i = document.querySelector('[data-mk]'); i.value = ''; i.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.mkSug.on [data-mkpick]')].map(x => x.dataset.mkpick); });
  check('the list has no lower-case copies', !all.some(x => x !== x.toUpperCase()) && all.filter(x => x === 'PROSTAR').length <= 1, all.join(','));
  await mk.type('ta'); await p.waitForTimeout(150);
  if (SH){ await p.evaluate(() => { const i = document.querySelector('[data-mk]'); window.scrollBy(0, i.getBoundingClientRect().top - 220); }); await p.waitForTimeout(150); await p.screenshot({ path:SH + '/make-typing.png' }); }
  await p.locator('.mkSug.on [data-mkpick="TAURUS"]').dispatchEvent('pointerdown'); await p.waitForTimeout(300);
  const saved = () => p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[0], id);
  check('tapping a suggestion fills it in', (await saved()).make === 'TAURUS' && await mk.inputValue() === 'TAURUS', (await saved()).make);
  if (SH) await p.screenshot({ path:SH + '/make.png' });
  await mk.fill(''); await mk.type('acme hoists'); await mk.press('Enter'); await p.waitForTimeout(300);
  check('a new manufacturer goes in, in capitals', (await saved()).make === 'ACME HOISTS');
  await mk.fill(''); await mk.type('ac'); await p.waitForTimeout(200);
  check('…and is suggested next time', (await p.$$eval('.mkSug.on [data-mkpick]', b => b.map(x => x.dataset.mkpick))).includes('ACME HOISTS'));
  await mk.press('Escape'); await p.waitForTimeout(200);
  check('Escape leaves the saved manufacturer', await mk.inputValue() === 'ACME HOISTS', await mk.inputValue());
  const ds = p.locator('[data-ds]').first(); await ds.fill(''); await ds.type('lev'); await p.waitForTimeout(200);
  const dsug = await p.$$eval('.mkSug.on [data-dspick]', b => b.map(x => x.dataset.dspick));
  check('description: typing shows matching descriptions in capitals', dsug.length && dsug[0].startsWith('LEV') && dsug.every(x => x === x.toUpperCase()), dsug.join(','));
  if (SH){ await p.evaluate(() => { const i = document.querySelector('[data-ds]'); window.scrollBy(0, i.getBoundingClientRect().top - 220); }); await p.waitForTimeout(150); await p.screenshot({ path:SH + '/desc-typing.png' }); }
  await p.locator('.mkSug.on [data-dspick]').first().dispatchEvent('pointerdown'); await p.waitForTimeout(400);
  check('description: tapping fills it in', (await saved()).desc === dsug[0], (await saved()).desc);
  await p.locator('[data-ds]').first().fill('chain block 2t'); await p.waitForTimeout(300);
  check('description saved in capitals', (await saved()).desc === 'CHAIN BLOCK 2T', (await saved()).desc);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
