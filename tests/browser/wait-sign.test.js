// History → ✍ To sign: every finished job the client hasn't signed (any task), tap → the sign-off opens filled in → sign → check → send.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/wait-sign.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:860 } });
  await fake(ctx, { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' }, 'settings/email': { url:'https://script.example/exec', v:3, fromName:'Blue Cranes', replyTo:'' } });
  const sent = []; await ctx.route('https://script.example/**', r => { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch(e){} r.fulfill({ contentType:'application/json', body:'{"ok":true,"version":3}' }); });
  await ctx.route(/fonts\.g/, r => r.abort()); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time:new Date('2026-12-09T09:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const L = (d, job, cust, task, rows, signoff) => ({ id:d + '_' + job, date:d, job, customer:cust, location:'Paarl', tech:'Tiaan van Tonder', task, rows, savedAt:1, signoff });
    const eq = {}; [L('2026-12-08', '7700', 'NOT HERE CO', 'Breakdown', []), L('2026-11-27', '7701', 'INSPECT CO', 'Inspection', [{ id:'r1', serial:'S1', desc:'Shackle', swl:'2T', status:'SAFE' }]),
      L('2026-12-07', '7702', 'SIGNED CO', 'Service', [], { name:'X', sig:'data:image/png;base64,xx', at:'2026-12-07T10:00:00Z', mail:'sent' })].forEach(l => eq[l.id] = l);
    localStorage.setItem('bco-equipment', JSON.stringify(eq));
    const J = (card, customer, d, extra) => Object.assign({ card, customer, startedAt:d + 'T06:00:00.000Z', doneAt:d + 'T09:00:00.000Z', done:true, hrs:3, odo:1050 }, extra || {});
    const S = (d, jobs) => ({ date:d, clockIn:'07:30', clockOut:'16:00', firstOdo:1000, lastOdo:1100, status:'submitted', jobs });
    const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = {
      '2026-12-08':S('2026-12-08', [J('7700', 'NOT HERE CO', '2026-12-08'), J('', 'Workshop', '2026-12-08', { internal:true })]),
      '2026-12-07':S('2026-12-07', [J('7702', 'SIGNED CO', '2026-12-07'), J('7703', 'NO LIST CO', '2026-12-07'), J('7704', 'MULTI DAY CO', '2026-12-07', { cont:true }), J('', 'Safety meeting', '2026-12-07'), J('', 'Office / admin', '2026-12-07'), J('', 'WORKSHOP', '2026-12-07')]),
      '2026-11-27':S('2026-11-27', [J('7701', 'INSPECT CO', '2026-11-27')]) };
    localStorage.setItem('dts-v1', JSON.stringify(ts)); });
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(2000);
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(x => /^\s*History\s*$/.test(x.textContent)).click()); await p.waitForTimeout(800);
  const tab = await p.innerText('[data-htab="sign"]'); check('History has a "✍ To sign (3)" button', /To sign \(3\)/.test(tab), tab);
  await p.click('[data-htab="sign"]'); await p.waitForTimeout(600); const t = await p.innerText('main');
  check('lists the unsigned breakdown, the job without an inventory list and last month\'s inspection', /7700 · NOT HERE CO/.test(t) && /7703 · NO LIST CO/.test(t) && /7701 · INSPECT CO/.test(t));
  check('leaves out the signed job, internal jobs (also typed in as normal jobs: safety meeting, office / admin, workshop) and an earlier day of a multi-day job', !/SIGNED CO|Workshop|MULTI DAY|Safety meeting|Office \/ admin/i.test(t), t.slice(t.indexOf('SIGNATURE')).replace(/\n/g, ' | ').slice(0, 300));
  await p.click('[data-wsign="2026-12-08|0"]'); await p.waitForTimeout(2500);
  { const bt = await p.innerText('body') + ' ' + (await p.$$eval('input,textarea', a => a.map(x => x.value).join(' '))); check('tap → the sign-off opens with the job filled in', /signoff=1/.test(p.url()) && /NOT HERE CO/i.test(bt) && /7700/.test(bt), bt.slice(0, 300).replace(/\n/g, ' | ')); }
  await p.fill('#soName', 'Jan Botha'); await p.fill('#soEmail', 'jan@client.co.za');
  await p.locator('#soPad').scrollIntoViewIfNeeded(); const pad = await p.locator('#soPad').boundingBox(); await p.mouse.move(pad.x + 20, pad.y + 30); await p.mouse.down(); await p.mouse.move(pad.x + 150, pad.y + 60, { steps:8 }); await p.mouse.up();
  await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:30000 }); await p.click('#ckSend');
  for (let i = 0; i < 30 && !sent.length; i++) await p.waitForTimeout(500);
  check('signed and emailed (breakdown: time card only)', sent.length === 1 && (sent[0].files || []).length === 1 && /^Report_and_time_card_7700/.test(sent[0].files[0].name), sent.length && sent[0].files.map(f => f.name).join(','));
  await p.waitForTimeout(2500); const back = await p.innerText('main').catch(() => '');
  check('back on History → To sign, the signed job is gone (2 left)', /To sign \(2\)/.test(back) && !/NOT HERE CO/.test(back), p.url() + ' / ' + back.slice(0, 200).replace(/\n/g, ' | '));
  // the job without an inventory list can be signed too
  await p.click('[data-wsign="2026-12-07|1"]'); await p.waitForTimeout(2500);
  { const bt = await p.innerText('body') + ' ' + (await p.$$eval('input,textarea', a => a.map(x => x.value).join(' '))); check('job without an inventory list: the sign-off opens', /signoff=1/.test(p.url()) && !!(await p.$('#soName')) && /NO LIST CO/i.test(bt), p.url() + ' ' + bt.slice(0, 200).replace(/\n/g, ' | ')); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
