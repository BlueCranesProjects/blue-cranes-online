// 21 Dec: one item number on different items (Sasko Mills: 001 a bow shackle and 001 an A-frame) – both stay on the client's list;
// the same number on the same kind of item is one item; a later job with only one of them updates the right one.
// Run from the repo: python3 -m http.server 8786 (in another window), then: node tests/browser/reg-same-number.test.js
const { chromium } = require('playwright'); const B = process.env.BASE || 'http://localhost:8786/';
(async () => { const b = await chromium.launch(); let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(B + 'README.md'); await p.addScriptTag({ url:B + 'shared/app.js' });
  const R = (serial, desc, status, x) => Object.assign({ id:serial + desc, serial, desc, swl:'1000', loc:'', status:status || '' }, x || {});
  const run = srcs => p.evaluate(s => BC.buildRegister(s)[0].items.map(i => ({ k:i.k, serial:i.serial, desc:i.desc, status:i.status, job:i.job })), srcs);
  const j1 = { src:'tech', list:{ customer:'SASKO MILLS', date:'2026-12-01', job:'C1', rows:[R('001', 'BOW SHACKLE', 'SAFE'), R('001', 'A-FRAME', 'SAFE'), R('002', 'BOW SHACKLE', 'SAFE'), R('002', 'SHACKLE BOW 3.25T', 'SAFE'), R('003', 'CHAIN BLOCK', 'SAFE')] } };
  let it = await run([j1]);
  check('001 bow shackle and 001 A-frame: two items', it.filter(x => x.serial === '001').length === 2 && it.some(x => x.serial === '001' && /A-FRAME/.test(x.desc)) && it.some(x => x.serial === '001' && /SHACKLE/.test(x.desc)), JSON.stringify(it.filter(x => x.serial === '001')));
  check('002 twice on the same kind (shackles): one item', it.filter(x => x.serial === '002').length === 1);
  check('other numbers as before (plain key)', it.some(x => x.k === 'S:003'));
  check('the kind listed last keeps the plain key (earlier corrections stay on it), the other S:001~2', it.find(x => x.k === 'S:001').desc === 'A-FRAME' && it.find(x => x.k === 'S:001~2').desc === 'BOW SHACKLE');
  const j2 = { src:'tech', list:{ customer:'SASKO MILLS', date:'2026-12-10', job:'C2', rows:[R('001', 'BOW SHACKLE', 'UNSAFE', { reason:'Pin bent' })] } };
  it = await run([j1, j2]);
  const sh = it.find(x => x.serial === '001' && /SHACKLE/.test(x.desc)), af = it.find(x => x.serial === '001' && /A-FRAME/.test(x.desc));
  check('a later job with only the shackle: the shackle becomes unsafe, the A-frame stays safe', it.filter(x => x.serial === '001').length === 2 && sh.status === 'UNSAFE' && sh.job === 'C2' && af.status === 'SAFE' && af.job === 'C1', JSON.stringify(it.filter(x => x.serial === '001')));
  const j3 = { src:'office', list:{ customer:'SASKO MILLS', date:'2026-11-01', job:'C0', rows:[R('001', 'BOW SHACKLE'), R('001', 'MAN LIFT A-FRAME')] } };
  it = await run([j3, j1]);
  check('the office\'s imported list with the same two items (worded differently): still two items, not four', it.filter(x => x.serial === '001').length === 2, JSON.stringify(it.filter(x => x.serial === '001').map(x => x.k + '=' + x.desc)));
  check('no page errors', !errs.length, errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
