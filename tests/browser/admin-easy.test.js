// 15 Dec: Admin → Jobs "Needs attention" (not signed, reports without Load test, not printed, backup due – each with a button to it)
// and one search box for everything (jobs by card with or without C / N / Q, client, order; client inventories; items by item no / report no).
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/admin-easy.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-12';
  const DB = { 'settings/print':{ on:true }, 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    'jobs/J-DH':{ card:'C125308N', order:'4502911868', customer:'Durbanville Hills', site:'Durbanville', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Installation / repairs', doneAt:D + 'T12:00:00.000Z' },
    'jobs/J-OLD':{ card:'C120001N', customer:'Old Mill', tech:'tiaan@bc.co.za', date:'2026-11-30', status:'done', sheetDate:'2026-11-30', task:'Service', printedAt:'2026-12-01T05:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125308N']:{ kind:'equipment', id:D + '_C125308N', sched:'A_J-DH', date:D, job:'C125308N', customer:'Durbanville Hills', location:'Durbanville', tech:'Tiaan van Tonder', task:'Installation / repairs', savedAt:1,
      rows:[{ id:'r1', serial:'DH 1', desc:'OVERHEAD CRANE', make:'DEMAG', swl:'2000', status:'SAFE', t:1 }] },
    'jobs/J-LT':{ card:'C125400N', customer:'Load Co', site:'Paarl', contact:'Sam 082', email:'sam@load.example', tech:'tiaan@bc.co.za', date:D, status:'done', sheetDate:D, task:'Load test', printedAt:D + 'T15:00:00.000Z' },
    [U + '/items/eq-' + D + '_C125400N']:{ kind:'equipment', id:D + '_C125400N', sched:'A_J-LT', date:D, job:'C125400N', customer:'Load Co', location:'Paarl', tech:'Tiaan van Tonder', task:'Load test', savedAt:1,
      rows:[{ id:'l1', serial:'CB 1', desc:'CHAIN BLOCK', make:'KITO', swl:'1000', status:'SAFE', t:1 }, { id:'l2', serial:'CB 2', desc:'CHAIN BLOCK', make:'KITO', swl:'2000', status:'SAFE', t:1 }] },
    [U + '/items/crane-DH1']:{ kind:'crane', job:'C125308N', state:{ type:'LOAD TEST', f:{ jobno:'C125308N', serial:'DH 1', customer:'Durbanville Hills' } } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e))); a.on('dialog', d => d.accept());
  await a.clock.install({ time:new Date('2026-12-15T09:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const att = await a.innerText('#attCard').catch(() => '');
  check('Needs attention: reports but no Load test (Durbanville Hills)', /1 job has reports but no Load test/.test(att) && /Durbanville Hills · C125308N/.test(att), att);
  check('… not signed by the client (3 jobs, the old one too)', /3 not signed by the client/.test(att), att);
  check('… not printed yet (only the one not printed)', /1 finished job not printed yet/.test(att), att);
  check('… a backup is due', /A backup is due/.test(att));
  if (SH) await a.locator('#attCard').screenshot({ path:SH + '/att.png' });
  await a.evaluate(() => document.querySelectorAll('tr.dayh[aria-expanded="true"]').forEach(r => r.click())); await a.waitForTimeout(300);
  await a.locator('#attCard [data-gojob="J-OLD"]').first().click(); await a.waitForTimeout(800);
  check('tap a job: its day opens (older jobs shown) and it is on screen', await a.locator('[data-jobrow="J-OLD"]').isVisible() && await a.evaluate(() => { const r = document.querySelector('[data-jobrow="J-OLD"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  await a.click('#attCard [data-gotab="print"]'); await a.waitForTimeout(600);
  check('"Open the Print run" opens Settings → Print run', /print run/i.test(await a.innerText('main')) && /Finished jobs ready for the office printer/.test(await a.innerText('main')));
  // search
  await a.click('[data-tab="jobs"]'); await a.waitForTimeout(500); await a.fill('#gq', '125308'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(400);
  check('search "125308" (no C / N): finds the job', await a.locator('#gres [data-gojob="J-DH"]').count() === 1);
  await a.fill('#gq', '4502911868'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(300);
  check('search the order nr: finds the job', await a.locator('#gres [data-gojob="J-DH"]').count() === 1);
  await a.fill('#gq', 'dh 1'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(4000); await a.fill('#gq', 'dh 1'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(500);
  check('search an item no "dh 1": finds the item at Durbanville Hills', await a.locator('#gres [data-goitem]').count() >= 1, await a.innerText('#gres').catch(() => ''));
  await a.fill('#gq', 'durbanville'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(400);
  check('search the client: the job and its client inventory', await a.locator('#gres [data-gojob="J-DH"]').count() === 1 && await a.locator('#gres [data-gocli]').count() === 1);
  if (SH) await a.screenshot({ path:SH + '/search.png' });
  await a.fill('#gq', 'dh 1'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(400);
  await a.locator('#gres [data-goitem]').first().click(); await a.waitForTimeout(800);
  check('tap the item: the client\'s page opens, searched for it', await a.inputValue('#regIQ') === 'DH 1' && /Durbanville Hills/i.test(await a.innerText('main')) && await a.inputValue('#gq') === '');
  await a.fill('#gq', 'zzzz'); await a.dispatchEvent('#gq', 'input'); await a.waitForTimeout(300);
  check('nothing found: says so', /Nothing found/.test(await a.innerText('#gres')));
  // 📅 Next
  await a.fill('#gq', ''); await a.dispatchEvent('#gq', 'input'); await a.click('[data-tab="jobs"]'); await a.waitForTimeout(600); await a.selectOption('#per', 'all'); await a.waitForTimeout(600);
  await a.evaluate(() => document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click())); await a.waitForTimeout(300);
  check('📅 Next on finished load test / service jobs, not on a repairs job', await a.locator('[data-nextjob="J-LT"]').count() === 1 && await a.locator('[data-nextjob="J-OLD"]').count() === 1 && await a.locator('[data-nextjob="J-DH"]').count() === 0);
  await a.click('[data-nextjob="J-LT"]'); await a.waitForTimeout(300);
  check('load test: 12 months on, on a working day (Sun 12 Dec 2027 → Mon 13 Dec)', await a.inputValue('#nxDate') === '2027-12-13' && await a.inputValue('#nxTask') === 'Load test', await a.inputValue('#nxDate'));
  if (SH) await a.locator('#nxJob > div').screenshot({ path:SH + '/next.png' });
  await a.click('#nxGo'); await a.waitForTimeout(4000);
  const nj = await a.evaluate(() => ({ date:(document.querySelector('[data-nj="date"]') || {}).value, task:(document.querySelector('[data-nj="task"]') || {}).value, cust:(document.querySelector('[data-nj="customer"]') || {}).value, site:(document.querySelector('[data-nj="site"]') || {}).value, email:(document.querySelector('[data-nj="email"]') || {}).value, card:(document.querySelector('[data-nj="card"]') || {}).value }));
  check('the job form opens filled in: date, Load test, client, site, email – card empty', nj.date === '2027-12-13' && nj.task === 'Load test' && nj.cust === 'Load Co' && nj.site === 'Paarl' && nj.email === 'sam@load.example' && !nj.card, JSON.stringify(nj));
  check('… with the client\'s inventory (2 chain blocks) ready to add', /2 items/.test(await a.innerText('main')), (await a.innerText('main')).slice(0, 200));
  await a.click('[data-tab="jobs"]'); await a.waitForTimeout(600); await a.evaluate(() => document.querySelectorAll('tr.dayh[aria-expanded="false"]').forEach(r => r.click())); await a.waitForTimeout(300);
  await a.click('[data-nextjob="J-OLD"]'); await a.waitForTimeout(300);
  check('service: 6 months on (Sun 30 May 2027 → Mon 31 May)', await a.inputValue('#nxDate') === '2027-05-31' && await a.inputValue('#nxTask') === 'Service', await a.inputValue('#nxDate'));
  await a.click('[data-nxm="3"]'); check('3 months picks 1 Mar 2027 (Sun 28 Feb → Mon 1 Mar)', await a.inputValue('#nxDate') === '2027-03-01', await a.inputValue('#nxDate'));
  await a.click('#nxGo'); await a.waitForTimeout(800);
  check('service: the New job form opens filled in', await a.inputValue('[data-ed="date"]') === '2027-03-01' && await a.inputValue('[data-ed="customer"]') === 'Old Mill');
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
