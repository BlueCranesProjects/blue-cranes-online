// Technician's report & time card: the Work done text gives item types and quantities of the unsafe and not-found
// equipment (no report numbers), and inspections / load tests have no Materials used (on the phone and the PDF).
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/card-work.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path'), os = require('os');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'card-')), SHOTS = process.env.SHOT_DIR || OUT;
const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
const rows = [
  ...[1, 2, 3, 4, 5].map(i => ({ id:'s' + i, serial:'SH-0' + i, desc:'Bow shackle', swl:'3250', status:'SAFE', t:1 })),
  { id:'u1', serial:'SH-06', desc:'Bow shackle', swl:'3250', status:'UNSAFE', reason:'Bent pin', t:1 },
  { id:'u2', serial:'SH-07', desc:'Bow shackle', swl:'4750', status:'UNSAFE', reason:'Worn', t:1 },
  { id:'u3', serial:'CB-01', desc:'Chain block', swl:'1000', status:'UNSAFE', reason:'Hook stretched', t:1, report:{ no:'CR7100.1' } },
  { id:'n1', serial:'WS-01', desc:'Web sling', swl:'2000', len:'2', status:'', t:1 },
  { id:'n2', serial:'WS-02', desc:'Web sling', swl:'2000', len:'3', status:'', t:1 },
  { id:'n3', serial:'EB-01', desc:'Eye bolt', swl:'500', status:'', t:1 } ];
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1200);
  const id = today + '_7100';
  await p.evaluate(([id, today, rows]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, card:'7100', customer:'Spier Wines', edit:true }));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'7100', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task:'Inspection', rows, savedAt:1 } })); }, [id, today, rows]);
  await p.goto(B + 'equipment/?signoff=1'); await p.waitForTimeout(2500);
  const work = await p.inputValue('#soWork').catch(() => '');
  console.log(work);
  check('work done starts with the task heading, then the equipment done', /^3 monthly inspection of all lifting equipment\n(Lifting machinery: [36] monthly inspection – .*\n)?Equipment: \d+ items?: /.test(work));
  check('work done: inspected 8, 5 safe, 3 unsafe, 3 not found', /^Inspected 8 items of lifting equipment: 5 safe, 3 unsafe, 3 not found\./m.test(work));
  check('work done: unsafe by item type and quantity', /Unsafe – Shackles: 2, Chain blocks: 1\./.test(work));
  check('work done: not found by item type and quantity', /Not found – Web slings: 2, Eye bolts: 1\./.test(work));
  check('work done: no report numbers', !/CR7100|Reports?:|see the inventory/i.test(work));
  const mats = async () => /Materials used/i.test(await p.innerText('main'));
  check('Inspection: no Materials used on the card', !(await mats()));
  await p.screenshot({ path:SHOTS + '/card-inspection.png', fullPage:true });
  await p.selectOption('#soType', 'Load test'); await p.waitForTimeout(300);
  check('Load test: no Materials used either; text says Load tested', !(await mats()) && /^Annual load testing\nEquipment: .*\nLoad tested 8 items/.test(await p.inputValue('#soWork')));
  await p.selectOption('#soType', 'Installation / repairs'); await p.waitForTimeout(300);
  check('Installation / repairs: Materials used is there', await mats() && /^Installed \/ repaired 8 items/.test(await p.inputValue('#soWork')));
  await p.fill('[data-mat="0"]', '1 × hook latch kit');
  check('page fits the phone; no page errors', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length, errs.join(' | '));
  // the PDF (as Admin makes it)
  await p.goto(B + 'equipment/?embed=1'); await p.waitForFunction(() => window.BCE && window.BCE.timeCard);
  for (const [type, mat, want] of [['Inspection', [], false], ['Load test', [], false], ['Installation / repairs', ['1 x hook latch kit'], true]]) {
    for (const timeOn of [true, false]) {
      const b64 = await p.evaluate(async ([id, today, rows, type, mat, timeOn]) => { const l = { id, date:today, job:'7100', customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', rows,
          signoff:{ at:new Date().toISOString(), name:'Jan', sig:'', card:{ type, work:window.BCE.cardWork({ rows }, type), materials:mat, timeOn, time:timeOn ? [{ date:today, travel:1, site:3, work:3 }] : [] } } };
        const f = await window.BCE.timeCard(l); const buf = new Uint8Array(await f.blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, [id, today, rows, type, mat, timeOn]);
      const fp = path.join(OUT, `card-${type.replace(/\W/g, '')}-${timeOn}.pdf`); fs.writeFileSync(fp, Buffer.from(b64, 'base64'));
      const t = execFileSync('pdftotext', ['-layout', fp, '-']).toString();
      check(`PDF ${type}${timeOn ? ' with time record' : ' (quoted job)'}: Materials used ${want ? 'shown' : 'left off'}`, /MATERIALS USED/.test(t) === want && /QUOTED JOB/.test(t) === !timeOn && /Shackles: 2/i.test(t), '');
      if (type !== 'Installation / repairs' && timeOn) execFileSync('pdftoppm', ['-png', '-r', '70', '-f', '1', '-l', '1', fp, path.join(SHOTS, 'card-pdf-' + type.replace(/\W/g, ''))]);
      if (type === 'Installation / repairs' && timeOn) execFileSync('pdftoppm', ['-png', '-r', '70', '-f', '1', '-l', '1', fp, path.join(SHOTS, 'card-pdf-Repairs')]);
    } }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
