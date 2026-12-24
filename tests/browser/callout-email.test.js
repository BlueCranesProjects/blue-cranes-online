// 17 Dec: callouts in Admin's Email tab – the signed job card is emailed like a breakdown; the office's record keeps it "Emailed".
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-16';
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'settings/email':{ url:'https://script.example/exec', v:3, fromName:'Blue Cranes', replyTo:'' },
    [U + '/items/callout-co1']:{ kind:'callout', id:'co1', date:D, tech:'Tiaan van Tonder', reg:'CA 1', homeOut:'09:30', siteIn:'10:00', siteOut:'14:27', homeIn:'15:00', startKm:100, endKm:160,
      card:'DISTELL 01', customer:'Distell Stellenbosch', site:'Adam Tas', fault:'Hoist trips', work:'Replaced contactor', status:'done', sig:SIG, signName:'Johan Smit', savedAt:1 },
    [U + '/items/eq-co1']:{ kind:'equipment', id:D + '_DISTELL_01', date:D, job:'DISTELL 01', customer:'Distell Stellenbosch', location:'Adam Tas', callout:'co1', task:'Breakdown', rows:[],
      signoff:{ name:'Johan Smit', email:'johan@distell.co.za', sig:SIG, at:D + 'T12:27:00.000Z', mail:'waiting', card:{ type:'Breakdown', work:'Standby callout.\nProblem: Hoist trips', tech:'Tiaan van Tonder', timeOn:false, callout:{ date:D, hours:6 } } } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  let sent = null; await ctx.route('https://script.example/exec', async r => { try { sent = JSON.parse(r.request().postData() || '{}'); } catch(e){} await r.fulfill({ status:200, contentType:'application/json', body:'{"ok":true}' }); });
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-17T08:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(1200);
  await a.goto(B + 'admin/'); await a.waitForTimeout(5000);
  const att = await a.innerText('#attCard').catch(() => '');
  check('Needs attention: the callout\'s email is waiting', /1 email not sent yet/.test(att), att.replace(/\s+/g, ' ').slice(0, 200));
  await a.evaluate(() => { const b = [...document.querySelectorAll('[data-tab]')].find(x => /settings|⚙/i.test(x.textContent)); if (b) b.click(); }); await a.waitForTimeout(800); await a.click('[data-tab="mail"]'); await a.waitForTimeout(2000);
  const main = await a.innerText('main');
  check('Email tab lists the callout: client, job no, email not sent yet to johan@…', /Distell Stellenbosch/.test(main) && /DISTELL 01/.test(main) && /Email not sent yet.*johan@distell\.co\.za/.test(main), (main.match(/Distell.*\n?.*/) || [''])[0]);
  if (SH) await a.screenshot({ path:SH + '/co-email.png' });
  await a.click('[data-mailnow="co|u-tiaanbccoza|co1"]'); await a.waitForSelector('#ckSend', { timeout:30000 }).catch(() => {});
  const box = await a.innerText('.xbox').catch(() => '');
  check('check before sending: subject "Callout job card", the job card attached', /Callout job card – Job DISTELL 01 – Distell Stellenbosch/.test(box) && /📄 .*\.pdf/i.test(box), box.replace(/\s+/g, ' ').slice(0, 260));
  check('the email text says standby callout', /signed job card for the standby callout/.test(box));
  await a.click('#ckSend'); await a.waitForTimeout(2500);
  check('sent to the client with one PDF', sent && sent.to === 'johan@distell.co.za' && (sent.files || []).length === 1, sent && sent.to + ' ' + (sent.files || []).map(f => f.name).join(','));
  const after = await a.innerText('main');
  check('the Email tab now shows ✓ Emailed', /✓ Emailed\s+to johan@distell\.co\.za/.test(after), (after.match(/Distell.*\n?.*\n?.*/) || [''])[0]);
  const rec = await a.evaluate(() => window.Cloud.getSetting('coMail'));
  check('the office record keeps it (settings/coMail)', rec && rec['u-tiaanbccoza|co1'] && rec['u-tiaanbccoza|co1'].to === 'johan@distell.co.za');
  const jobs = await a.evaluate(async () => (await window.Cloud.allJobs()).length);
  check('nothing written to the office jobs', jobs === 0, String(jobs));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
