// 17 Dec: a public holiday on a weekday – not worked: 8 h paid at normal rate; worked: the worked hours at double.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const cp = require('child_process'), os = require('os'), fs = require('fs'); const SH = process.env.SHOT_DIR;
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  async function run(sheets){ const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 }, acceptDownloads:true });
    await fake(ctx, { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } });
    await ctx.route(/fonts\.g/, r => r.abort()); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.clock.install({ time:new Date('2026-12-17T09:00:00+02:00') });
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
    await p.evaluate(sh => { const S = (d, i, o) => ({ date:d, clockIn:i, clockOut:o, firstOdo:1000, lastOdo:1100, status:'submitted', jobs:[] });
      const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = {}; sh.forEach(([d, i, o]) => ts.sheets[d] = S(d, i, o)); localStorage.setItem('dts-v1', JSON.stringify(ts)); }, sheets);
    await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000);
    await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*History\s*$/.test(x.textContent)).click()); await p.waitForTimeout(800);
    const main = await p.innerText('main');
    if (SH && sheets.length === 2) await p.screenshot({ path:SH + '/hol-history.png', fullPage:true });
    await p.click('#hrsPdf'); await p.waitForTimeout(400); await p.fill('#hrFrom', '2026-12-14'); await p.fill('#hrTo', '2026-12-17');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout:20000 }).catch(() => null), p.click('#hrGo')]);
    let txt = ''; if (dl){ const o = os.tmpdir() + '/hol.pdf'; await dl.saveAs(o); txt = cp.execSync('pdftotext -layout ' + o + ' -').toString(); if (SH && sheets.length === 2) fs.copyFileSync(o, SH + '/hol.pdf'); }
    await ctx.close(); return { main, txt, errs }; }
  // not worked on the holiday (Wed 16 Dec)
  const a = await run([['2026-12-15', '07:30', '15:30'], ['2026-12-17', '07:30', '08:30']]);
  check('History: the holiday shows as 8 h paid (normal)', /🎉 .*16 Dec.*Day of Reconciliation/.test(a.main) && /Public holiday – 8 h paid \(normal\)/.test(a.main), (a.main.match(/🎉.*\n.*/) || [''])[0]);
  check('month total: 8 h worked + 8 h holiday + 1 h = 17 h normal', /17 h normal/.test(a.main), (a.main.match(/\d+ h[^\n]*normal[^\n]*/) || [''])[0]);
  check('hours report: Wed 16/12 PAID HOLIDAY 8:00 normal', /Wed 16\/12\/2026\s+PAID HOLIDAY\s+Day of Reconciliation\s+8:00/.test(a.txt), (a.txt.match(/Wed 16.*$/m) || [''])[0]);
  check('hours report total 17:00 normal', /Total hours :\s+17:00/.test(a.txt), (a.txt.match(/Total hours.*$/m) || [''])[0]);
  // worked on the holiday: only the worked hours, at double
  const w = await run([['2026-12-15', '07:30', '15:30'], ['2026-12-16', '08:00', '12:00'], ['2026-12-17', '07:30', '08:30']]);
  check('worked holiday: no 8 h line, 4 h double', !/Public holiday – 8 h paid/.test(w.main) && /4 h double 2×/.test(w.main), (w.main.match(/[^\n]*double[^\n]*/) || [''])[0]);
  check('hours report: Wed 16/12 worked 4:00 at OT 2, total 9:00 normal', /Wed 16\/12\/2026\s+IN-08:00\s+OUT-12:00.*\.\s+\.\s+4:00/.test(w.txt) && /Total hours :\s+9:00\s+\.\s+4:00/.test(w.txt), [(w.txt.match(/Wed 16.*$/m) || [''])[0], (w.txt.match(/Total hours.*$/m) || [''])[0]].join(' | '));
  check('no page errors', !a.errs.length && !w.errs.length, a.errs.concat(w.errs).join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
