// 20 Dec: Client inventories – 🕘 History per item and per client, read from every saved job.
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
const fake = require(__dirname + '/fake-firebase/harness.js'); const SH = process.env.SHOT_DIR;
const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const U = 'users/u-tiaanbccoza';
  const job = (d, card, rows, task) => ({ kind:'equipment', id:d + '_' + card, date:d, job:card, customer:'History Foods', location:'Paarl', tech:'Tiaan van Tonder', task, savedAt:Date.parse(d), rows, signoff:{ name:'Piet', sig:SIG, at:d + 'T12:00:00.000Z' } });
  const DB = { 'admins/a@bc.co.za':{ owner:true }, 'users/u-abccoza':{ email:'a@bc.co.za', name:'Office Admin' }, 'users/u-abccoza/items/profile':{ kind:'profile', name:'Office Admin', signature:SIG },
    [U]:{ email:'tiaan@bc.co.za', name:'Tiaan van Tonder' }, [U + '/items/profile']:{ kind:'profile', name:'Tiaan van Tonder', signature:SIG },
    'settings/technicians':{ list:[{ id:'t1', name:'Tiaan van Tonder', email:'tiaan@bc.co.za', lmi:'LMI 1' }], emails:['tiaan@bc.co.za'] },
    [U + '/items/eq-1']:job('2026-09-10', 'C120001N', [{ id:'a', serial:'CB1', desc:'CHAIN BLOCK', make:'YALE', swl:'1000', status:'UNSAFE', reason:'Hook worn' }, { id:'b', serial:'SH1', desc:'SHACKLE BOW', swl:'2000', status:'SAFE' }], 'Load test'),
    [U + '/items/eq-2']:job('2026-12-10', 'C125001N', [{ id:'a', serial:'CB1', desc:'CHAIN BLOCK', make:'YALE', swl:'1000', status:'SAFE' }, { id:'b', serial:'SH1', desc:'SHACKLE BOW', swl:'2000', status:'' }, { id:'c', serial:'WS1', desc:'WEB SLING', swl:'1000', status:'SAFE', len:'2' }], 'Inspection') };
  const ctx = await b.newContext({ serviceWorkers:'block', viewport:{ width:1200, height:900 }, acceptDownloads:true }); await fake(ctx, DB); await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B); await p.waitForFunction(() => window.Cloud && window.Cloud.ready); await p.evaluate(async () => { await window.Cloud.ready; await window.Cloud.signIn('a@bc.co.za', 'x'); }); await p.waitForTimeout(800);
  await p.goto(B + 'admin/'); await p.waitForTimeout(2500); await p.click('[data-tab="clients"]'); await p.waitForTimeout(5000);
  await p.click('[data-regc="HISTORY FOODS"]'); await p.waitForTimeout(800);
  // item history
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-reghist="S:CB1"]')].find(x => x.offsetParent); b.click(); }); await p.waitForTimeout(1500);
  { const t = await p.innerText('.hbox'); const i1 = t.indexOf('10 Dec 2026'), i2 = t.search(/10 Sept? 2026/);
    check('item history: both jobs, newest first – Safe (Inspection, C125001N), then Unsafe Hook worn (Load test, C120001N)', i1 > 0 && i2 > i1 && /C125001N/.test(t) && /Hook worn/.test(t) && /Load test/.test(t) && /📄 C120001N\/1/.test(t), t.replace(/\s+/g, ' ').slice(0, 300));
    if (SH) await p.locator('.hbox [role=dialog]').screenshot({ path:SH + '/hist-item.png' }); }
  await p.click('#hClose'); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-reghist="S:SH1"]')].find(x => x.offsetParent); b.click(); }); await p.waitForTimeout(800);
  { const t = await p.innerText('.hbox'); check('a shackle not found on the second job shows Not found', /Not found/i.test(t) && /Safe/.test(t), t.replace(/\s+/g, ' ').slice(0, 200)); }
  await p.click('#hClose'); await p.waitForTimeout(300);
  // client history
  await p.click('#regHist'); await p.waitForTimeout(800);
  { const t = await p.innerText('.hbox'); check('client history: 2 jobs with counts (3 items: 2 Safe · 0 Unsafe · 1 Not found; 2 items: 1 Safe · 1 Unsafe)', /3 items: 2 Safe · 0 Unsafe · 1 Not found/.test(t) && /2 items: 1 Safe · 1 Unsafe/.test(t) && t.indexOf('C125001N') < t.indexOf('C120001N'), t.replace(/\s+/g, ' ').slice(0, 300));
    if (SH) await p.locator('.hbox [role=dialog]').screenshot({ path:SH + '/hist-client.png' }); }
  { const [d] = await Promise.all([p.waitForEvent('download', { timeout:60000 }).catch(() => null), p.locator('.hbox [data-hinv]').last().click()]); check('⬇ Inventory of the September job downloads', !!d, d ? d.suggestedFilename() : 'none'); }
  { const [d] = await Promise.all([p.waitForEvent('download', { timeout:60000 }).catch(() => null), p.locator('.hbox [data-hcert]').first().click()]); check('📄 Certificates of the December job download', !!d && /Certificates/.test(d.suggestedFilename()), d ? d.suggestedFilename() : 'none'); }
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); })();
