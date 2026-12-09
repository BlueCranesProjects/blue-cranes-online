// History → Pay period → ⬇ Hours report: pick From / To, the PDF lists every day (clock in / out, Normal, OT 1.5, OT 2) with totals.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/hours-report.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const fs = require('fs'), cp = require('child_process'), os = require('os');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 }, acceptDownloads:true });
  await fake(ctx, { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } });
  await ctx.route(/fonts\.g/, r => r.abort()); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time:new Date('2026-12-09T09:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const S = (d, i, o) => ({ date:d, clockIn:i, clockOut:o, firstOdo:1000, lastOdo:1100, status:'submitted', jobs:[] });
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = { '2026-11-23':S('2026-11-23', '07:30', '17:45'), '2026-11-24':S('2026-11-24', '07:30', '15:30'),
      '2026-11-28':S('2026-11-28', '07:30', '12:45'), '2026-11-29':S('2026-11-29', '08:00', '10:00'), '2026-12-07':S('2026-12-07', '07:30', '16:00') };
    localStorage.setItem('dts-v1', JSON.stringify(ts)); });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000);
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*History\s*$/.test(x.textContent)).click()); await p.waitForTimeout(800);
  await p.click('#hrsPdf'); await p.waitForTimeout(400);
  check('the dialog starts on the pay period (23 Nov) up to today (9 Dec)', await p.inputValue('#hrFrom') === '2026-11-23' && await p.inputValue('#hrTo') === '2026-12-09', await p.inputValue('#hrFrom') + ' – ' + await p.inputValue('#hrTo'));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/hours-dialog.png' });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout:20000 }).catch(() => null), p.click('#hrGo')]);
  let txt = '', out = os.tmpdir() + '/hours.pdf';
  if (dl){ await dl.saveAs(out); txt = cp.execSync('pdftotext -layout ' + out + ' -').toString(); if (process.env.SHOT_DIR) fs.copyFileSync(out, process.env.SHOT_DIR + '/hours.pdf'); }
  check('a PDF named Hours_Tiaan_van_Tonder_2026-11-23_to_2026-12-09.pdf', !!dl && dl.suggestedFilename() === 'Hours_Tiaan_van_Tonder_2026-11-23_to_2026-12-09.pdf', dl && dl.suggestedFilename());
  check('every day listed (23 Nov … 9 Dec), name and period on top', /Mon 23\/11\/2026/.test(txt) && /Wed 9\/12\/2026/.test(txt) && /Sun 6\/12\/2026/.test(txt) && /TIAAN VAN TONDER/.test(txt));
  check('Mon 23/11: IN-07:30 OUT-17:45, 8:00 normal, 2:15 OT 1.5', /Mon 23\/11\/2026\s+IN-07:30\s+OUT-17:45\s+8:00\s+2:15/.test(txt), (txt.match(/Mon 23\/11.*$/m) || [''])[0]);
  check('Sat 28/11: 5:15 OT 1.5; Sun 29/11: 2:00 OT 2', /Sat 28\/11\/2026\s+IN-07:30\s+OUT-12:45\s+\.\s+5:15/.test(txt) && /Sun 29\/11\/2026\s+IN-08:00\s+OUT-10:00\s+\.\s+\.\s+2:00/.test(txt));
  check('totals: 24:00 normal, 8:00 OT 1.5, 2:00 OT 2', /Total hours :\s+24:00\s+8:00\s+2:00/.test(txt), (txt.match(/Total hours.*$/m) || [''])[0]);
  // pay rules: normal 07:30–15:30 weekdays; OT 1.5 15:30–midnight and Saturdays; double midnight–07:00, Sundays and public holidays
  const ph = await p.evaluate(() => { const H = (k, i, o) => { const z = window.BCH.payHours({ clockIn:i, clockOut:o }, k); return [z.normal, z.ot, z.dbl].map(x => Math.round(x * 60)).join('/'); };
    return { early:H('2026-12-08', '05:00', '17:00'), late:H('2026-12-08', '07:30', '23:00'), night:H('2026-12-08', '07:30', '02:00'), friSat:H('2026-12-11', '20:00', '02:00'),
      sat:H('2026-12-12', '06:00', '12:00'), satSun:H('2026-12-12', '20:00', '01:00'), sun:H('2026-12-13', '08:00', '10:00'), hol:H('2026-12-16', '07:30', '15:30') }; });
  const want = { early:'510/90/120', late:'480/450/0', night:'480/510/120', friSat:'0/240/120', sat:'0/300/60', satSun:'0/240/60', sun:'0/0/120', hol:'0/0/480' };
  for (const [k, v] of Object.entries(want)) check('pay rule ' + k + ' (normal/OT1.5/double minutes) = ' + v, ph[k] === v, ph[k]);
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
