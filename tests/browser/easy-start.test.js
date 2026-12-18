// 18 Dec: easier every day – 📅 Today card on the home screen (admins land there; technicians go straight to the time sheet), the vehicle box at start of day (no double "Add new vehicle"),
// the odometer from the vehicle's last closing reading, and the inventory's progress bar with ▶ Next. Run: node tests/browser/easy-start.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', d = new Date(), K = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const DB = { 'admins/tiaan@bc.co.za':{ owner:true }, [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { window.__noNews = true; });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  const setTS = async st => { await p.evaluate(st => { localStorage.setItem('dts-v1', JSON.stringify(st)); }, st); };
  const home = async () => { await p.goto(B); await p.waitForTimeout(1800); return p.locator('section.today').innerText({ timeout:3000 }).catch(() => ''); };
  const sched = { a:{ date:K, card:'C700N', customer:'SPIER WINES', time:'08:00' }, b:{ date:K, card:'C701Q', customer:'DISTELL', time:'10:00' } };
  // ---- 📅 Today card ----
  await setTS({ sheets:{}, schedule:sched, callouts:{}, settings:{ tech:'Tiaan van Tonder', reg:'' } });
  let t = await home(); check('home: Today card first – 2 jobs planned, first Spier, Start day', /2 jobs planned/.test(t) && /SPIER WINES · C700N/.test(t) && /Start day/.test(t) && await p.evaluate(() => { const m = document.querySelector('main'); return m && m.firstElementChild && m.firstElementChild.classList.contains('today'); }), t.replace(/\n/g, ' | '));
  if (SH) await p.screenshot({ path:SH + '/today-start.png' });
  await setTS({ sheets:{ [K]:{ reg:'CA 1', firstOdo:'1000', startedAt:new Date().toISOString(), jobs:[{ sched:'a', card:'C700N', customer:'SPIER WINES', done:false, startedAt:new Date().toISOString() }] } }, schedule:sched, callouts:{}, settings:{ reg:'CA 1' } });
  await p.evaluate(K => localStorage.setItem('bco-active-job', JSON.stringify({ date:K, card:'C700N', customer:'SPIER WINES' })), K);
  t = await home(); check('home: busy with a job → Continue job and Client\'s inventory', /Busy with/i.test(t) && /SPIER WINES · C700N/.test(t) && /Continue job/.test(t) && /Client's inventory/.test(t), t.replace(/\n/g, ' | '));
  if (SH) await p.screenshot({ path:SH + '/today-busy.png' });
  await setTS({ sheets:{ [K]:{ reg:'CA 1', firstOdo:'1000', startedAt:new Date().toISOString(), jobs:[{ sched:'a', card:'C700N', customer:'SPIER WINES', done:true }] } }, schedule:sched, callouts:{}, settings:{ reg:'CA 1' } });
  t = await home(); check('home: one done → Next job Distell', /Next job/i.test(t) && /DISTELL · C701Q/.test(t) && /Open jobs/.test(t), t.replace(/\n/g, ' | '));
  await setTS({ sheets:{ [K]:{ reg:'CA 1', firstOdo:'1000', startedAt:'x', status:'submitted', jobs:[] } }, schedule:{}, callouts:{}, settings:{} });
  t = await home(); check('home: day ended', /Day ended/.test(t), t.replace(/\n/g, ' | '));
  // ---- start of day: vehicle box and odometer ----
  await p.evaluate(() => localStorage.removeItem('bco-active-job'));
  await setTS({ sheets:{}, schedule:{}, callouts:{}, settings:{ tech:'Tiaan van Tonder', reg:'' } });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2500);
  check('no vehicles yet: one box to type the registration (the list is hidden)', await p.locator('#ireg').isHidden() && await p.locator('#iregNew').isVisible() && /Registration/.test(await p.getAttribute('#iregNew', 'placeholder')));
  const y1 = '2026-01-05', y2 = '2026-01-06';
  await setTS({ sheets:{ [y1]:{ reg:'CA 1', firstOdo:'1000', lastOdo:'12345', status:'submitted', jobs:[] }, [y2]:{ reg:'CA 2', firstOdo:'400', lastOdo:'500', status:'submitted', jobs:[] } }, schedule:{}, callouts:{}, settings:{ tech:'Tiaan van Tonder', reg:'CA 1' } });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2500);
  check('vehicles known: the list shows, no second box', await p.locator('#ireg').isVisible() && await p.locator('#iregNew').isHidden());
  check('odometer from CA 1\'s last closing reading (not the last sheet of CA 2)', await p.inputValue('#first') === '12345', await p.inputValue('#first'));
  await p.selectOption('#ireg', 'CA 2'); await p.waitForTimeout(200);
  check('picking CA 2 → its own last reading', await p.inputValue('#first') === '500', await p.inputValue('#first'));
  await p.fill('#first', '777'); await p.selectOption('#ireg', 'CA 1'); await p.waitForTimeout(200);
  check('a typed reading is kept when the vehicle changes', await p.inputValue('#first') === '777');
  if (SH) await p.screenshot({ path:SH + '/start-day.png' });
  // ---- inventory: progress and ▶ Next ----
  const id = K + '_C700N';
  await p.evaluate(([id, K]) => { localStorage.removeItem('dts-v1'); localStorage.setItem('bco-active-job', JSON.stringify({ date:K, card:'C700N', customer:'SPIER WINES', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:K, job:'C700N', customer:'SPIER WINES', location:'Stellenbosch', task:'Load test', savedAt:2,
      rows:[{ id:'a', serial:'OC 1', desc:'OVERHEAD CRANE', swl:'2000', status:'SAFE' }, { id:'b', serial:'SH 1', desc:'SHACKLE', swl:'3250' }, { id:'c', serial:'SH 2', desc:'SHACKLE', swl:'4750' }, { id:'d', serial:'WS 1', desc:'WEB SLING', swl:'2000', len:'3' }] } })); }, [id, K]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  const pr = await p.locator('.iprog').innerText({ timeout:3000 }).catch(() => '');
  check('inventory: 1 of 4 done · 25% and ▶ Next', /1 of 4 done/.test(pr) && /25%/.test(pr) && /Next:/.test(pr), pr.replace(/\n/g, ' | '));
  if (SH) { await p.locator('.iprog').scrollIntoViewIfNeeded(); await p.screenshot({ path:SH + '/inv-prog.png' }); }
  const nx = await p.getAttribute('[data-next]', 'data-next'); await p.click('[data-next]'); await p.waitForTimeout(600);
  check('▶ Next opens that item', await p.getAttribute('[data-tog="' + nx + '"]', 'aria-expanded') === 'true', nx);
  if (SH) await p.screenshot({ path:SH + '/inv-next.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
