// Admin → Jobs shows the technicians' unplanned jobs (started on the phone with + Unplanned job), read-only and marked Unplanned.
// Planned jobs on the time sheet are not shown twice, internal jobs (workshop, office …) are left out, and nothing is written to the office's jobs.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/unplanned.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza', D = '2026-12-04';
  const DB = { 'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, [U]: { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    [U + '/items/profile']: { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'settings/email': { url:'https://script.example/exec', v:3, fromName:'Blue Cranes', replyTo:'' },
    'jobs/J-P': { card:'P500', customer:'PLANNED CO', tech:'tiaan@bc.co.za', date:D, days:1, status:'done', sheetDate:D, task:'Service' },
    [U + '/items/sheet-' + D]: { kind:'sheet', date:D, tech:'Tiaan van Tonder', firstOdo:1000, clockIn:'07:30', condition:{}, jobs:[
      { card:'P500', customer:'PLANNED CO', sched:'A_J-P', startedAt:D + 'T06:00:00.000Z', doneAt:D + 'T07:00:00.000Z', done:true },
      { card:'U701', customer:'BREAKDOWN FARM', startedAt:D + 'T08:15:00.000Z', doneAt:D + 'T10:00:00.000Z', done:true },
      { card:'', customer:'Workshop', internal:true, startedAt:D + 'T11:00:00.000Z', done:true } ] },
    [U + '/items/eq-u701']: { kind:'equipment', id:D + '_U701', date:D, job:'U701', customer:'BREAKDOWN FARM', location:'Ceres', rows:[],
      signoff:{ name:'Piet', email:'piet@farm.co.za', sig:SIG, at:D + 'T10:00:00.000Z', mail:'waiting', card:{ type:'Breakdown', work:'Replaced brake', tech:'Tiaan van Tonder', timeOn:true, time:[{ date:D, travel:2, site:2, work:0, ws:true }] } } } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1100, height:900 } }); const W = await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-05T08:50:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(1500);
  await a.goto(B + 'admin/'); await a.waitForTimeout(4500);
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(600);
  const rows = await a.evaluate(() => [...document.querySelectorAll('tr[data-dayrow]')].map(tr => ({ who:(tr.querySelector('b') || {}).textContent, text:tr.innerText, btn:[...tr.querySelectorAll('button')].map(x => x.textContent.trim()), sel:!!tr.querySelector('[data-sel]') })));
  const u = rows.filter(r => r.who === 'BREAKDOWN FARM'), pl = rows.filter(r => r.who === 'PLANNED CO');
  check('the unplanned job shows once, marked Unplanned, with its job no and status Done', u.length === 1 && /Unplanned/.test(u[0].text) && /U701/.test(u[0].text) && /Done/.test(u[0].text), JSON.stringify(u));
  check('the planned job is not shown twice; the workshop (internal) job shows once, marked Internal (since 14 Dec)', pl.length === 1 && rows.filter(r => /Workshop/i.test(r.who || '')).length === 1 && /Internal/.test(rows.find(r => /Workshop/i.test(r.who || '')).text), rows.map(r => r.who).join(' | '));
  check('unplanned: no select box and no Edit / Import / Remove buttons (read-only)', u[0] && !u[0].sel && !u[0].btn.some(t => /Edit|Import|Remove/.test(t)), u[0] && u[0].btn.join(' | '));
  check('unplanned: the job PDF / time card download is there', u[0] && u[0].btn.some(t => /Job PDF|Time card|Time sheet|All files/.test(t)), u[0] && u[0].btn.join(' | '));
  // Admin → Email: the unplanned job's waiting email can be sent, without creating an office job
  await a.evaluate(() => { const b = [...document.querySelectorAll('[data-tab]')].find(x => /settings|⚙/i.test(x.textContent)); if (b) b.click(); }); await a.waitForTimeout(800); await a.click('[data-tab="mail"]'); await a.waitForTimeout(1500);
  check('Admin → Email lists the unplanned job\'s waiting email', /BREAKDOWN FARM/.test(await a.innerText('main')) && !!(await a.$('[data-mailnow]')));
  const jobs = await a.evaluate(async () => (await window.Cloud.allJobs()).map(j => j.id));
  check('nothing written to the office jobs (still only J-P)', jobs.length === 1 && jobs[0] === 'J-P', jobs.join(','));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
