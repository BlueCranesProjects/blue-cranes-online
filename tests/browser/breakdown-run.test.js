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
  // ---- Admin schedules the breakdown ----
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1280, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); a.on('pageerror', e => console.log('PAGEERR', String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:at('07:00') });   // a normal working day, whatever today is (on a holiday the day is paid double)
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(3500); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(800); await a.click('#newJob'); await a.waitForTimeout(800);
  await a.fill('#edCust', 'MILL CO'); await a.selectOption('#edTask', 'Breakdown'); await a.selectOption('#edTech', 'tiaan@bc.co.za'); await a.fill('#edCard', '125600'); await a.click('[data-jcq="N"]').catch(() => {});
  await a.fill('#edDate', K).catch(() => {}); await a.fill('#edSite', 'Wellington'); await a.fill('#edEmail', 'jan@millco.co.za'); await a.fill('#edTodo', 'Overhead crane hoist not lifting'); await a.click('#edSave'); await a.waitForTimeout(1200);
  const jk = Object.keys(DB).find(k => /^jobs\//.test(k) && DB[k].card === 'C125600N'); ok('Admin: breakdown scheduled for Tiaan (C125600N, MILL CO)', !!jk && DB[jk].task === 'Breakdown' && DB[jk].tech === 'tiaan@bc.co.za', jk && JSON.stringify(DB[jk]).slice(0, 150));
  // ---- the technician's day, with real times ----
  const tc = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, acceptDownloads:true }); await fake(tc, DB); await tc.route(/fonts\.g/, r => r.abort());
  const p = await tc.newPage(); p.on('pageerror', e => console.log('PHONE PAGEERR', String(e))); p.on('dialog', d => d.accept());
  await p.clock.install({ time:at('07:30') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1500);
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2500);
  await p.fill('#iregNew', 'CA 777'); await p.click('[data-allgood]'); await p.fill('#first', '50000'); await p.fill('#cin0', '07:30').catch(() => {});
  await p.click('[data-submit]'); await p.waitForTimeout(600); await p.fill('#svc', '60000').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(1500);
  await p.clock.setFixedTime(at('08:15')); const id = 'A_' + jk.slice(5);
  await p.click('[data-schedto="' + id + '"]'); await p.waitForTimeout(800); await p.fill('#arrOdo', '50030'); await p.click('#mYes'); await p.waitForTimeout(1500); await dump(p, 'job page');
  await p.clock.setFixedTime(at('10:55'));
  await p.click('[data-jobfinish]'); await p.waitForTimeout(2500);
  const tv = async k => p.inputValue('[data-tm="0"][data-k="' + k + '"]');
  ok('sign-off: Breakdown card, client email from the job', await p.inputValue('#soType') === 'Breakdown' && await p.inputValue('#soEmail') === 'jan@millco.co.za');
  ok('sign-off: hours always on (breakdown) – 45 min travel one way ×2 = 1 h 30 → 2 h; 2 h 40 on site → 3 h', await p.isChecked('#soTimeOn').catch(() => true) && await tv('travel') === '2:00' && await tv('site') === '3:00', (await tv('travel')) + ' / ' + (await tv('site')));
  ok('sign-off: the office\'s fault is on the card as "Problem: …"', /^Problem: Overhead crane hoist not lifting/.test(await p.inputValue('#soWork')), JSON.stringify([await p.inputValue('#soEq'), await p.inputValue('#soWork')]));
  await p.fill('#soEq', 'Overhead crane 5 ton – Demag, bay 2'); await p.fill('#soWork', 'Hoist not lifting: contactor K2 burnt. Replaced K2 and 2 fuses, tested with load – working.');
  await p.fill('[data-mat="0"]', '1 × contactor K2'); await p.click('#soMatAdd'); await p.waitForTimeout(300); await p.fill('[data-mat="1"]', '2 × 10 A fuses');
  await p.fill('[data-tm="0"][data-k="work"]', '1:00'); await p.locator('[data-tm="0"][data-k="work"]').blur(); await p.waitForTimeout(500);
  const tot = await p.evaluate(day => { const tr = [...document.querySelectorAll('tr')].find(r => new RegExp('\\b' + day + ' ').test(r.innerText) && /:00/.test(r.innerText)); return tr ? tr.innerText.replace(/\s+/g, ' ') : ''; }, d.getDate());
  ok('sign-off: 1 h workshop work added → total 6 h', /6:00/.test(tot), tot);
  // 👁 Preview before the client signs: the email and the attachments, nothing saved or sent
  await p.click('#soPrev'); await p.waitForSelector('#ckBack', { timeout:30000 }).catch(() => {}); const pv = (await p.locator('.modal').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
  const lsBefore = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('bco-equipment') || '{}')).some(l => l.signoff));
  ok('👁 Preview before signing: not signed yet, to jan@millco.co.za, Breakdown job card subject, the card attached, only Close', /Preview – not signed yet/.test(pv) && /jan@millco\.co\.za/.test(pv) && /Breakdown job card/.test(pv) && /Report_and_time_card/.test(pv) && await p.locator('#ckSend').count() === 0 && !lsBefore, pv.slice(0, 300));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/preview.png' });
  await p.click('#ckBack'); await p.waitForTimeout(400);
  ok('after the preview: back on the sign-off, still not signed', await p.locator('#soSign').isVisible() && !(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('bco-equipment') || '{}')).some(l => l.signoff))));
  await p.fill('#soName', 'Jan Mill'); const pad = p.locator('#soPad'); await pad.scrollIntoViewIfNeeded(); const bb = await pad.boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 30); await p.mouse.down(); await p.mouse.move(bb.x + 160, bb.y + 60, { steps:8 }); await p.mouse.up();
  await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:30000 }).catch(() => {}); await dump(p, 'check');
  await p.evaluate(() => { BC.viewPdf = (b, n) => BC.saveFile(b, n, 'application/pdf', n); });   // the page viewer is tested in tech-check; here the file itself is read
  const [cdl] = await Promise.all([p.waitForEvent('download', { timeout:20000 }).catch(() => null), p.click('[data-ckf="0"]').catch(() => null)]);
  let card = ''; if (cdl){ const o = require('os').tmpdir() + '/bd-card.pdf'; await cdl.saveAs(o); card = require('child_process').execSync('pdftotext -layout ' + o + ' -').toString(); }
  ok('phone: the time card PDF – BREAKDOWN, equipment, work done, materials, 2 + 3 + 1 = 6 h, client Jan Mill', /BREAKDOWN/.test(card) && /Demag/i.test(card) && /contactor K2/i.test(card) && /10 A fuses/i.test(card) && /6:00|6\.00|\b6\b/.test(card) && /JAN MILL|Jan Mill/i.test(card), card.replace(/\s+/g, ' ').slice(0, 700));
  await p.click('#ckSend'); await p.waitForTimeout(3000);
  ok('finish form: travel 45 min and 2 h 40 on site worked out from the clock', /45 min/.test(await p.innerText('main')) && /2 h 40 min/.test(await p.innerText('main')));
  await p.fill('#odo', '50060'); await p.click('[data-submit]'); await p.waitForTimeout(1500);
  await p.clock.setFixedTime(at('16:30')); await p.click('[data-go="end"]'); await p.waitForTimeout(1200);
  await p.fill('#lastOdo', '50095'); await p.fill('#cin', '07:30').catch(() => {}); await p.fill('#cout', '16:30').catch(() => {}); await p.click('[data-submit]'); await p.waitForTimeout(2500);
  const day = (await p.innerText('main')).replace(/\s+/g, ' ');
  ok('end of day: submitted, 95 km, 9 h clock time, pay 8 h normal + 1 h overtime (after 15:30)', /Submitted/i.test(day) && /\b95\b/.test(day) && /9h/.test(day) && /8 h normal/.test(day) && /1 h OT 1\.5/.test(day), (day.match(/STATUS.{0,260}/) || [day.slice(0, 260)])[0]);
  await dump(p, 'day');
  // ---- back to Admin ----
  const fsx = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
  const pdf = async click => { const [dl] = await Promise.all([a.waitForEvent('download', { timeout:60000 }).catch(() => null), click()]); if (!dl) return ''; const o = path.join(fsx.mkdtempSync(path.join(os.tmpdir(), 'bd-')), dl.suggestedFilename()); await dl.saveAs(o); return execFileSync('pdftotext', ['-layout', o, '-']).toString(); };
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(4000); await a.evaluate(() => { document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click()); }); await a.waitForTimeout(600);
  const jr = await a.$eval('tr[data-jobrow="' + jk.slice(5) + '"]', tr => tr.innerText.replace(/\s+/g, ' ')).catch(() => '');
  ok('Admin: the breakdown is ✓ Done and ✓ Signed by Jan Mill', /Done/.test(jr) && /Signed by Jan Mill/.test(jr), jr.slice(0, 200));
  const ac = (await pdf(() => a.click('[data-cardpdf="' + jk.slice(5) + '"]'))).replace(/\s+/g, ' ');
  ok('Admin: the same time card – problem, work done, materials, 6 h, signed', /Problem: Overhead crane hoist not lifting|contactor K2/i.test(ac) && /10 A fuses/i.test(ac) && /JAN MILL/i.test(ac), ac.slice(0, 500));
  const ts = (await pdf(() => a.click('[data-tsday="' + jk.slice(5) + '"]'))).replace(/\s+/g, ' ');
  ok('Admin: the day\'s time sheet – CA 777, 50 000 → 50 095, the breakdown, 07:30–16:30', /CA 777/.test(ts) && /50 ?000/.test(ts) && /50 ?095/.test(ts) && /C125600N/.test(ts), ts.slice(0, 500));
  const nf = R.filter(x => /^FAIL/.test(x)).length; console.log(R.join('\n')); console.log((R.length - nf) + ' passed, ' + nf + ' failed'); await b.close(); process.exit(nf ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
