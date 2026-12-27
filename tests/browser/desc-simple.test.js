// 21 Dec: Descriptions made simple – 🔎 Find a description, ✍ To check (unknown wordings: pick a name, ✓ – items change, remembered; Keep it as it is),
// ⚙ Advanced settings for the owner only. Run: node tests/browser/desc-simple.test.js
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
  const rowsOf = pg => pg.$$eval('.dck', a => a.map(x => x.querySelector('b').textContent + ' | ' + x.querySelector('.hint').textContent));
  let t = (await o.locator('main').innerText()).replace(/\s+/g, ' '), rs = await rowsOf(o);
  check('office: To check lists the 3 unknown wordings (GADGET THING 2T with 2 items), not CHAIN BLOCK', rs.length === 3 && rs.some(x => /^GADGET THING 2T \| 2 items/.test(x)) && rs.some(x => /ZZ WIDGET/.test(x)) && !rs.some(x => /CHAIN BLOCK/.test(x)), rs.join(' ; '));
  check('office: no Advanced settings, none of the hard parts', !(await o.locator('#dcAdv').count()) && !/📄 Certificates|Manufacturers/i.test(t));
  if (SH) await o.screenshot({ path:SH + '/office.png', fullPage:true });
  await o.fill('#dcFind', 'load beam complete with crawl'); await o.waitForTimeout(400);
  check('find: shows the name it gets', /→\s*LOAD BEAM, CRAWL/.test(await o.locator('#dcRes').innerText()), await o.locator('#dcRes').innerText());
  await o.fill('#dcFind', ''); await o.waitForTimeout(300);
  // pick a name for GADGET THING 2T
  const i = await o.evaluate(() => [...document.querySelectorAll('.dck')].findIndex(x => /GADGET THING 2T/.test(x.textContent)));
  await o.selectOption('#dcSel' + i, 'CHAIN BLOCK'); await o.click('[data-dcok="' + i + '"]'); await o.waitForTimeout(2000);
  rs = await rowsOf(o); check('✓: GADGET THING 2T leaves To check (2 left)', rs.length === 2 && !rs.some(x => /GADGET/.test(x)), rs.join(' ; '));
  check('✓: remembered for next time (learned)', (DB['settings/descNames'] || {}).learned && DB['settings/descNames'].learned['GADGET THING 2T'] === 'CHAIN BLOCK', JSON.stringify(DB['settings/descNames'] || {}).slice(0, 200));
  const ed = Object.keys(DB).find(k => /regedit|reg-edit|reged/i.test(k) || (DB[k] && DB[k].kind === 'regedit'));
  check('✓: both items changed on the client\'s list', ed && Object.values(DB[ed].items || {}).filter(x => x.set && x.set.desc === 'CHAIN BLOCK').length === 2, ed + ' ' + JSON.stringify(ed && DB[ed].items).slice(0, 300));
  // keep as it is
  const j = await o.evaluate(() => [...document.querySelectorAll('.dck')].findIndex(x => /ZZ WIDGET/.test(x.textContent)));
  await o.selectOption('#dcSel' + j, '__keep'); await o.click('[data-dcok="' + j + '"]'); await o.waitForTimeout(1500);
  rs = await rowsOf(o); check('Keep it as it is: ZZ WIDGET leaves the list, stays as it is', rs.length === 1 && !rs.some(x => /ZZ/.test(x)) && (DB['settings/descNames'].keep || []).includes('ZZ WIDGET'), rs.join(' ; ') + ' ' + JSON.stringify(DB['settings/descNames'].keep));
  // 27 Dec: ✕ removes the item from the client's inventory (can be put back)
  { await o.click('[data-dcrm="0"]'); await o.waitForTimeout(300); const tx = await o.locator('#daBox').innerText(); if (SH) await o.screenshot({ path:SH + '/rm-box.png' }); check('✕ shows which item and client, and both choices', /Q1/.test(tx) && /MESSY FOODS/.test(tx) && /from the client's inventory/.test(tx) && /Only take it off this list/.test(tx), tx.replace(/\s+/g, ' '));
    await o.click('#dbNo'); check('Cancel changes nothing', (await rowsOf(o)).length === 1); const lk = JSON.stringify(DB['settings/descNames']); await o.click('[data-dcrm="0"]'); await o.click('#dbDel'); await o.waitForTimeout(1500);
    const d = Object.values(DB[ed].items).filter(x => x.del); check('removed: off To check and off the inventory, nothing else changed', !(await rowsOf(o)).length && d.length === 1 && JSON.stringify(DB['settings/descNames']) === lk && DB[U + '/items/eq-1'].rows.length === 5, JSON.stringify(d));
    await o.evaluate(() => document.querySelector('[data-tab="clients"]').click()); await o.waitForTimeout(1500); await o.click('[data-regc="MESSY FOODS"]'); await o.waitForTimeout(800); const back = o.locator('[data-regback]'); await o.evaluate(() => document.querySelectorAll('details').forEach(x => x.open = true)); const n = await back.count(); await back.first().click(); await o.waitForTimeout(1500); check('… and Put back on the client\'s list brings it back', n === 1 && !Object.values(DB[ed].items).some(x => x.del), n + ''); }
  // ---- the owner ----
  const a = await open('a@bc.co.za');
  check('owner: ⚙ Advanced settings button, hard parts hidden until tapped', await a.locator('#dcAdv').count() === 1 && !(await a.locator('#daCard').count()));
  await a.click('#dcAdv'); await a.waitForTimeout(800);
  t = await a.locator('main').innerText(); check('owner: Advanced shows the full set-up', /📁 Groups/.test(t) && /📄 Certificates/.test(t) && /Manufacturers/i.test(t) && /To check/i.test(t), t.slice(0, 200));
  if (SH) await a.screenshot({ path:SH + '/owner.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
