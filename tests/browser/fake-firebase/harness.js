// shared fake Firestore for Playwright tests: routes gstatic Firebase to the fakes, keeps the data here
const fs = require('fs'), path = require('path');
module.exports = function fakeFirebase(ctx, DB){
  const dir = __dirname;
  const ok = (r, b) => r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(b === undefined ? null : b) });
  return Promise.all([
    ctx.route(/gstatic\.com\/firebasejs\/.*\/firebase-(app|auth|firestore)\.js/, r => { const m = r.request().url().match(/firebase-(app|auth|firestore)\.js/)[1];
      r.fulfill({ contentType:'text/javascript', headers:{ 'access-control-allow-origin':'*' }, body: fs.readFileSync(path.join(dir, m + '.js'), 'utf8') }); }),
    ctx.route(/\/__fs\/(get|set|del|list)$/, r => { const op = r.request().url().split('/').pop(), b = JSON.parse(r.request().postData() || '{}');
      if (op === 'get') return ok(r, DB[b.path] ? { exists:true, data: JSON.parse(JSON.stringify(DB[b.path])) } : { exists:false });
      if (op === 'set'){ const deep = (a, c) => { Object.keys(c).forEach(k => { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k]) && a[k] && typeof a[k] === 'object') deep(a[k], c[k]); else a[k] = c[k]; }); return a; };
        DB[b.path] = b.merge && DB[b.path] ? deep(DB[b.path], b.data) : JSON.parse(JSON.stringify(b.data)); return ok(r, true); }
      if (op === 'del'){ delete DB[b.path]; return ok(r, true); }
      const pre = b.path + '/', out = Object.keys(DB).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/'))
        .filter(k => (b.w || []).every(w => w.op === '==' ? DB[k][w.f] === w.v : true)).map(k => ({ id: k.slice(pre.length), data: DB[k] }));
      return ok(r, out); }) ]);
};
