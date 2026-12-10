// Admin → Jobs: the job's download buttons sit only on the row of the day the job was finished (while busy: the latest day worked);
// every day of a job (one day or several) has its own ⬇ Time sheet button, up to today.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-downloads.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const sheet = date => ({ kind:'sheet', date, tech:'Tiaan van Tonder', firstOdo:1000, reg:'CA 123', clockIn:'07:30', condition:{}, jobs:[] });
const list = (id, sched, date, job, customer) => ({ kind:'equipment', id, sched, date, job, customer, location:'Site', rows:[{ id:'r1', serial:'S1', desc:'Chain block', swl:'1000', status:'SAFE' }, { id:'r2', serial:'S2', desc:'Lever hoist', swl:'750', status:'SAFE' }] });
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = {
    'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    // 4 days Tue 1 – Fri 4 Dec, finished on Fri 4 Dec
    'jobs/J-A': { card:'C601', customer:'FOUR DAY CO', tech:'tiaan@bc.co.za', date:'2026-12-01', days:4, status:'done', parts:['2026-12-01', '2026-12-02', '2026-12-03'], sheetDate:'2026-12-04', inv:[{ serial:'S1' }] },
    // one day, Thu 3 Dec
    'jobs/J-B': { card:'C602', customer:'ONE DAY CO', tech:'tiaan@bc.co.za', date:'2026-12-03', days:1, status:'done', sheetDate:'2026-12-03', inv:[{ serial:'S1' }] },
    // 3 days Tue 1 – Thu 3 Dec, finished late on Sat 5 Dec (not a planned day)
    'jobs/J-C': { card:'C603', customer:'LATE FINISH CO', tech:'tiaan@bc.co.za', date:'2026-12-01', days:3, status:'done', parts:['2026-12-01', '2026-12-02'], sheetDate:'2026-12-05', inv:[{ serial:'S1' }] },
    // 3 days Thu 3, Fri 4, Mon 7 Dec, busy on Fri 4 Dec
    'jobs/J-D': { card:'C604', customer:'BUSY CO', tech:'tiaan@bc.co.za', date:'2026-12-03', days:3, status:'busy', parts:['2026-12-03'], sheetDate:'2026-12-04', inv:[{ serial:'S1' }] },
    // a Service job (no inventory), one day, done
    'jobs/J-E': { card:'C605', customer:'SERVICE CO', tech:'tiaan@bc.co.za', date:'2026-12-02', days:1, status:'done', sheetDate:'2026-12-02', task:'Service' } };
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) DB[U + '/items/sheet-' + d] = sheet(d);
  DB[U + '/items/eq-A'] = list('A', 'A_J-A', '2026-12-01', 'C601', 'FOUR DAY CO'); DB[U + '/items/eq-B'] = list('B', 'A_J-B', '2026-12-03', 'C602', 'ONE DAY CO');
  DB[U + '/items/eq-C'] = list('C', 'A_J-C', '2026-12-01', 'C603', 'LATE FINISH CO'); DB[U + '/items/eq-D'] = list('D', 'A_J-D', '2026-12-03', 'C604', 'BUSY CO');
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1100, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-05T08:50:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(1500);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4000);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(600);
  const rows = await a.evaluate(() => [...document.querySelectorAll('tr[data-dayrow]')].map(tr => ({ d:tr.dataset.dayrow, who:(tr.querySelector('b') || {}).textContent, btn:[...tr.querySelectorAll('button')].map(x => x.textContent.trim()), ts:[...tr.querySelectorAll('[data-tsday]')].map(x => x.dataset.d) })));
  const row = (who, d) => rows.find(r => r.who === who && r.d === d) || { btn:[], ts:[] };
  const full = r => r.btn.some(t => /All files/.test(t)) && r.btn.some(t => /Inventory PDF/.test(t)) && r.btn.some(t => /Certificates/.test(t));
  const none = r => !r.btn.some(t => /All files|Inventory PDF|Certificates|Job PDF|Excel/.test(t));
  // one time sheet per technician per day: the day's button is on one row of that day only (the technician's first job)
  const tsOn = (r, d) => rows.filter(x => x.ts.includes(d)).length === 1 && r.ts.every(x => x === d);
  const days = [...new Set(rows.flatMap(r => r.ts))];
  check('each day has one time sheet button (one technician)', days.length && days.every(d => rows.filter(x => x.ts.includes(d)).length === 1), JSON.stringify(rows.map(r => r.d + ':' + r.who + ':' + r.ts.join())));
  // 4-day job
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) check('4-day job, ' + d + ': only its own time sheet', none(row('FOUR DAY CO', d)) && tsOn(row('FOUR DAY CO', d), d), JSON.stringify(row('FOUR DAY CO', d)));
  check('4-day job, finish day Fri 4 Dec: all downloads + its time sheet', full(row('FOUR DAY CO', '2026-12-04')) && tsOn(row('FOUR DAY CO', '2026-12-04'), '2026-12-04'), JSON.stringify(row('FOUR DAY CO', '2026-12-04')));
  // one-day job
  check('one-day job: downloads + time sheet on its row', full(row('ONE DAY CO', '2026-12-03')) && tsOn(row('ONE DAY CO', '2026-12-03'), '2026-12-03'), JSON.stringify(row('ONE DAY CO', '2026-12-03')));
  // finished on a day that was not planned
  check('late finish: day 1 and 2 only their own time sheet', none(row('LATE FINISH CO', '2026-12-01')) && tsOn(row('LATE FINISH CO', '2026-12-01'), '2026-12-01') && none(row('LATE FINISH CO', '2026-12-02')) && tsOn(row('LATE FINISH CO', '2026-12-02'), '2026-12-02'), JSON.stringify(rows.filter(r => r.who === 'LATE FINISH CO')));
  check('late finish: last planned day has the downloads and the finish day\'s time sheet (Sat 5 Dec)', full(row('LATE FINISH CO', '2026-12-03')) && tsOn(row('LATE FINISH CO', '2026-12-03'), '2026-12-05'), JSON.stringify(row('LATE FINISH CO', '2026-12-03')));
  // busy job
  check('busy job: day 1 only its time sheet', none(row('BUSY CO', '2026-12-03')) && tsOn(row('BUSY CO', '2026-12-03'), '2026-12-03'), JSON.stringify(row('BUSY CO', '2026-12-03')));
  check('busy job: the day worked now (Fri 4 Dec) has the progress downloads', row('BUSY CO', '2026-12-04').btn.some(t => /Progress list \(PDF\)/.test(t)) && tsOn(row('BUSY CO', '2026-12-04'), '2026-12-04'), JSON.stringify(row('BUSY CO', '2026-12-04')));
  check('busy job: Mon 7 Dec (still to come) – no buttons', !row('BUSY CO', '2026-12-07').ts.length && none(row('BUSY CO', '2026-12-07')), JSON.stringify(row('BUSY CO', '2026-12-07')));
  // a job without an inventory
  check('Service job: the day\'s time sheet, and its Report & time card without a sign-off', tsOn(row('SERVICE CO', '2026-12-02'), '2026-12-02') && row('SERVICE CO', '2026-12-02').btn.some(t => /Report & time card/.test(t)), JSON.stringify(row('SERVICE CO', '2026-12-02')));
  const sg = await a.evaluate(() => [...document.querySelectorAll('tr[data-dayrow]')].filter(tr => (tr.querySelector('b') || {}).textContent === 'FOUR DAY CO').map(tr => tr.dataset.dayrow + ':' + /Not signed by the client/.test(tr.textContent)));
  check('"Not signed by the client" only on the finish day', JSON.stringify(sg) === JSON.stringify(['2026-12-01:false', '2026-12-02:false', '2026-12-03:false', '2026-12-04:true']), JSON.stringify(sg));
  // the button really downloads that day's time sheet
  const [dl] = await Promise.all([a.waitForEvent('download', { timeout:20000 }).catch(() => null), a.click('tr[data-dayrow="2026-12-02"] [data-tsday]')]);
  check('time sheet button of day 2 downloads a PDF', !!dl && /\.pdf$/i.test(dl.suggestedFilename()), dl && dl.suggestedFilename());
  await a.screenshot({ path:'/tmp/admin-downloads.png', fullPage:true });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
