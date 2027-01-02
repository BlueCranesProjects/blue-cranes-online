// One logo and one picture per machine (rule in README "One logo, one picture per machine").
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/machine-icons.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/', SH = process.env.SHOT_DIR;
const fake = require(__dirname + '/fake-firebase/harness.js'); const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x && !ok ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza':{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile':{ kind:'profile', name:'Tiaan van Tonder', signature:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } };
  const ctx = await b.newContext({ serviceWorkers:'block', timezoneId:'Africa/Johannesburg', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1000);
  await p.goto(B + '?home=1'); await p.waitForTimeout(1200); const tog = p.locator('#repTog'); if (await tog.count() && await tog.getAttribute('aria-expanded') !== 'true') await tog.click(); await p.waitForTimeout(400);
  const draw = h => (h.match(/<(path|rect|circle)[^>]*>/g) || []).map(x => x.replace(/\s*\/?>$/, '')).join('');
  const KEYS = { crane:['Crane / Hoist Reports', 'Crane / hoist'], forklift:['Forklift Reports', 'Forklift'], mancage:['Man Cage Reports', 'Man cage'], pallettruck:['Pallet Truck Reports', 'Pallet truck'], tipper:['Hydraulic Tipper Reports', 'Hydraulic tipper'], mstacker:['Manual Stacker Reports', 'Manual stacker'] };
  const home = {}; for (const k in KEYS) home[k] = draw(await p.locator('#repList a[href^="' + k + '/"] svg').first().evaluate(e => e.innerHTML));
  check('home: six machines, six different drawings', new Set(Object.values(home)).size === 6 && !Object.values(home).includes(''));
  const src = await (await p.request.get(B + 'timesheet/index.html')).text(); for (const k in KEYS) check('job page: ' + k + ' is the home drawing', draw((new RegExp('\\n    ' + k + ":'(<svg.*?</svg>)'").exec(src) || [])[1] || '') === home[k]);
  const id = today + '_7300'; const R = [['a', 'OVERHEAD CRANE, CHAIN HOIST'], ['b', 'FORKLIFT'], ['c', 'MAN CAGE'], ['d', 'PALLET TRUCK'], ['e', 'HYDRAULIC TIPPER'], ['f', 'MANUAL STACKER']];
  await p.evaluate(([id, today, R]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'7300', customer:'Spier Wines', edit:true }));
    localStorage.setItem('dts-v1', JSON.stringify({ sheets:{ [today]:{ date:today, clockIn:'07:30', firstOdo:1000, status:'open', jobs:[{ card:'7300', customer:'Spier Wines', startedAt:new Date().toISOString() }] } } }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'7300', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, rows:R.map(([i, d]) => ({ id:i, serial:'N-' + i, desc:d, swl:'1000', status:'', t:1 })) } })); }, [id, today, R]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500); await p.getByText('Open all', { exact:true }).click(); await p.waitForTimeout(600);
  const bars = await p.$$eval('.flbar > span', a => a.map(x => ({ t:x.textContent.trim(), h:x.innerHTML })));
  for (const k in KEYS){ const x = bars.find(y => y.t.startsWith(KEYS[k][1] + ' –')); check('inventory: ' + KEYS[k][1] + ' has the home drawing, no other picture', !!x && draw(x.h) === home[k] && !/[\u{1F300}-\u{1FAFF}\u2699]/u.test(x.t), x && x.t); }
  check('inventory fits the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (SH) for (const k in KEYS) await p.locator('.flbar', { hasText:KEYS[k][1] + ' –' }).first().screenshot({ path:SH + '/bar-' + k + '.png' });
  const logos = {}; for (const k in KEYS){ await p.goto(B + k + '/?reports=1'); await p.waitForTimeout(900); logos[k] = await p.evaluate(() => ({ s:LOGO, w:document.getElementById('logoImg').naturalWidth, h:document.getElementById('logoImg').naturalHeight })); }
  check('the six report pages have one and the same logo', new Set(Object.values(logos).map(l => l.s)).size === 1);
  check('the logo keeps its size (900 × 464), so nothing beside it moves', Object.values(logos).every(l => l.w === 900 && l.h === 464));
  const like = await p.evaluate(async u => { const px = async (src, oy) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 900; c.height = 448; const g = c.getContext('2d'); g.drawImage(i, 0, oy); return g.getImageData(0, 0, 900, 448).data; }; const a = await px(LOGO, -8), z = await px(u, 0); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - z[i]); return d / a.length; }, '../icons/logo-wide.jpg');
  check('it is the inventory\'s dark blue logo', like < 3, String(like));
  check('no page errors', !errs.length, errs.join(' | ')); console.log('\n' + pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
