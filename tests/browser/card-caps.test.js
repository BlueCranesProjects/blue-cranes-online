// 15 Dec: every job number box has the C + number + N / Q box (report pages, Admin's Schedule with inventory and New paper job, the phone's own
// schedule entry); inventory items are in capitals – new typing, new locations, and old entries on the screen and in the PDF.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/card-caps.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const signIn = async email => { await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async e => { await window.Cloud.ready; await window.Cloud.signIn(e, 'x'); }, email); await p.waitForTimeout(800); };
  await signIn('tiaan@bc.co.za');
  // 1. a report page (crane): Job no – filled from the job the technician started
  const today0 = new Date().toISOString().slice(0, 10);
  await p.evaluate(t => { localStorage.setItem('bco-active-job', JSON.stringify({ date:t, idx:0, card:'C125300Q', customer:'CRANE CO' }));
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = ts.sheets || {}; ts.sheets[t] = Object.assign({ date:t, jobs:[] }, ts.sheets[t] || {}); ts.sheets[t].jobs = [{ card:'C125300Q', customer:'CRANE CO', startedAt:new Date().toISOString() }]; localStorage.setItem('dts-v1', JSON.stringify(ts)); }, today0);
  await p.goto(B + 'crane/'); await p.waitForTimeout(2000);
  check('crane report: Job no is the C + N / Q box', await p.locator('#jobnoNo').count() === 1 && await p.locator('#jobno').isHidden());
  check('it shows the job\'s card: 125300 with Q picked', await p.inputValue('#jobnoNo') === '125300' && await p.locator('.bcjc [data-q="Q"][aria-pressed="true"]').count() === 1, await p.inputValue('#jobnoNo'));
  await p.fill('#jobnoNo', 'c125301'); await p.dispatchEvent('#jobnoNo', 'input'); await p.waitForTimeout(200);
  check('typing c125301 → C125301Q (a typed C is not doubled), and the doc no follows', await p.inputValue('#jobno') === 'C125301Q' && /125301Q/.test(await p.inputValue('#docno')), await p.inputValue('#jobno') + ' · ' + await p.inputValue('#docno'));
  await p.click('.bcjc [data-q="N"]'); await p.waitForTimeout(200);
  check('tap N → C125301N', await p.inputValue('#jobno') === 'C125301N', await p.inputValue('#jobno'));
  if (SH) await p.locator('.bcjc').first().screenshot({ path:SH + '/crane.png' });
  for (const f of ['forklift', 'mancage', 'mstacker', 'pallettruck', 'tipper']){ await p.goto(B + f + '/'); await p.waitForTimeout(1500); check(f + ': Job no is the C + N / Q box', await p.locator('#jobnoNo').count() === 1); }
  // 3. inventory capitals
  const today = new Date().toISOString().slice(0, 10), id = today + '_C700N';
  await p.evaluate(([id, today]) => { localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:'C700N', customer:'CAPS CO', edit:true }));
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets[today].jobs = [{ card:'C700N', customer:'CAPS CO', startedAt:new Date().toISOString() }]; localStorage.setItem('dts-v1', JSON.stringify(ts));
    localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job:'C700N', customer:'CAPS CO', location:'Site', tech:'Tiaan van Tonder', task:'Inspection', savedAt:1,
      rows:[{ id:'a', serial:'sh 9', desc:'bow shackle', make:'crosby', swl:'2000', loc:'workshop', status:'SAFE', t:1 }, { id:'b', serial:'', desc:'EYE BOLT', swl:'500' }] } })); }, [id, today]);
  await p.goto(B + 'equipment/'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Open all/.test(x.textContent)); if (b) b.click(); }); await p.evaluate(() => document.querySelectorAll('[data-fold][aria-expanded="false"]').forEach(g => g.click())); await p.waitForTimeout(400);
  const tt = await p.evaluate(() => getComputedStyle(document.querySelector('.item input[data-f="serial"]')).textTransform);
  check('old item text shows in capitals on screen', tt === 'uppercase', tt);
  if (SH) { await p.locator('.item').first().scrollIntoViewIfNeeded(); await p.screenshot({ path:SH + '/inv.png' }); }
  await p.evaluate(() => { const x = document.querySelector('[data-setloc="1"]'); if (x) x.click(); }); await p.waitForTimeout(300);
  await p.fill('#newLoc', 'cellar 2'); await p.click('#mAdd'); await p.waitForTimeout(400);
  const loc = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[1].loc, id);
  check('a new location is saved in capitals', loc === 'CELLAR 2', loc);
  await p.evaluate(() => { const x = document.getElementById('dlTog'); if (x) x.click(); }); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout:60000 }), p.click('#pdfOnly')]);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'caps-')), 'i.pdf'); await dl.saveAs(out);
  const txt = execFileSync('pdftotext', ['-layout', out, '-']).toString();
  check('inventory PDF: the old item in capitals (SH 9, BOW SHACKLE, CROSBY, WORKSHOP)', /SH 9/.test(txt) && /BOW SHACKLE/.test(txt) && /CROSBY/.test(txt) && /WORKSHOP/.test(txt) && !/bow shackle|crosby|workshop/.test(txt), txt.replace(/\s+/g, ' ').slice(0, 300));
  const saved = await p.evaluate(id => JSON.parse(localStorage.getItem('bco-equipment'))[id].rows[0], id);
  check('nothing saved was changed (still "sh 9")', saved.serial === 'sh 9' && saved.loc === 'workshop');
  // 4. Admin: Schedule a job with this inventory, New paper job
  await signIn('a@bc.co.za'); await p.setViewportSize({ width:1200, height:900 });
  await p.goto(B + 'admin/'); await p.waitForTimeout(3500);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button, a')].find(x => /^\s*Paper jobs/i.test(x.textContent)); if (t) t.click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(x => /New paper job/i.test(x.textContent)); if (t) t.click(); }); await p.waitForTimeout(800);
  check('Admin: New paper job has the C + N / Q box', await p.locator('#pjJobNo').count() === 1);
  if (SH) await p.screenshot({ path:SH + '/paper.png' });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
