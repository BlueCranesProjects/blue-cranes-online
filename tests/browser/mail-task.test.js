// Client email after sign-off (rule: README "Job task"): Service, Repairs, Breakdown and Delivery / supply jobs have no client's inventory,
// so the email holds only the signed job card. Inspection and Load test jobs still send the inventory list.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/mail-task.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, 'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:'' },
    'settings/email': { url:'https://script.example/exec', v:3, fromName:'Blue Cranes', replyTo:'' } };
  // [task, inventory in the email, word in the email, job no, order no, time record on the card]
  const ALL = [['Breakdown', false, 'breakdown', '7301', 'PO-55', true], ['Delivery / supply', false, 'delivery', '7302', '', false], ['Inspection', true, 'inspection', '7303', '', true],
    ['Inspection', true, 'inspection', '7304Q', '', false], ['Service', false, 'service', '7305', 'PO-9', false], ['Load test', true, 'load test', '7306', '', true], ['Inspection', false, 'breakdown', '7307', '', true, 'Breakdown']];
  for (const [task, wantInv, wantWord, job, order, wantTime, pick] of ALL){
    const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
    const sent = []; await ctx.route('https://script.example/**', r => { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch(e){} r.fulfill({ contentType:'application/json', body:JSON.stringify({ ok:true, version:3 }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(1000);
    const id = today + '_' + job;
    await p.evaluate(([id, today, task, job, order]) => { const [y, mo, d] = today.split('-').map(Number); const at = m => new Date(y, mo - 1, d, 7, 30 + m).toISOString();
      localStorage.setItem('bco-active-job', JSON.stringify({ date:today, idx:0, card:job, customer:'Spier Wines', order, edit:true }));
      const rows = task !== 'Delivery / supply' && task !== 'Service' ? [{ desc:'SHACKLE', serial:'SH-01', swl:'2T', status:'SAFE' }] : [];
      localStorage.setItem('bco-equipment', JSON.stringify({ [id]:{ id, date:today, job, customer:'Spier Wines', location:'Stellenbosch', tech:'Tiaan van Tonder', task, rows, savedAt:1 } }));
      const ts = JSON.parse(localStorage.getItem('dts-v1') || '{}'); ts.sheets = ts.sheets || {};
      ts.sheets[today] = { date:today, clockIn:'07:30', firstOdo:1000, status:'open', jobs:[{ card:job, customer:'Spier Wines', startedAt:at(20), doneAt:at(80), done:true, hrs:1, odo:1010 }] };
      localStorage.setItem('dts-v1', JSON.stringify(ts)); }, [id, today, task, job, order]);
    await p.goto(B + 'equipment/?signoff=1'); await p.waitForTimeout(2500);
    if (pick){ await p.selectOption('#soType', pick); await p.waitForTimeout(500); }   // the technician picks Breakdown on the sign-off
    const dn = task === 'Delivery / supply', on = !!(await p.$('#soTimeOn:checked'));
    check(`${task} job ${job}${order ? ' order ' + order : ''}: time record ${wantTime ? 'on' : 'off'}${dn ? ' (delivery note: no time switch)' : ''}`, on === wantTime && (!dn || !(await p.$('#soTimeOn'))), 'on=' + on + ' · ' + ((await p.innerText('main')).match(/(No time record[^\n]*|Breakdown: the hours[^\n]*)/) || [''])[0]);
    if (dn) check('delivery: the screen says Delivery note and Items delivered', /Delivery note/i.test(await p.innerText('header')) && /Items delivered \/ supplied/i.test(await p.innerText('main')));
    await p.fill('#soName', 'Jan Botha'); await p.fill('#soEmail', 'jan@client.co.za');
    await p.locator('#soPad').scrollIntoViewIfNeeded(); const pad = await p.locator('#soPad').boundingBox();
    await p.mouse.move(pad.x + 20, pad.y + 30); await p.mouse.down(); await p.mouse.move(pad.x + 120, pad.y + 60, { steps:8 }); await p.mouse.move(pad.x + 200, pad.y + 25, { steps:8 }); await p.mouse.up();
    if (job === '7301'){   // the sign-off survives the app being closed while minimised (page reloaded)
      await p.reload(); await p.waitForTimeout(2500);
      check('after the app was closed: client name, email and signature still there', await p.inputValue('#soName') === 'Jan Botha' && await p.inputValue('#soEmail') === 'jan@client.co.za' && !(await p.$('#soPh')), await p.inputValue('#soName')); }
    await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:30000 });
    const ck = await p.innerText('.modal');
    check(`${task}: check screen before sending shows the address, subject and attachments`, /jan@client\.co\.za/.test(ck) && /Subject:/.test(ck) && /Attachments \(\d\)/.test(ck) && !sent.length, ck.split('\n').slice(0, 3).join(' / '));
    if (job === '7301'){ await p.click('#ckBack'); await p.waitForTimeout(800);
      check('Back: nothing sent, nothing signed, still on the sign-off with everything filled in', !sent.length && await p.inputValue('#soName') === 'Jan Botha' && !(await p.$('#ckSend')));
      await p.click('#soSign'); await p.waitForSelector('#ckSend', { timeout:30000 }); }
    await Promise.all([p.waitForNavigation({ timeout:15000 }).catch(() => {}), p.click('#ckSend')]);
    for (let k = 0; k < 30 && !sent.length; k++) await p.waitForTimeout(500);
    const m = sent[0] || {}, names = (m.files || []).map(f => f.name);
    check(`${task}: one email sent to the client`, sent.length === 1 && m.to === 'jan@client.co.za', sent.length + ' ' + m.to);
    check(`${task}: inventory list ${wantInv ? 'attached' : 'left out'}; signed job card attached`, names.some(n => /inventory|census/i.test(n)) === wantInv && names.some(n => (dn ? /^Delivery_note_/ : /^Report_and_time_card_/).test(n)), names.join(' | '));
    if (dn){ const f = (m.files || []).find(x => /^Delivery_note_/.test(x.name)); const fs = require('fs'), cp = require('child_process'), out = require('os').tmpdir() + '/dn-' + job + '.pdf';
      if (f){ fs.writeFileSync(out, Buffer.from(f.data, 'base64')); const t = cp.execSync('pdftotext -layout ' + out + ' -').toString(); if (process.env.SHOT_DIR) fs.copyFileSync(out, process.env.SHOT_DIR + '/delivery-note.pdf');
        check('delivery note PDF: titled DELIVERY NOTE, received in good order, no time record', /DELIVERY NOTE/.test(t) && /RECEIVED IN GOOD ORDER/.test(t) && !/TIME RECORD|QUOTED JOB|TECHNICIANS REPORT/.test(t)); } else check('delivery note PDF attached', false); }
    check(`${task}: the email names the work (${wantWord})`, new RegExp((dn ? 'signed delivery note' : (pick || task) === 'Breakdown' ? 'signed job card' : 'reports') + ' for the ' + wantWord + ' Blue Cranes did').test(m.text || ''), (m.subject || '') + ' / ' + String(m.text || '').split('\n')[2]);
    if (errs.length) check('no page errors', false, errs.join(' | '));
    await ctx.close(); }
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
