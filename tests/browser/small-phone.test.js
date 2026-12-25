// Small phones (14 Dec): every technician screen at 360 x 640 (the team's phones) – nothing may stick out past the screen,
// a long customer name wraps between words, the location search stays in view with the keyboard open.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/small-phone.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const W = Number(process.env.W || 360), H = Number(process.env.H || 640), OUT = process.env.SHOT_DIR || '';
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); const U = 'users/u-tiaanbccoza', today = new Date(Date.now() + 2 * 36e5).toISOString().slice(0, 10);
  const cond = {}; ['Tyres','Windows','Water','Oil','Body'].forEach(k => cond[k] = 'A');
  const DB = { 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG, cell:'082 000 0000' },
    [U + '/items/settings']:{ kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123 456' },
    'jobs/J-1':{ card:'C125300N', customer:'DISPATCH SILO MILLING COMPANY (PTY) LTD', site:'Malmesbury industrial area', contact:'Morgan Mantel 082 123 4567', tech:'tiaan@bc.co.za', date:today, days:3, time:'08:00', status:'planned', task:'Installation / repairs + Load test', todo:'Repair the long travel motor on crane 3 and load test both cranes after the repair. Gate code 1234.', inv:[{ serial:'SH 1', desc:'BOW SHACKLE GALVANISED HIGH TENSILE', make:'CROSBY', swl:'2000', loc:'DISPATCH SILO PACKING 3RD FLOOR' }, { serial:'CR 3', desc:'OVERHEAD CRANE DOUBLE GIRDER', make:'DEMAG', swl:'10000', loc:'A-MIL.L 5TH FLOOR' }, { serial:'FL 1', desc:'FORKLIFT', make:'TOYOTA', swl:'2500' }, { serial:'MC 1', desc:'MAN CAGE', swl:'300' }, { serial:'', desc:'EYE BOLT', swl:'500' }] },
    [U + '/items/sheet-' + today]:{ kind:'sheet', date:today, tech:'Tiaan van Tonder', reg:'CA 123 456', firstOdo:12345, clockIn:'07:10', condition:cond, jobs:[] } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:W, height:H }, deviceScaleFactor:2, isMobile:true, hasTouch:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.dismiss());
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  const report = [];
  const shot = async name => { await p.waitForTimeout(500);
    const bad = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = []; const page = document.documentElement.scrollWidth > w + 1 ? ['PAGE WIDER: ' + document.documentElement.scrollWidth] : [];
      document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.position === 'fixed' && r.right <= w + 1) return;
        let p = e.parentElement, clipped = false; while (p){ const ps = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(ps.overflowX)){ const pr = p.getBoundingClientRect(); if (pr.right <= w + 1){ clipped = true; break; } } p = p.parentElement; }
        if (!clipped && r.right > w + 1) out.push((e.tagName + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ' → ' + Math.round(r.right) + ' "' + String(e.textContent || e.value || '').trim().slice(0, 30) + '"'); });
      return page.concat(out.filter((x, i, a) => a.indexOf(x) === i).slice(0, 8)); });
    report.push([name, bad]); if (OUT) await p.screenshot({ path:OUT + '/' + name + '.png', fullPage:true }); };
  const tap = async (re, sel) => { const ok = await p.evaluate(([re, sel]) => { const r = new RegExp(re, 'i'); const x = [...document.querySelectorAll(sel || 'button, a')].find(e => r.test(e.textContent) && e.offsetParent); if (x){ x.click(); return true; } return false; }, [re, sel]); await p.waitForTimeout(700); return ok; };
  await p.goto(B); await shot('01-home');
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000); await shot('02-jobs');
  await tap('^\\s*Vehicle', 'nav button'); await shot('03-vehicle');
  await tap('^\\s*Jobs', 'nav button'); await p.evaluate(() => { const x = document.querySelector('[data-schedopen]'); if (x) x.click(); }); await p.waitForTimeout(700); await shot('04-office-job');
  report.push(['04-office-job: long customer name not broken inside words', await p.evaluate(() => { const h = [...document.querySelectorAll('section.card div')].find(d => /^DISPATCH SILO MILLING/.test(d.textContent.trim()) && d.children.length === 0); if (!h) return ['customer name not found']; const r = document.createRange(); r.selectNodeContents(h); const lines = [...r.getClientRects()].length; const words = h.textContent.trim().split(/\s+/).length; return lines > words ? ['name broken into ' + lines + ' lines'] : []; })]);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000); await tap('^\\s*Jobs', 'nav button');
  await tap('Unplanned job'); await shot('05-unplanned-form'); await p.goBack(); await p.waitForTimeout(500);
  await tap('^\\s*Schedule', 'nav button'); await tap('Open all'); await shot('06-schedule');
  await tap('^\\s*History', 'nav button'); await shot('07-history');
  await tap('To sign'); await shot('08-tosign');
  await tap('^\\s*Jobs', 'nav button'); await tap('^\\s*Start'); await p.waitForTimeout(900); const od = p.locator('#arrOdo'); if (await od.count()){ await od.fill('12350'); await p.click('#mYes'); } await p.waitForTimeout(800); await shot('09-jobs-busy');
  await tap('^\\s*Open'); await shot('10-busy-job');
  await tap('Client.s inventory'); await p.waitForTimeout(2500); await shot('20-inventory');
  await tap('Open all'); await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await shot('21-items-open');
  await p.evaluate(() => { const x = document.querySelector('[data-setloc]'); if (x) x.click(); }); await p.waitForTimeout(400); await shot('22-location');
  await p.setViewportSize({ width:W, height:Math.round(H * 0.55) }); await p.waitForTimeout(300); await p.focus('#newLoc').catch(() => {}); report.push(['23-location-keyboard: search box in view', await p.evaluate(() => { const e = document.getElementById('newLoc'); if (!e) return ['location picker did not open']; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight ? [] : ['search box off screen']; })]);
  await p.setViewportSize({ width:W, height:H }); await tap('^Cancel$');
  await p.evaluate(() => { const x = document.getElementById('dlTog'); if (x) x.click(); }); await shot('24-downloads');
  for (const [n, sel] of [['30-crane', '[data-cropen]'], ['31-forklift', '[data-flopen]'], ['32-mancage', '[data-mcopen]']]){
    await p.evaluate(sel => { const x = document.querySelector(sel); if (x) x.click(); }, sel); await p.waitForTimeout(2500); await shot(n); await p.goBack(); await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); }
  await tap('Finish job'); await p.waitForTimeout(1200); await shot('40-signoff');
  let pass = 0, fail = 0; report.forEach(([n, bad]) => { const ok = !bad.length; ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + W + ' px: ' + n + (ok ? '' : ' → ' + bad.join(' | '))); });
  errs.length ? fail++ : pass++; console.log((errs.length ? 'FAIL' : 'PASS') + ' – no page errors' + (errs.length ? ' → ' + errs.join(' | ') : ''));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
