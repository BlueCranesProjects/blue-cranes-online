// 21 Dec: Descriptions made simple – 🔎 Find a description; the unknown wordings are under 🧹 Tidy, for the owner only (29 Dec; see tidy-page.test.js): ✕ = off this list or off the inventory
// The full set-up is in 🎛 Control room → Descriptions, for the owner only (2 Jan 2027). Run: node tests/browser/desc-simple.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-10';
  const R = (id, serial, desc) => ({ id, serial, desc, make:'', swl:'1000', len:'', loc:'', status:'SAFE' });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'admins/o@bc.co.za':{}, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-obccoza':{ email:'o@bc.co.za', name:'Office Two' }, 'users/u-obccoza/items/profile':{ kind:'profile', name:'Office Two', signature:'' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:{ kind:'equipment', id:D + '_C1N', date:D, job:'C1N', customer:'MESSY FOODS', location:'Paarl', tech:'Tiaan van Tonder', rows:[
      R('a', 'G1', 'GADGET THING 2T'), R('b', 'G2', 'GADGET THING 2T'), R('c', 'Z1', 'ZZ WIDGET'), R('d', 'Q1', 'QQ ODD PART'), R('e', 'C2', 'CHAIN BLOCK') ], signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } } };
  const errs = [];
  const open = async (email, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w || 1200, height:900 }, deviceScaleFactor:w ? 2 : 1 }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e)); p.on('dialog', d => d.accept());
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(600);
    await p.goto(B + 'admin/'); await p.waitForTimeout(2500);
    await p.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /^Descriptions$/.test(y.textContent.trim())); if (x) x.click(); }); await p.waitForTimeout(5000); return p; };
  // ---- the office (not the owner) ----
  const o = await open('o@bc.co.za', 390);
  let t = (await o.locator('main').innerText()).replace(/\s+/g, ' ');
  check('office: only Find a description – no unknown list, no Advanced settings, none of the hard parts', !(await o.locator('#dcAdv,#cpBtn,#daCard').count()) && !/GADGET|📄 Certificates|Manufacturers/i.test(t));
  if (SH) await o.screenshot({ path:SH + '/office.png', fullPage:true });
  await o.fill('#dcFind', 'load beam complete with crawl'); await o.waitForTimeout(400);
  check('find: shows the name it gets', /→\s*LOAD BEAM, CRAWL/.test(await o.locator('#dcRes').innerText()), await o.locator('#dcRes').innerText());
  await o.fill('#dcFind', ''); await o.waitForTimeout(300);
  // ---- the owner ----
  const a = await open('a@bc.co.za');
  { await a.click('[data-tab="tidy"]'); await a.waitForTimeout(1500); const rowsOf = pg => pg.$$eval('.tdn', l => l.map(x => x.querySelector('b').textContent + ' | ' + x.querySelector('.hint').textContent)), at = x => a.evaluate(x => '[data-tdrm="' + [...document.querySelectorAll('.tdn')].findIndex(y => y.textContent.includes(x)) + '"]', x), ed = () => Object.keys(DB).find(k => DB[k] && DB[k].kind === 'regedit');
    let rs = await rowsOf(a); check('owner: Tidy lists the 3 unknown wordings (GADGET THING 2T with 2 items), not CHAIN BLOCK', rs.length === 3 && rs.some(x => /^GADGET THING 2T \| 2 items/.test(x)) && !rs.some(x => /CHAIN BLOCK/.test(x)), rs.join(' ; '));
    await a.click(await at('ZZ WIDGET')); await a.click('#dbKeep'); await a.waitForTimeout(1500); rs = await rowsOf(a); check('Only take it off this list: ZZ WIDGET stays as it is', rs.length === 2 && !rs.some(x => /ZZ/.test(x)) && (DB['settings/descNames'].keep || []).includes('ZZ WIDGET') && !ed(), rs.join(' ; '));
    const rmQ = await at('QQ ODD PART');
  { await a.click(rmQ); await a.waitForTimeout(300); const tx = await a.locator('#daBox').innerText(); if (SH) await a.screenshot({ path:SH + '/rm-box.png' }); check('✕ shows which item and client, and both choices', /Q1/.test(tx) && /MESSY FOODS/.test(tx) && /from the client's inventory/.test(tx) && /Only take it off this list/.test(tx), tx.replace(/\s+/g, ' '));
    await a.click('#dbNo'); check('Cancel changes nothing', (await rowsOf(a)).length === 2); const lk = JSON.stringify(DB['settings/descNames']); await a.click(rmQ); await a.click('#dbDel'); await a.waitForTimeout(1500);
    const d = Object.values(DB[ed()].items).filter(x => x.del); check('removed: off To check and off the inventory, nothing else changed', (await rowsOf(a)).length === 1 && d.length === 1 && JSON.stringify(DB['settings/descNames']) === lk && DB[U + '/items/eq-1'].rows.length === 5, JSON.stringify(d));
    await a.evaluate(() => document.querySelector('[data-tab="clients"]').click()); await a.waitForTimeout(1500); await a.click('[data-regc="MESSY FOODS"]'); await a.waitForTimeout(800); const back = a.locator('[data-regback]'); await a.evaluate(() => document.querySelectorAll('details').forEach(x => x.open = true)); const n = await back.count(); await back.first().click(); await a.waitForTimeout(1500); check('… and Put back on the client\'s list brings it back', n === 1 && !Object.values(DB[ed()].items).some(x => x.del), n + ''); }
    await a.evaluate(() => { const x = [...document.querySelectorAll('[data-tab]')].find(y => /settings|⚙/i.test(y.textContent)); if (x) x.click(); }); await a.waitForTimeout(500); await a.click('[data-tab="descs"]'); await a.waitForTimeout(1500); }
  check('owner: Settings → Descriptions is only Find a description too', await a.locator('#dcFind').count() === 1 && !(await a.locator('#dcAdv,#cpBtn,#daCard').count()));
  await a.click('.croom'); await a.waitForTimeout(500); await a.click('nav.sub [data-tab="dsetup"]'); await a.waitForTimeout(800);
  t = await a.locator('main').innerText(); check('owner: Control room → Descriptions shows the full set-up', /📁 Groups/.test(t) && /📄 Certificates/.test(t) && /Manufacturers/i.test(t) && !/To check/i.test(t), t.slice(0, 200));
  if (SH) await a.screenshot({ path:SH + '/owner.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
