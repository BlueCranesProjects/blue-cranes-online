// Manual (hand-pump) pedestrian stacker report (rule in README "Manual stacker"): own report page (MS numbers), load test certificate;
// electric pedestrian stackers stay on the forklift report.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/mstacker.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1000);
  const id = today + '_7300';
  await p.evaluate(([id, today]) => { const [y, mo, d] = today.split('-').map(Number);
    localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'7300', customer:'Spier Wines', edit:true }));
    localStorage.setItem('dts-v1', JSON.stringify({ sheets:{ [today]:{ date:today, clockIn:'07:30', firstOdo:1000, status:'open', jobs:[{ card:'7300', customer:'Spier Wines', startedAt:new Date(y, mo - 1, d, 8, 0).toISOString() }] } } }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'7300', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Load test', savedAt:1, rows:[
      { id:'a', serial:'MS-01', desc:'MANUAL STACKER', swl:'2000', status:'', t:1 },
      { id:'b', serial:'MS-02', desc:'HAND PUMP PEDESTRIAN STACKER', swl:'1000', status:'', t:1 },
      { id:'c', serial:'ES-01', desc:'ELECTRIC PEDESTRIAN STACKER', swl:'1200', status:'', t:1 },
      { id:'d', serial:'PT-01', desc:'PALLET TRUCK', swl:'2500', status:'', t:1 } ] } })); }, [id, today]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  await p.getByText('Open all', { exact:true }).click(); await p.waitForTimeout(600);
  const bars = await p.$$eval('.flbar span', a => a.map(x => x.textContent.trim()));
  check('two manual stackers get "Manual stacker – open a report"', bars.filter(t => /Manual stacker/.test(t)).length === 2, bars.join(' | '));
  check('the electric pedestrian stacker stays on the forklift report', bars.some(t => /Electric stacker – open a report/.test(t)), bars.join(' | '));
  check('the pallet truck keeps its own report', bars.some(t => /Pallet truck/i.test(t)), bars.join(' | '));
  // open the load test report for the first manual stacker
  await p.click('[data-msopen="0"][data-type="LOAD TEST"]'); await p.waitForTimeout(2500);
  check('opens the manual stacker page as a load test', /mstacker\//.test(p.url()) && /Manual Stacker/i.test(await p.innerText('body')) && /load test/i.test(await p.innerText('body')), p.url());
  const doc = await p.inputValue('#docno').catch(() => '');
  check('report number MS7300.n', /^MS7300\.\d+$/.test(doc), doc);
  check('serial and SWL came from the inventory', (await p.inputValue('#serial').catch(() => '')) === 'MS-01' && /2000/.test(await p.inputValue('#swl').catch(() => '')));
  // the PDF
  const t = await p.evaluate(async () => { const st = JSON.parse(JSON.stringify(state)); ROWS.forEach(r => st.res[r.id] = 'ok'); st.status = 'SAFE'; const a = await window.BCK.buildPdf(st); return { pages:a.doc.getNumberOfPages(), name:a.name, rows:ROWS.length }; });
  check('PDF on one page, named Manual_Stacker_Load_Test_…', t.pages === 1 && /^Manual_Stacker_Load_Test_/.test(t.name), JSON.stringify(t));
  // the certificate: a load test certificate, like other lifting machinery
  await p.goto(B + 'equipment/?embed=1'); await p.waitForFunction(() => window.BCE && window.BCE.certInfos);
  const ci = await p.evaluate(today => window.BCE.certInfos({ id:'x', date:today, job:'7300', customer:'Spier Wines', rows:[
    { id:'a', serial:'MS-01', desc:'MANUAL STACKER', swl:'2000', status:'SAFE', ms:'MS7300.1', report:{ no:'MS7300.1' } }, { id:'c', serial:'ES-01', desc:'ELECTRIC PEDESTRIAN STACKER', swl:'1200', status:'SAFE' } ] }), today);
  check('manual stacker gets a load test certificate; the electric stacker none here (own forklift certificate)', ci.length === 1 && ci[0].kind === 'lt' && ci[0].row === 'a', JSON.stringify(ci));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
