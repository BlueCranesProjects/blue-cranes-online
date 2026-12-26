// 21 Dec: unplanned breakdowns started on the phone (+ Unplanned job) – Kind of work (Breakdown first), What is wrong?, client email on the form;
// the sign-off opens as that type with "Problem: …" and the email; a job without a card number gets the client's name and a number (PACK 01) and
// its certificates PACK01/1; a Breakdown + Load test with an item added on site; end of day; Admin shows both (Unplanned, signed) with their files.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/breakdown-unplanned.test.js
// 21 Dec: a breakdown from start to finish with real times – Admin schedules it with the fault, the technician starts the day 07:30, arrives 08:15,
// finishes 10:55 (hours on the card: travel 45 min × 2 → 2 h, 2 h 40 on site → 3 h, + 1 h workshop = 6 h; the fault as "Problem:", materials),
// the client signs, end of day 16:30 (8 h normal + 1 h overtime), and Admin sees it signed with the same time card and the day's time sheet.
// Standby callouts have their own tests (callout, callout-email). Run: python3 -m http.server 8786, then node tests/browser/breakdown-run.test.js
const { chromium } = require('playwright'); const B = 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const d = new Date('2026-12-23T10:00:00+02:00'), K = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const U = 'users/u-tiaanbccoza'; const at = hm => new Date(K + 'T' + hm + ':00+02:00');
const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 7', sig:SIG }], emails:['tiaan@bc.co.za'] },
  [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
  'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG } };
(async () => { const b = await chromium.launch(); const R = []; const ok = (n, c, x) => R.push((c ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : ''));
  const dump = async (p, tag) => { if (!process.env.DUMP) return; console.log('==== ' + tag + ' ' + p.url()); console.log((await p.innerText('body')).replace(/\n+/g, ' | ').slice(0, 1500)); console.log(await p.$$eval('input, select, button, textarea', xs => xs.filter(x => x.offsetParent).map(x => x.tagName[0] + '#' + x.id + (Object.keys(x.dataset || {}).length ? JSON.stringify(x.dataset) : '') + ' ' + (x.value || x.textContent || x.placeholder || '').trim().slice(0, 24)).join(' ; '))); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1280, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); a.on('pageerror', e => console.log('PAGEERR', String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:at('07:00') });   // a normal working day, whatever today is (on a holiday the day is paid double)
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  // ---- the technician's day, with real times ----
  const tc = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, acceptDownloads:true }); await fake(tc, DB); await tc.route(/fonts\.g/, r => r.abort());
  const p = await tc.newPage(); p.on('pageerror', e => console.log('PHONE PAGEERR', String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:at('07:30') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2500);
  await p.fill('#iregNew', 'CA 777'); await p.click('[data-allgood]'); await p.fill('#first', '50000'); await p.fill('#cin0', '07:30').catch(() => {});
  await p.click('[data-submit]'); await p.waitForTimeout(600); await p.fill('#svc', '60000').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(1500);
  const sign = async name => { await p.fill('#soName', name); const pad = p.locator('#soPad'); await pad.scrollIntoViewIfNeeded(); const bb = await pad.boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 30); await p.mouse.down(); await p.mouse.move(bb.x + 160, bb.y + 60, { steps:8 }); await p.mouse.up();
    await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:8000 }).catch(() => {}); if (await p.locator('#ckSend').count()) await p.click('#ckSend'); await p.waitForTimeout(3000); };
  // ---- job A: an unplanned breakdown (with a job card) ----
  await p.clock.setFixedTime(at('08:05')); await p.click('[data-addjob]'); await p.waitForTimeout(1000);
  ok('+ Unplanned job: Kind of work (Breakdown first), What is wrong?, client email', await p.inputValue('#taskIn') === 'Breakdown' && /What is wrong/.test(await p.innerText('#todoLab')) && await p.locator('#emailIn').count() === 1);
  await p.fill('#cardNo', '125700'); await p.click('[data-jcq="N"]'); await p.fill('#customer', 'FARM CO'); await p.fill('#contactIn', 'Koos'); await p.fill('#siteIn', 'Robertson');
  await p.fill('#todoIn', 'Hoist runs but does not lift'); await p.fill('#emailIn', 'koos@farmco.co.za'); await p.click('[data-submit]'); await p.waitForTimeout(1000);
  await p.fill('#arrOdo', '50030'); await p.click('#mYes'); await p.waitForTimeout(1200);
  await p.clock.setFixedTime(at('10:20')); await p.click('[data-jobfinish]'); await p.waitForTimeout(2500);
  ok('sign-off: type Breakdown, "Problem: Hoist runs but does not lift", email koos@…, hours on: 35 min ×2 → 2 h, 2 h 15 → 3 h', await p.inputValue('#soType') === 'Breakdown' && /^Problem: Hoist runs but does not lift/.test(await p.inputValue('#soWork')) && await p.inputValue('#soEmail') === 'koos@farmco.co.za'
    && await p.inputValue('[data-tm="0"][data-k="travel"]') === '2:00' && await p.inputValue('[data-tm="0"][data-k="site"]') === '3:00', [await p.inputValue('#soType'), await p.inputValue('#soWork'), await p.inputValue('#soEmail')].join(' | '));
  await p.fill('#soEq', 'Chain hoist 1 ton – Kito'); await p.fill('#soWork', 'Problem: Hoist runs but does not lift.\nWork done: replaced the brake disc, tested – working.'); await p.fill('[data-mat="0"]', '1 × brake disc');
  await sign('Koos Farm'); await p.fill('#odo', '50060'); await p.click('[data-submit]'); await p.waitForTimeout(1500);
  // ---- job B: an unplanned Breakdown + Load test, no job card number, an item added on site ----
  await p.clock.setFixedTime(at('11:00')); await p.click('[data-addjob]'); await p.waitForTimeout(1000);
  await p.fill('#cardNo', ''); await p.fill('#customer', 'PACK CO'); await p.selectOption('#taskIn', 'Breakdown + Load test'); await p.fill('#todoIn', 'Chain block slipping'); await p.fill('#siteIn', 'Worcester'); await p.click('[data-submit]'); await p.waitForTimeout(1000);
  await p.fill('#arrOdo', '50090'); await p.click('#mYes'); await p.waitForTimeout(1200); await dump(p, 'job B page');
  await p.click('[data-type="EQUIPMENT"]'); await p.waitForTimeout(3000); await p.click('#add'); await p.waitForTimeout(800); await dump(p, 'added item');
  await p.fill('#s1', 'CB9'); await p.fill('#d1', 'CHAIN BLOCK'); await p.locator('#d1').blur(); await p.fill('#w1', '2000'); await p.locator('#w1').blur(); await p.waitForTimeout(400);
  await p.click('[data-st="1"][data-v="SAFE"]'); await p.waitForTimeout(600);
  await p.click('a[data-back]'); await p.waitForTimeout(2500);
  await p.clock.setFixedTime(at('12:30')); await p.click('[data-jobfinish]'); await p.waitForTimeout(2500); await dump(p, 'job B signoff');
  ok('job B (no job card): numbered PACK 01; sign-off Breakdown + Load test, the fault, the chain block, hours on', /PACK 01/.test(await p.innerText('body')) && await p.locator('[data-tm="0"][data-k="site"]').count() === 1 && await p.inputValue('#soType') === 'Breakdown + Load test' && /^Problem: Chain block slipping/.test(await p.inputValue('#soWork')) && /See the inventory/.test(await p.inputValue('#soWork')), [await p.inputValue('#soType'), await p.inputValue('#soWork')].join(' | '));
  await sign('Piet Pack'); await p.fill('#odo', '50120'); await p.click('[data-submit]'); await p.waitForTimeout(1500);
  // ---- end of day ----
  await p.clock.setFixedTime(at('15:30')); await p.click('[data-go="end"]'); await p.waitForTimeout(1200);
  await p.fill('#lastOdo', '50150'); await p.fill('#cin', '07:30').catch(() => {}); await p.fill('#cout', '15:30').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(2500);
  const day = (await p.innerText('main')).replace(/\s+/g, ' '); ok('end of day: submitted, both jobs done, 8 h normal', /Submitted/i.test(day) && /FARM CO/.test(day) && /PACK CO/.test(day) && /8 h normal/.test(day), (day.match(/STATUS.{0,300}/) || [''])[0]);
  const sh = DB[U + '/items/sheet-' + K]; const jb = ((sh && sh.jobs) || []).find(x => x.customer === 'PACK CO'); ok('saved on the time sheet: kind of work and fault on both unplanned jobs', ((sh && sh.jobs) || []).filter(x => x.task && x.todo).length === 2, JSON.stringify(((sh && sh.jobs) || []).map(x => [x.card, x.customer, x.task, x.todo])));
  // ---- Admin ----
  const fsx = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
  const pdf = async click => { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }).catch(() => null), click()]); if (!dl) return ''; const o = path.join(fsx.mkdtempSync(path.join(os.tmpdir(), 'up-')), dl.suggestedFilename()); await dl.saveAs(o); return execFileSync('pdftotext', ['-layout', o, '-']).toString().replace(/\s+/g, ' '); };
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(4000); await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"], [data-day][aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(800);
  const rows = await a.$$eval('tr[data-jobrow]', trs => trs.map(t => ({ id:t.dataset.jobrow, t:t.innerText.replace(/\s+/g, ' ') })));
  const rA = rows.find(r => /FARM CO/.test(r.t)) || {}, rB = rows.find(r => /PACK CO/.test(r.t)) || {};
  ok('Admin: the unplanned breakdown shows – Unplanned, Breakdown, ✓ Signed by Koos Farm', /Unplanned/i.test(rA.t || '') && /Breakdown/.test(rA.t || '') && /Signed by Koos Farm/.test(rA.t || ''), (rA.t || 'not found').slice(0, 220));
  ok('Admin: the unplanned Breakdown + Load test shows – signed by Piet Pack, inventory 1 of 1', /Breakdown \+ Load test/.test(rB.t || '') && /Signed by Piet Pack/.test(rB.t || '') && /1 of 1/.test(rB.t || ''), (rB.t || 'not found').slice(0, 260));
  if (rA.id){ const c = await pdf(() => a.click('[data-cardpdf="' + rA.id + '"]')); ok('Admin: FARM CO time card – BREAKDOWN, problem and work, brake disc, KOOS FARM', /BREAKDOWN/.test(c) && /brake disc/i.test(c) && /KOOS FARM/i.test(c) && /C125700N/.test(c), c.slice(0, 300)); }
  if (rB.id){ const c = await pdf(() => a.click('[data-certs="' + rB.id + '"]')); ok('Admin: PACK CO – a load test certificate for CB9, numbered PACK01/1', /LOAD TEST CERTIFICATE/.test(c) && /CB9/.test(c) && /PACK01\/1/.test(c) && !/CPACK/.test(c), c.slice(0, 300));
    const tcd = await pdf(() => a.click('[data-cardpdf="' + rB.id + '"]')); ok('Admin: PACK CO time card – BREAKDOWN + LOAD TEST, job number', /BREAKDOWN/.test(tcd) && /LOAD TEST/.test(tcd), (tcd.match(/JOB NO:.{0,80}/) || [tcd.slice(0, 200)])[0]); }
  const nf = R.filter(x => /^FAIL/.test(x)).length; console.log(R.join('\n')); console.log((R.length - nf) + ' passed, ' + nf + ' failed'); await b.close(); process.exit(nf ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
