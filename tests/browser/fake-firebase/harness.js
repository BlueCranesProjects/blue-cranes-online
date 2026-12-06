// Shared fake Firebase for Playwright tests: routes gstatic Firebase to the fakes and plays the server (with the rules
// that matter for the office: admins only, and no write to a deleted paper job). Returns controls per browser.
const fs = require('fs'), path = require('path');
module.exports = async function fakeFirebase(ctx, DB, rules = {}){
  const dir = __dirname; const ctl = { offline: false };
  const send = (r, code, b) => r.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(b === undefined ? null : b) });
  const deep = (a, c) => { Object.keys(c).forEach(k => { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k]) && a[k] && typeof a[k] === 'object') deep(a[k], c[k]); else a[k] = c[k]; }); return a; };
  const allowed = (o) => { if (!/^office\//.test(o.path)) return true; if (rules.officeDenied) return false;
    const id = o.path.split('/')[1]; if (o.op === 'set' && /^eq-paper-/.test(id)) { const t = DB['office/paper-deleted']; if (t && t.ids && t.ids[id]) return false; } return true; };
  const apply = o => { if (o.op === 'del') delete DB[o.path]; else DB[o.path] = o.merge && DB[o.path] ? deep(DB[o.path], JSON.parse(JSON.stringify(o.data))) : JSON.parse(JSON.stringify(o.data)); };
  await ctx.route(/gstatic\.com\/firebasejs\/.*\/firebase-(app|auth|firestore)\.js/, r => { const m = r.request().url().match(/firebase-(app|auth|firestore)\.js/)[1];
    r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(dir, m + '.js'), 'utf8') }); });
  await ctx.route(/\/__fs\/(get|set|del|list|batch|count)$/, async r => {
    if (ctl.offline) return r.abort('internetdisconnected');
    const op = r.request().url().split('/').pop(), b = JSON.parse(r.request().postData() || '{}');
    if ((op === 'get' || op === 'list') && rules.officeDenied && /^office/.test(b.path)) return send(r, 403, { code: 'permission-denied' });
    if (op === 'get') return send(r, 200, DB[b.path] ? { exists: true, data: DB[b.path] } : { exists: false });
    if ((op === 'list' || op === 'count') && rules.readDenied && rules.readDenied(b.path)) return send(r, 403, { code: 'permission-denied' });
    if (op === 'list' && rules.onList) await rules.onList(b.path, b, DB);
    if (op === 'count' && rules.onCount) await rules.onCount(b.path, b, DB);
    if (op === 'list' || op === 'count') { const pre = b.path + '/', w = b.w || [], ws = w.filter(x => !x.t), after = w.find(x => x.t === 'after'), lim = w.find(x => x.t === 'limit');
      let ks = Object.keys(DB).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/')).filter(k => ws.every(x => DB[k][x.f] === x.v));
      if (op === 'count') return send(r, 200, { count: ks.length });
      if (w.some(x => x.t)) { ks.sort((a, c) => a.slice(pre.length) < c.slice(pre.length) ? -1 : 1); if (after) ks = ks.filter(k => k.slice(pre.length) > after.v); if (lim) ks = ks.slice(0, lim.n); }
      return send(r, 200, ks.map(k => ({ id: k.slice(pre.length), data: DB[k] }))); }
    const ops = op === 'batch' ? b.ops : [Object.assign({ op }, b)];
    if (!ops.every(allowed)) return send(r, 403, { code: 'permission-denied' });   // all or nothing, like a batch
    ctl.writes = (ctl.writes || 0) + ops.length; ctl.writeLog = (ctl.writeLog || []).concat(ops.map(o => o.op + ' ' + o.path));
    ctl.writeDetail = (ctl.writeDetail || []).concat(ops.map(o => ({ op: o.op, path: o.path, merge: !!o.merge, keys: Object.keys(o.data || {}).sort(), data: o.data, t: Date.now() }))); ops.forEach(apply); return send(r, 200, true); });
  // Firestore REST batchGet: the server's own read time (Cloud.serverTime). ctl.serverSkew = server time minus this computer's clock (ms)
  await ctx.route(/firestore\.googleapis\.com\/v1\/projects\/[^/]+\/databases\/\(default\)\/documents:batchGet/, async r => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'POST' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (ctl.offline) return r.abort('internetdisconnected');
    const b = JSON.parse(r.request().postData() || '{}'), auth = r.request().headers()['authorization'] || '';
    ctl.timeReads = (ctl.timeReads || []).concat([{ method: r.request().method(), docs: b.documents, mask: b.mask, auth }]);
    if (rules.timeDenied) return r.fulfill({ status: 403, headers: cors, contentType: 'application/json', body: JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED' } }) });
    const t = new Date(Date.now() + (ctl.serverSkew || 0)).toISOString().replace('Z', '417Z');   // microseconds, like the real server
    ctl.lastServerTime = t;
    return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify([{ missing: (b.documents || [])[0], readTime: t }]) }); });
  return ctl;
};
