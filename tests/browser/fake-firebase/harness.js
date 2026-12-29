// Shared fake Firebase for Playwright tests: routes gstatic Firebase to the fakes and plays the server (with the rules
// that matter for the office: admins only, and no write to a deleted paper job). Returns controls per browser.
const fs = require('fs'), path = require('path');
module.exports = async function fakeFirebase(ctx, DB, rules = {}){
  // tests: Admin's What's new box stays closed (tests/browser/whats-new.test.js switches it back on)
  await ctx.addInitScript(() => { window.__noNews = true; if (window.__soOpenAll === undefined) window.__soOpenAll = !(window.localStorage && localStorage.getItem('bco-test-so-shut'));   // the sign-off's parts start open in the tests (sign-review.test.js shuts them)
    if (window.__filesOpenAll === undefined) window.__filesOpenAll = !(window.localStorage && localStorage.getItem('bco-test-files-shut')); });   // Admin's ⬇ Files menus start open in the tests (a test of the menu sets bco-test-files-shut)
  const dir = __dirname; const ctl = { offline: false };
  const send = (r, code, b) => r.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(b === undefined ? null : b) });
  const deep = (a, c) => { Object.keys(c).forEach(k => { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k]) && a[k] && typeof a[k] === 'object') deep(a[k], c[k]); else a[k] = c[k]; }); return a; };
  const allowed = (o) => { if (!/^office\//.test(o.path)) return true; if (rules.officeDenied) return false;
    const id = o.path.split('/')[1]; if (o.op === 'set' && /^eq-paper-/.test(id)) { const t = DB['office/paper-deleted']; if (t && t.ids && t.ids[id]) return false; } return true; };
  const apply = o => { if (o.op === 'del') delete DB[o.path]; else DB[o.path] = o.merge && DB[o.path] ? deep(DB[o.path], JSON.parse(JSON.stringify(o.data))) : JSON.parse(JSON.stringify(o.data)); };
  await ctx.route(/gstatic\.com\/firebasejs\/.*\/firebase-(app|auth|firestore)\.js/, r => { const m = r.request().url().match(/firebase-(app|auth|firestore)\.js/)[1];
    r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(dir, m + '.js'), 'utf8') }); });
  await ctx.route(/\/__fs\/(get|set|del|list|batch)$/, r => {
    if (ctl.offline) return r.abort('internetdisconnected');
    const op = r.request().url().split('/').pop(), b = JSON.parse(r.request().postData() || '{}');
    if ((op === 'get' || op === 'list') && rules.officeDenied && /^office/.test(b.path)) return send(r, 403, { code: 'permission-denied' });
    if (op === 'get') return send(r, 200, DB[b.path] ? { exists: true, data: DB[b.path] } : { exists: false });
    if (op === 'list') { const pre = b.path + '/'; return send(r, 200, Object.keys(DB).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/')).filter(k => (b.w || []).every(w => w.op === 'in' ? (w.v || []).includes(DB[k][w.f]) : DB[k][w.f] === w.v)).map(k => ({ id: k.slice(pre.length), data: DB[k] }))); }
    const ops = op === 'batch' ? b.ops : [Object.assign({ op }, b)];
    if (!ops.every(allowed)) return send(r, 403, { code: 'permission-denied' });   // all or nothing, like a batch
    ops.forEach(apply); return send(r, 200, true); });
  return ctl;
};
