// 22 Dec: the offline worker – pages come from the phone at once, a new version arrives as one set, the page says "New version ready" and never reloads by itself.
// Starts its own small server on a copy of the app. Run: node tests/browser/new-version.test.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
(async () => { let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcv-')), src = path.join(__dirname, '../..'); for (const f of fs.readdirSync(src)) if (!/^(\.git|tests|node_modules)$/.test(f)) fs.cpSync(path.join(src, f), path.join(dir, f), { recursive:true });
  const MT = { html:'text/html', js:'text/javascript', png:'image/png', jpg:'image/jpeg', webmanifest:'application/manifest+json' }; let delay = 0, hits = [];
  const srv = http.createServer(async (q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); hits.push(f); if (delay) await new Promise(z => setTimeout(z, delay)); if (f.endsWith('/')) f += 'index.html'; const p = path.join(dir, f);
    if (!fs.existsSync(p)){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':MT[f.split('.').pop()] || 'application/octet-stream', 'cache-control':'max-age=600' }); fs.createReadStream(p).pipe(r); });
  await new Promise(r => srv.listen(0, r)); const B = 'http://localhost:' + srv.address().port + '/';
  fs.writeFileSync(path.join(dir, 'shared/firebase-config.js'), 'window.FIREBASE_CONFIG = null;\n');
  const b = await chromium.launch(), ctx = await b.newContext({ viewport:{ width:390, height:800 } }); const p = await ctx.newPage(); let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
  await p.goto(B + '?home=1'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout:20000 }); await p.waitForTimeout(500);
  check('first visit: no "New version" bar', !(await p.locator('#bcNewVer').count()));
  delay = 2500; hits = []; let t0 = Date.now(); await p.goto(B + 'timesheet/', { waitUntil:'domcontentloaded' }); const ms = Date.now() - t0; check('slow signal: the time sheet opens straight away from the phone', ms < 1500, ms + ' ms'); delay = 0; await p.waitForTimeout(3000);
  check('… without downloading the app files again', !hits.some(h => /timesheet|app\.js|cloud\.js/.test(h)), hits.join(' '));
  // a new version
  await p.goto(B + '?home=1'); await p.waitForTimeout(500); const sw = path.join(dir, 'sw.js'), idx = path.join(dir, 'index.html');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '[^']+'/, "const VERSION = 'bco-2027-01-05b'")); fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('<title>', '<title>NEW '));
  await p.goto(B + '?home=1'); const n1 = navs; await p.waitForSelector('#bcNewVer', { timeout:20000 }).catch(() => {}); check('a new version: the bar shows, the page did not reload by itself', await p.locator('#bcNewVer').count() === 1 && !/^NEW/.test(await p.title()) && navs === n1);
  if (process.env.SHOT_DIR) await p.screenshot({ path:process.env.SHOT_DIR + '/newver.png' });
  await p.click('#bcNewVer'); await p.waitForTimeout(1500); check('tapped: the new version is on', /^NEW/.test(await p.title()) && !(await p.locator('#bcNewVer').count()));
  { const v = await p.evaluate(() => window.__ver || ''); check('the version line shows the version that is running', /5 Jan \(B\)/.test(v), v); }
  check('only the new version is kept', (await p.evaluate(() => caches.keys())).join() === 'bco-2027-01-05b');
  await new Promise(r => { srv.closeAllConnections(); srv.close(r); }); let ok = true; for (const x of ['admin/', 'equipment/?embed=1', 'crane/', 'timesheet/']){ try { await p.goto(B + x, { waitUntil:'domcontentloaded', timeout:5000 }); } catch(e){ ok = x; break; } } check('no signal at all: every page still opens', ok === true, String(ok));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); fs.rmSync(dir, { recursive:true, force:true }); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
