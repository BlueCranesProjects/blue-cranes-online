// Installation / repairs task and "What to do": the office schedules a job with instructions, the technician sees them on the phone.
// Old jobs saved as "Repairs" show as Installation / repairs.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/todo.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js');
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const D = '2026-12-10';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const DB = { 'admins/a@bc.co.za': { owner:true },
    'settings/technicians': { list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'' }], emails:['tiaan@bc.co.za'] },
    'users/u-abccoza': { email:'a@bc.co.za', name:'Office Admin' }, 'users/u-tiaanbccoza': { email:'tiaan@bc.co.za', name:'Tiaan van Tonder' },
    'users/u-tiaanbccoza/items/profile': { kind:'profile', name:'Tiaan van Tonder', signature:SIG }, 'users/u-abccoza/items/profile': { kind:'profile', name:'Office Admin', signature:SIG },
    'users/u-tiaanbccoza/items/settings': { kind:'settings', tech:'Tiaan van Tonder', reg:'CA 123' },
    'jobs/J-OLD': { card:'R100', customer:'OLD REPAIRS CO', tech:'tiaan@bc.co.za', date:D, days:1, status:'planned', task:'Repairs' } };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 } }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', e => errs.push(String(e)));
  await a.clock.install({ time:new Date('2026-12-10T07:00:00+02:00') });
  await a.goto(B); await a.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await a.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await a.waitForTimeout(800);
  await a.goto(B + 'admin/'); await a.waitForTimeout(2500);
  await a.click('#newJob'); await a.waitForTimeout(600);
  const opts = await a.$$eval('#edTask option', o => o.map(x => x.textContent.trim()));
  check('Task list: Installation / repairs instead of Repairs', opts.includes('Installation / repairs') && !opts.includes('Repairs'), opts.join(' | '));
  await a.fill('#edDate', D); await a.selectOption('#edTask', 'Installation / repairs'); await a.waitForTimeout(300);
  await a.selectOption('#edTech', { index:1 }).catch(() => {}); await a.fill('#edCust', 'NEW RUNWAY CO'); await a.fill('#edCard', 'I200');
  await a.fill('#edTodo', 'Install 2T chain block on the new runway beam\nTest and tag'); await a.click('#edSave'); await a.waitForTimeout(1500);
  const jobs = await a.evaluate(async () => (await window.Cloud.allJobs()).map(j => ({ c:j.card, t:j.task, todo:j.todo })));
  const nj = jobs.find(j => j.c === 'CI200N') || {};
  check('the job is saved with its task and What to do', nj.t === 'Installation / repairs' && /chain block/.test(nj.todo || '') && /Test and tag/.test(nj.todo || ''), JSON.stringify(jobs));
  await a.evaluate(() => { document.querySelectorAll('[data-day]').forEach(r => { if (r.getAttribute('aria-expanded') === 'false') r.click(); }); }); await a.waitForTimeout(400);
  check('the old Repairs job shows as Installation / repairs', /OLD REPAIRS CO\s*Installation \/ repairs/.test(await a.innerText('main')));
  await a.click('[data-edit="J-OLD"]'); await a.waitForTimeout(500);
  check('editing the old Repairs job: Task shows Installation / repairs', await a.inputValue('#edTask') === 'Installation / repairs', await a.inputValue('#edTask'));
  // the technician's phone
  const ctx2 = await b.newContext({ serviceWorkers:'block', viewport:{ width:390, height:844 } }); await fake(ctx2, DB); await ctx2.route(/fonts\.g/, r => r.abort());
  const p = await ctx2.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time:new Date('2026-12-10T07:00:00+02:00') });
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.signIn && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('tiaan@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.evaluate(async j => { await window.Cloud.putJobs([j]); }, { id:'J-NEW', card:'I201', customer:'TODO CO', tech:'tiaan@bc.co.za', date:D, days:1, status:'planned', task:'Installation / repairs', todo:'Install 2T chain block on the new runway beam\nTest and tag' }).catch(() => {});
  await p.goto(B + 'timesheet/'); await p.waitForTimeout(3000);
  const t = await p.innerText('body');
  check("phone: Today's jobs shows the first line of What to do", /What to do:\s*Install 2T chain block on the new runway beam …/i.test(t), t.slice(0, 500).replace(/\n/g, ' | '));
  await p.click('[data-todayjob="A_J-NEW"]'); await p.waitForTimeout(1200); const t2 = await p.innerText('body');
  check('phone: an Installation / repairs job has no Client\'s inventory button', !/Client's inventory/.test(t2));
  check('phone: the job shows the whole What to do', /WHAT TO DO\s*Install 2T chain block on the new runway beam\s*Test and tag/i.test(t2), t2.slice(0, 600).replace(/\n/g, ' | '));
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/todo-phone.png', fullPage:true });
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
