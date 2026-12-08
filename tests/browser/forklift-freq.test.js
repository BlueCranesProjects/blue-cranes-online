// Forklift / stacker load test certificate made on the technician's phone: a 3 monthly job (its client's inventory, or the
// time sheet's job, has freq 3) gives INSPECTION, THOROUGH INSPECTION, INSPECTION; a 6 monthly job one THOROUGH INSPECTION line.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/forklift-freq.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'flf-'));
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' } };
  const ctx = await b.newContext({ serviceWorkers:'block' }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.setItem('bco-equipment', JSON.stringify({ '2026-12-08_7200':{ id:'2026-12-08_7200', date:'2026-12-08', job:'7200', customer:'SOUTH BAKELS', freq:3, rows:[{ id:'s1', serial:'09120-6', desc:'Stacker', fl:'FL7200.1' }] } }));
    localStorage.setItem('dts-v1', JSON.stringify({ sheets:{}, schedule:{ 'A_J-7300':{ id:'A_J-7300', date:'2026-12-08', card:'7300', customer:'KWV', task:'Load test', freq:3 } } })); });
  await p.goto(B + 'forklift/?embed=1'); await p.waitForFunction(() => window.BCF && window.jspdf, null, { timeout:20000 });
  const make = async (job, rid) => { const b64 = await p.evaluate(async ([job, rid]) => { const st = { type:'LOAD TEST', machine:'STACKER', status:'SAFE', wr:{ insp:false, load:false }, val:[], res:[], note:[], photo:{}, _rid:rid,
      f:{ jobno:job, docno:rid, customer:'SOUTH BAKELS', site:'MONTAGUE GARDENS', location:'WORKSHOP', serial:'09120-6', swl:'2000', date:'2026-12-08', nextLoad:'2027-12-08', nextInsp:'2027-06-08', engName:'Tiaan van Tonder', engLmi:'LMI-1' }, sig:{ sigEng:null, sigUt:null } };
      const c = await window.BCF.buildCert(st); const buf = new Uint8Array(c.doc.output('arraybuffer')); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(s); }, [job, rid]);
    const fp = path.join(OUT, job + '.pdf'); fs.writeFileSync(fp, Buffer.from(b64, 'base64')); return execFileSync('pdftotext', ['-layout', fp, '-']).toString(); };
  const lines = t => (t.match(/^\s*(THOROUGH INSPECTION|INSPECTION)\s+DATE/gm) || []).map(x => x.trim().replace(/\s+DATE$/, ''));
  let t = await make('C7200', 'FL7200.1'); check('3 monthly job (client\'s inventory freq 3): INSPECTION, THOROUGH INSPECTION, INSPECTION', lines(t).join(',') === 'INSPECTION,THOROUGH INSPECTION,INSPECTION', lines(t).join(','));
  t = await make('7300', 'FL7300.1'); check('3 monthly job (the time sheet\'s job freq 3, no inventory yet): 3 lines', lines(t).length === 3, lines(t).join(','));
  t = await make('7400', 'FL7400.1'); check('6 monthly job: one THOROUGH INSPECTION line', lines(t).join(',') === 'THOROUGH INSPECTION', lines(t).join(','));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
