// 16 Dec: standby callout – its own sheet: left home (time + odometer) → on site → left site → home (time + odometer), the job and the client's signature.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/callout.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const fs = require('fs'), cp = require('child_process'), os = require('os'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 }, acceptDownloads:true });
  await fake(ctx, { [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG } });
  await ctx.route(/fonts\.g/, r => r.abort()); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:new Date('2026-12-16T21:40:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}');
    ts.sheets = { '2026-12-15':{ date:'2026-12-15', tech:'Tiaan van Tonder', reg:'CA 123-456', firstOdo:85100, lastOdo:85200, clockIn:'07:30', clockOut:'16:00', status:'submitted', jobs:[] } };
    ts.settings = { tech:'Tiaan van Tonder', reg:'CA 123-456' }; localStorage.setItem('dts-v1', JSON.stringify(ts)); });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000);
  check('no day started: the Standby callout button is on the start screen', await p.locator('[data-conew]').count() === 1);
  await p.click('[data-conew]'); await p.waitForTimeout(500);
  check('callout opens: left home 21:40, vehicle and odometer from the last sheet', await p.inputValue('#co_homeOut') === '21:40' && await p.inputValue('#co_startKm') === '85200' && await p.inputValue('#co_reg') === 'CA 123-456',
    [await p.inputValue('#co_homeOut'), await p.inputValue('#co_startKm'), await p.inputValue('#co_reg')].join(' '));
  await p.selectOption('#coAsst', '__new'); await p.fill('#coAsstNew', 'Sipho Ndlovu'); await p.locator('#coAsstNew').blur(); await p.waitForTimeout(500);
  check('assistant can be added on the callout', await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('dts-v1')).callouts)[0].assistant) === 'Sipho Ndlovu');
  await p.click('#coNext'); await p.waitForTimeout(200);
  check('Arrived on site needs the customer first', /customer/i.test(await p.innerText('#coErr')));
  await p.fill('#co_customer', 'Distell Stellenbosch'); await p.fill('#co_site', 'Adam Tas'); await p.fill('#co_contact', 'Johan (night shift)');
  await p.fill('#co_fault', 'Overhead crane hoist trips on lift'); await p.waitForTimeout(600);
  await p.clock.setFixedTime(new Date('2026-12-16T22:00:00+02:00')); await p.click('#coNext'); await p.waitForTimeout(400);
  check('Arrived on site 22:00; no job card number: the client name and 01', await p.inputValue('#co_siteIn') === '22:00' && await p.inputValue('#co_card') === 'DISTELL 01', await p.inputValue('#co_card'));
  await p.fill('#co_work', 'Replaced hoist contactor K2, tested with load, crane working'); await p.waitForTimeout(600);
  await p.clock.setFixedTime(new Date('2026-12-16T23:05:00+02:00'));
  // the client signs on the normal sign-off page (breakdown job card)
  await p.click('#coSign'); await p.waitForURL(/equipment\/\?signoff=1/); await p.waitForTimeout(2500);
  const work = await p.inputValue('#soWork').catch(() => ''), type = await p.inputValue('#soType').catch(() => '');
  check('sign-off: Breakdown job card, job DISTELL 01', type === 'Breakdown' && /DISTELL 01/.test(await p.innerText('body')), type);
  check('sign-off: the problem and work done filled in', /^Standby callout\.\n/.test(work) && !/left home/.test(work) && /Problem: Overhead crane hoist trips/.test(work) && /Work done: Replaced hoist contactor/.test(work), work);
  check('no File updated / New file needed on a callout sign-off', !/File updated/.test(await p.innerText('main')));
  check('no hours on the sign-off: time record off, the card says CALLOUT – 4 HOURS', !(await p.isChecked('#soTimeOn')) && !(await p.locator('table.sot').count()) && /CALLOUT – 4 HOURS/.test(await p.innerText('main')));
  // the hours when the client signs: drive there and back + site time up to now, rounded up (4 at least)
  const hrs = await p.evaluate(() => [window._bcCalloutHours({ date:'2026-12-16', homeOut:'09:30', siteIn:'10:00', siteOut:'', homeIn:'' }), window._bcCalloutHours({ date:'2026-12-16', homeOut:'09:30', siteIn:'10:00', siteOut:'14:27', homeIn:'15:00' }), window._bcCalloutHours({ date:'2026-12-16', homeOut:'21:40', siteIn:'22:00', siteOut:'23:00', homeIn:'' })]);
  check('hours at signing: 09:30 → site 10:00 → client signs at 14:27 → 6 h (1 h travel + 5 h site); short callout → 4 h', hrs[1] === 6 && hrs[2] === 4, hrs.join(' '));
  if (SH) await p.screenshot({ path:SH + '/co-signoff.png', fullPage:true });
  await p.fill('#soName', 'Johan Smit');
  await p.locator('#soPad').scrollIntoViewIfNeeded(); const box = await p.locator('#soPad').boundingBox(); await p.mouse.move(box.x + 30, box.y + 80); await p.mouse.down(); await p.mouse.move(box.x + 120, box.y + 40, { steps:6 }); await p.mouse.move(box.x + 220, box.y + 100, { steps:6 }); await p.mouse.up();
  await p.waitForTimeout(400); await p.click('#soSign'); await p.waitForTimeout(600);
  await p.waitForURL(/timesheet/, { timeout:10000 }).catch(() => {}); await p.waitForTimeout(2500);
  check('back on the callout: signed by Johan Smit', /Signed by Johan Smit/.test(await p.innerText('main').catch(() => '')), p.url());
  await p.clock.setFixedTime(new Date('2026-12-16T23:10:00+02:00')); await p.click('#coNext'); await p.waitForTimeout(400);
  check('Left site 23:10', await p.inputValue('#co_siteOut') === '23:10');
  await p.clock.setFixedTime(new Date('2026-12-16T23:35:00+02:00')); await p.click('#coNext'); await p.waitForTimeout(300);
  check('Home needs the odometer at home', /odometer/i.test(await p.innerText('#coErr')));
  await p.fill('#co_endKm', '85262'); await p.waitForTimeout(500);
  if (SH) await p.screenshot({ path:SH + '/co-phone.png', fullPage:true });
  await p.click('#coNext'); await p.waitForTimeout(500);
  const sum = await p.innerText('#coSum');
  check('finished: travel 20 min, on site 1 h 10 min, home 25 min, 62 km', /20 min/.test(sum) && /1 h 10 min/.test(sum) && /25 min/.test(sum) && /62/.test(sum), sum.replace(/\s+/g, ' '));
  check('pay: 1 h 55 min double (public holiday)', /1 h 55 min double 2×/.test(sum), sum.replace(/\s+/g, ' '));
  check('client pays 4 h – callout minimum', /Client pays 4 h – callout minimum 4 h/.test(sum), sum.replace(/\s+/g, ' '));
  const saved = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('dts-v1')).callouts || {})[0]);
  check('saved: done, DISTELL 01, signature copied from the sign-off', saved && saved.status === 'done' && saved.card === 'DISTELL 01' && saved.signName === 'Johan Smit' && /^data:image\/png/.test(saved.sig || ''), saved && [saved.status, saved.card, saved.signName].join(' '));
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout:20000 }).catch(() => null), p.click('#coPdf')]);
  let txt = ''; const out = os.tmpdir() + '/callout.pdf';
  if (dl){ await dl.saveAs(out); txt = cp.execSync('pdftotext -layout ' + out + ' -').toString(); if (SH) fs.copyFileSync(out, SH + '/callout.pdf'); }
  check('PDF: CALLOUT SHEET with customer, job no and vehicle', /CALLOUT SHEET/.test(txt) && /Distell Stellenbosch/.test(txt) && /DISTELL 01/.test(txt) && /CA 123-456/.test(txt), dl && dl.suggestedFilename());
  check('PDF: the four times and both odometers', /Left home\s+21:40\s+85 200/.test(txt) && /Arrived on site\s+22:00/.test(txt) && /Left site\s+23:10/.test(txt) && /Home\s+23:35\s+85 262/.test(txt), (txt.match(/Left home.*$/m) || [''])[0]);
  check('PDF: total 1 h 55 min · 62 km, client pays 4 h (callout minimum)', /TOTAL 1 h 55 min\s+·\s+62 km/.test(txt) && /CLIENT PAYS 4 h \(CALLOUT MINIMUM\)/.test(txt));
  check('PDF: the assistant', /Assistant:\s+Sipho Ndlovu/.test(txt));
  check('PDF: what was wrong, work done, client name', /hoist trips/.test(txt) && /contactor K2/.test(txt) && /Johan Smit/.test(txt));
  // the signed job card (breakdown paper) for the client
  await p.click('#coSign'); await p.waitForURL(/equipment/); await p.waitForTimeout(2500);
  const [cdl] = await Promise.all([p.waitForEvent('download', { timeout:20000 }).catch(() => null), p.click('#soPdf')]);
  let ctxt = ''; if (cdl){ const o3 = os.tmpdir() + '/callout-card.pdf'; await cdl.saveAs(o3); ctxt = cp.execSync('pdftotext -layout ' + o3 + ' -').toString(); if (SH) fs.copyFileSync(o3, SH + '/card.pdf'); }
  check('job card PDF: breakdown card with the problem and CALLOUT – 4 HOURS on Wednesday (no hours)', /BREAKDOWN/.test(ctxt) && /Problem: Overhead crane/.test(ctxt) && /WED\s+16\/12\s+CALLOUT – 4 HOURS/.test(ctxt) && !/\d:\d\d\s+\d:\d\d/.test(ctxt.split('TIME RECORD')[1] || '') && /Johan Smit/i.test(ctxt) && !/FILE UPDATED|NEW FILE NEEDED/.test(ctxt) && /STANDBY CALLOUT/.test(ctxt), (ctxt.match(/WED.*$/m) || [''])[0]);
  await p.goBack(); await p.waitForTimeout(2000);
  // a long callout: more than 4 hours is billed as it is
  const big = await p.evaluate(() => { const c = { date:'2026-12-18', homeOut:'20:00', siteIn:'21:10', siteOut:'23:30', homeIn:'00:40' }; return window.BCT && window.BCT._coCalc ? window.BCT._coCalc(c) : null; });
  check('long callout: travel 3 h + site 3 h = 6 h billed', big && big.billed === 6 && big.billTravel === 3 && big.billSite === 3, JSON.stringify(big && { b:big.billed, t:big.billTravel, s:big.billSite }));
  // History: the callout is listed with its hours
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*Home\s*$/.test(x.textContent) || x.getAttribute('aria-label') === 'Back').click()).catch(() => {});
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(1500);
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*History\s*$/.test(x.textContent)).click()); await p.waitForTimeout(800);
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-hm]')].find(x => /Dec/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(500);
  const hist = await p.innerText('main');
  check('History lists the callout with its hours', /📞 .*Callout/.test(hist) && /21:40–23:35 · 1 h 55 min double 2×/.test(hist), (hist.match(/📞.*\n.*\n.*/) || [''])[0]);
  // next morning: the first odometer reading comes from the callout
  await p.evaluate(() => [...document.querySelectorAll('button')].find(x => /Vehicle/.test(x.textContent) && x.dataset.go === 'vehicle').click()); await p.waitForTimeout(500);
  check('next morning: first odometer from the last day sheet (85200), not from the callout', await p.inputValue('#first') === '85200', await p.inputValue('#first'));
  check('no page errors (technician)', !errs.length, errs.join(' | '));
  // Admin: the callout shows on the Jobs tab with a ⬇ Callout sheet button
  const ctx2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true });
  await fake(ctx2, { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    [U + '/items/callout-' + saved.id]:Object.assign({ kind:'callout' }, saved) });
  await ctx2.route(/fonts\.g/, r => r.abort()); const a = await ctx2.newPage(); const aerr = []; a.on('pageerror', e => aerr.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-17T08:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const card = await a.innerText('#coCard').catch(() => '');
  check('Admin: Standby callouts card – client, job card, times, km, signed', /Distell Stellenbosch/.test(card) && /\+ Sipho Ndlovu/.test(card) && /DISTELL 01/.test(card) && /left home 21:40/.test(card) && /1:55 h/.test(card) && /62 km/.test(card) && /Signed/.test(card), card.replace(/\s+/g, ' '));
  if (SH) await a.locator('#coCard').screenshot({ path:SH + '/co-admin.png' });
  const [adl] = await Promise.all([a.waitForEvent('download', { timeout:30000 }).catch(() => null), a.click('[data-copdf]')]);
  let atxt = ''; if (adl){ const o2 = os.tmpdir() + '/callout-admin.pdf'; await adl.saveAs(o2); atxt = cp.execSync('pdftotext -layout ' + o2 + ' -').toString(); }
  check('Admin: ⬇ Callout sheet gives the same PDF', /CALLOUT SHEET/.test(atxt) && /Distell Stellenbosch/.test(atxt) && /TOTAL 1 h 55 min/.test(atxt), adl && adl.suggestedFilename());
  check('no page errors (Admin)', !aerr.length, aerr.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
