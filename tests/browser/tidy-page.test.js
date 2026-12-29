// 🧹 Settings → Tidy (rule: README "Tidy – its own page"): only the owner sees it; unknown descriptions get a name, a group and "also written as";
// known ones get their standard name at every client; the owner is asked when an edit isn't recognised, the other admins are not.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/tidy-page.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x != null && !ok ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-10';
  const R = (id, serial, desc, swl) => ({ id, serial, desc, make:'', swl:swl || '', len:'', loc:'', status:'SAFE' });
  const eq = (n, cust, rows) => ({ kind:'equipment', id:D + '_C' + n + 'N', date:D, job:'C' + n + 'N', customer:cust, location:'Paarl', tech:'Tiaan van Tonder', rows, signoff:{ name:'Piet', sig:'x', at:D + 'T10:00:00.000Z' } });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:'' },
    'admins/o@bc.co.za':{}, 'users/u-obccoza':{ email:'o@bc.co.za', name:'Other Admin' }, 'users/u-obccoza/items/profile':{ kind:'profile', name:'Other Admin', signature:'' },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:eq(1, 'MESSY FOODS', [R('a', 'V1', 'VEICHLE SUPPORT STAND'), R('b', 'V2', 'VEICHLE SUPPORT STAND'), R('c', 'G1', 'GOOD THING 2T'), R('h', 'B1', 'CHAIN BLOK YALE')]),
    [U + '/items/eq-2']:eq(2, 'OTHER FARM', [R('d', 'T1', 'TROLLEY JACK'), R('e', 'V3', 'VEICHLE SUPPORT STAND'), R('i', 'G2', 'GOOD THING 2T', '1500'), R('j', 'W1', 'ZZ WIDGET')]),
    [U + '/items/eq-3']:eq(3, 'NEAT CO', [R('f', 'N1', 'CHAIN BLOCK', '1000')]) };
  const errs = [], open = async (em, w) => { const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:w || 900, height:1100 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.dlg = []; p.on('dialog', d => { p.dlg.push(d.message()); d.accept(); });
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, em); await p.waitForTimeout(500); await p.goto(B + 'admin/'); await p.waitForTimeout(3000); return p; };
  const items = () => { const o = {}; Object.keys(DB).filter(k => /reg-edit-/.test(k)).forEach(k => Object.entries(DB[k].items || {}).forEach(([ik, x]) => { o[ik] = x; })); return o; };
  const cfg = () => DB['settings/descNames'] || {};
  // another admin: no tab, no To check, no tidy buttons
  const o = await open('o@bc.co.za'); await o.click('.gear'); await o.waitForTimeout(500); check('another admin has no Tidy tab', await o.locator('[data-tab="tidy"]').count() === 0);
  await o.click('[data-tab="descs"]'); await o.waitForTimeout(1500); check('… and no To check on Descriptions', !/To check|Not recognised/.test(await o.innerText('main')) && /find a description/i.test(await o.innerText('main')), await o.innerText('main'));
  await o.evaluate(() => sessionStorage.setItem('bco-admin-tab', 'tidy')); await o.reload(); await o.waitForTimeout(3000); check('… also not when the page was remembered', await o.locator('#tdNew').count() === 0);
  await o.click('[data-tab="clients"]'); await o.waitForTimeout(1500); check('client list: no tidy button or marks', !/tidy/i.test(await o.innerText('main')), await o.innerText('main'));
  await o.click('[data-regc="MESSY FOODS"]'); await o.waitForTimeout(800); check('client page: no tidy button', !/tidy/i.test(await o.innerText('main')));
  await o.context().close();
  // the owner
  const p = await open('a@bc.co.za', 390); await p.click('.gear'); await p.waitForTimeout(400); await p.click('[data-tab="tidy"]'); await p.waitForTimeout(1500);
  let t = await p.innerText('#tdNew'); check('not recognised: GOOD THING 2T (2 items) and ZZ WIDGET', /GOOD THING 2T/.test(t) && /2 items · MESSY FOODS, OTHER FARM/.test(t) && /ZZ WIDGET/.test(t), t);
  const T = (await p.innerText('#tdReady')).replace(/\s+/g, ' '); check('ready: VEICHLE → VEHICLE SUPPORT STAND, 3 items', /VEICHLE SUPPORT STAND → VEHICLE SUPPORT STAND ▸ 3 items/.test(T), T);
  if (SH) await p.screenshot({ path:SH + '/tidy1.png', fullPage:true });
  check('nothing is ticked beforehand', await p.isDisabled('#tdGo')); await p.selectOption('#tdCli', 'OTHER FARM'); await p.waitForTimeout(300); await p.click('#tdAll'); await p.waitForTimeout(400); check('one client only: 2 ready items there', /at 1 client\b/.test(await p.innerText('#tdGo')) && !/MESSY/.test(await p.innerText('#tdReady')), await p.innerText('#tdGo')); await p.click('#tdNone'); await p.selectOption('#tdCli', ''); await p.waitForTimeout(300);
  // name an unknown one: a new name in a group
  const nm = async x => p.evaluate(x => [...document.querySelectorAll('.tdn')].findIndex(y => y.textContent.includes(x)), x);
  await p.click('[data-tdname="' + await nm('GOOD THING') + '"]'); await p.waitForTimeout(300); check('the box asks the group, name on the list and also written as', /Name on the list[\s\S]*Which group\?[\s\S]*Also written as/.test(await p.innerText('#daBox')) && /New name/.test(await p.innerText('#anSay')));
  if (SH) await p.screenshot({ path:SH + '/tidy2.png' });
  await p.fill('#anName', 'good lifter'); await p.click('#anOk'); await p.waitForTimeout(300); check('no group picked: it does not save', await p.locator('#daBox').count() === 1 && !(cfg().custom || []).length);
  await p.fill('#anName', 'chain block'); check('a known name: no group needed', /On your list/.test(await p.innerText('#anSay')) && !(await p.isVisible('#anGroup'))); await p.fill('#anName', 'good lifter');
  await p.selectOption('#anGroup', '__new'); await p.fill('#anNewG', 'Good lifters'); await p.fill('#anWords', 'GOOD THING 2T, GUD LIFTR'); await p.click('#anOk'); await p.waitForTimeout(2500);
  const c1 = (cfg().custom || []).find(x => x.name === 'GOOD LIFTER'); check('saved in the groups: GOOD LIFTER under Good lifters, also GUD LIFTR', c1 && c1.group === 'Good lifters' && c1.also.join() === 'GUD LIFTR' && cfg().groups.includes('Good lifters') && Object.values(cfg().learned).includes('GOOD LIFTER'), JSON.stringify(cfg()));
  let I = Object.values(items()).filter(x => x.set && x.set.desc === 'GOOD LIFTER'); check('both items changed; the 2T went to the empty SWL only', I.length === 2 && I.filter(x => x.set.swl === '2000').length === 1, JSON.stringify(I));
  check('off the list', !/GOOD THING/.test(await p.innerText('#tdNew')) && await p.locator('#daBox').count() === 0);
  // an unknown one that is a known name
  await p.click('[data-tdname="' + await nm('ZZ WIDGET') + '"]'); await p.fill('#anName', 'chain block'); await p.click('#anOk'); await p.waitForTimeout(2500);
  check('ZZ WIDGET → CHAIN BLOCK, remembered', Object.values(items()).some(x => x.set && x.set.desc === 'CHAIN BLOCK') && cfg().learned['ZZ WIDGET'] === 'CHAIN BLOCK' && !/ZZ WIDGET/.test(await p.innerText('#tdNew')), JSON.stringify(cfg().learned));
  // ready ones: another name (a fixed answer of the app too), one item unticked, Change
  const rd = async x => p.evaluate(x => [...document.querySelectorAll('.tdr')].findIndex(y => y.textContent.includes(x)), x);
  await p.click('[data-tded="' + await rd('TROLLEY JACK') + '"]'); await p.waitForTimeout(300); await p.fill('#anName', 'LIFTING TABLE'); await p.click('#anOk'); await p.waitForTimeout(2500);
  check('✎ gives one another name', Object.values(items()).some(x => x.set && x.set.desc === 'LIFTING TABLE') && await p.evaluate(() => BC.tidyDesc('TROLLEY JACK', '', BC.stdList(BC.descCached())).desc) === 'LIFTING TABLE', JSON.stringify(cfg()));
  await p.click('[data-tdop="' + await rd('VEICHLE') + '"]'); await p.waitForTimeout(300); if (SH) await p.screenshot({ path:SH + '/tidy3.png', fullPage:true }); await p.click('#tdAll'); await p.waitForTimeout(200); await p.locator('[data-tdi]').first().click(); await p.waitForTimeout(300);
  const go = await p.innerText('#tdGo'); check('one item unticked: Change 2 items', /Change 2 items at 2 clients/.test(go), go); await p.click('#tdGo'); await p.waitForTimeout(2500);
  I = Object.values(items()).filter(x => x.set && x.set.desc === 'VEHICLE SUPPORT STAND'); check('2 changed, the unticked one stays', I.length === 2 && /VEICHLE/.test(await p.innerText('#tdReady')), I.length);
  // 📌 Keep as is: custom items stay as written – both lists, imports, ↺ Undo
  { const sets = JSON.stringify(items()); await p.click('[data-tdkn="' + await nm('CHAIN BLOK YALE') + '"]'); await p.waitForTimeout(1200); check('Keep as is: off Not recognised', !/CHAIN BLOK/.test(await p.innerText('#tdNew')) && cfg().keep.includes('CHAIN BLOK YALE'));
    await p.click('[data-tdkr="' + await rd('VEICHLE') + '"]'); await p.waitForTimeout(1200); check('Keep: off Ready to tidy, no item changed', !/VEICHLE/.test(await p.innerText('#tdReady')) && JSON.stringify(items()) === sets);
    check('… and an import leaves it alone', await p.evaluate(() => BC.tidyRow({ desc:'Veichle support stand' }, BC.stdList(BC.descCached())) === null)); await p.click('#tdKept summary'); await p.waitForTimeout(200); if (SH) await p.screenshot({ path:SH + '/tidy4.png', fullPage:true });
    await p.click('[data-tdback="VEICHLE SUPPORT STAND"]'); await p.waitForTimeout(1200); check('↺ Undo brings it back', /VEICHLE/.test(await p.innerText('#tdReady')) && /Kept as is \(1\)/.test(await p.innerText('#tdKept'))); }
  // editing an item on a client: asked at once
  await p.click('[data-tab="clients"]'); await p.waitForTimeout(800); await p.click('[data-regc="NEAT CO"]'); await p.waitForTimeout(800);
  const ed = async (pg, d) => { await pg.evaluate(() => document.querySelector('[data-regedit]').click()); await pg.waitForTimeout(400); await pg.fill('#reDesc', d); await pg.click('#reSave'); await pg.waitForTimeout(2500); };
  if (await p.locator('[data-regedit]').count()){ await ed(p, 'FUNNY HOOKER'); check('owner edits an item to an unknown description: the box asks', await p.locator('#anName').count() === 1 && await p.inputValue('#anName') === 'FUNNY HOOKER');
    await p.selectOption('#anGroup', { index:3 }); await p.click('#anOk'); await p.waitForTimeout(2500); check('… and it is in the groups', (cfg().custom || []).some(x => x.name === 'FUNNY HOOKER'), JSON.stringify(cfg().custom));
    await ed(p, 'CUSTOM RIG 7'); await p.click('#anKeep'); await p.waitForTimeout(1200); check('Keep as is in the box: closed and kept', await p.locator('#anName').count() === 0 && cfg().keep.includes('CUSTOM RIG 7')); await ed(p, 'CHAIN HOIST'); check('a known description: no question', await p.locator('#anName').count() === 0); }
  else check('an item can be edited', false, (await p.innerHTML('main')).match(/data-reg\w+/g));
  await p.context().close(); const o2 = await open('o@bc.co.za'); await o2.click('[data-tab="clients"]'); await o2.waitForTimeout(1200); await o2.click('[data-regc="NEAT CO"]'); await o2.waitForTimeout(800); await ed(o2, 'STRANGE BOX'); check('another admin is not asked', await o2.locator('#daBox').count() === 0); await o2.context().close();
  DB[U + '/items/eq-3'].rows.push(R('k', 'S9', 'WEB SLING 2M'));
  const p2 = await open('a@bc.co.za'); await p2.click('.gear'); await p2.click('[data-tab="tidy"]'); await p2.waitForTimeout(1500); check('… it waits under Tidy for the owner', /STRANGE BOX/.test(await p2.innerText('#tdNew')));
  await p2.click('[data-tdname="0"]'); await p2.fill('#anName', 'NEW HOIST THING'); await p2.selectOption('#anGroup', { index:2 }); await p2.fill('#anWords', 'STRANGE BOX, SLING'); p2.dlg.length = 0; await p2.click('#anOk'); await p2.waitForTimeout(2500); check('words that also fit named items: a warning first', p2.dlg.some(x => /already have a name/.test(x)) , JSON.stringify(p2.dlg));
  check('no page errors', !errs.length, errs.join(' | ')); console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
