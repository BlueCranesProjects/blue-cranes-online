// Fake firebase-firestore for browser tests. The "server" is the test runner (shared by every browser in a test, via /__fs/),
// with the Firebase rules that matter here. Like the real one, each browser keeps a local copy (cache) and a queue of writes
// made while offline; queued writes are sent in order when the connection is back, and a write the server refuses is undone
// locally and its promise rejects with permission-denied.
const CK = '__fscache', QK = '__fsq';
const ld = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const waiters = {};   // queued write id → { res, rej }
const err = (code, msg) => Object.assign(new Error(msg || code), { code });
const server = async (op, body) => {
  let r; try { r = await fetch('/__fs/' + op, { method: 'POST', body: JSON.stringify(body) }); } catch (e) { throw err('unavailable', 'offline'); }
  const j = await r.json(); if (!r.ok) throw err(j && j.code || 'unknown'); return j; };
const deep = (a, c) => { Object.keys(c).forEach(k => { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k]) && a[k] && typeof a[k] === 'object') deep(a[k], c[k]); else a[k] = c[k]; }); return a; };
const applyLocal = (op) => { const c = ld(CK, {}); (op.ops || [op]).forEach(o => { if (o.op === 'del') c[o.path] = null; else c[o.path] = o.merge && c[o.path] ? deep(JSON.parse(JSON.stringify(c[o.path])), o.data) : JSON.parse(JSON.stringify(o.data)); }); sv(CK, c); };
let flushing = null;
const flush = () => flushing || (flushing = (async () => { await null; try {
  for (;;) { const q = ld(QK, []); if (!q.length) return true; const op = q[0];
    try { await server(op.ops ? 'batch' : op.op, op.ops ? { ops: op.ops } : op); }
    catch (e) { if (e.code === 'unavailable') return false;
      // refused: undo it here (take the server's copy back) and tell the caller
      const c = ld(CK, {}); for (const o of (op.ops || [op])) { try { const r = await server('get', { path: o.path }); c[o.path] = r.exists ? r.data : null; } catch (_) {} } sv(CK, c);
      sv(QK, ld(QK, []).slice(1)); const w = waiters[op.qid]; if (w) { delete waiters[op.qid]; w.rej(e); } continue; }
    sv(QK, ld(QK, []).slice(1)); const w = waiters[op.qid]; if (w) { delete waiters[op.qid]; w.res(); } }
} finally { flushing = null; } })());
setInterval(flush, 700);   // "reconnects" by itself, like Firestore
const enqueue = op => { op.qid = Date.now() + '-' + Math.random(); applyLocal(op); sv(QK, ld(QK, []).concat([op])); const p = new Promise((res, rej) => { waiters[op.qid] = { res, rej }; }); flush(); return p; };
export const initializeFirestore = () => ({ db: true }); export const getFirestore = () => ({ db: true });
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
const join = (base, segs) => [base && base.path, ...segs].filter(Boolean).join('/');
export const collection = (b, ...segs) => ({ path: join(b && b.path ? b : null, segs), type: 'col' });
export const doc = (b, ...segs) => { const path = join(b && b.path ? b : null, segs); return { path, id: path.split('/').pop(), type: 'doc' }; };
const snap = (path, data) => ({ id: path.split('/').pop(), exists: () => data != null, data: () => data == null ? undefined : JSON.parse(JSON.stringify(data)) });
export const getDocFromServer = async ref => { await flush(); const r = await server('get', { path: ref.path }); const c = ld(CK, {}); if (!ld(QK, []).some(o => (o.ops || [o]).some(x => x.path === ref.path))) { c[ref.path] = r.exists ? r.data : null; sv(CK, c); } return snap(ref.path, r.exists ? r.data : null); };
export const getDocFromCache = async ref => { const c = ld(CK, {}); if (!(ref.path in c)) throw err('unavailable', 'not in cache'); return snap(ref.path, c[ref.path]); };
export const getDoc = async ref => { try { return await getDocFromServer(ref); } catch (e) { if (e.code !== 'unavailable') throw e; const c = ld(CK, {}); return snap(ref.path, c[ref.path]); } };
export const setDoc = (ref, data, o) => enqueue({ op: 'set', path: ref.path, data: JSON.parse(JSON.stringify(data)), merge: !!(o && o.merge) });
export const updateDoc = (ref, data) => enqueue({ op: 'set', path: ref.path, data, merge: true });
export const deleteDoc = ref => enqueue({ op: 'del', path: ref.path });
export const where = (f, op, v) => ({ f, op, v });
export const documentId = () => '__name__'; export const orderBy = f => ({ t: 'order', f }); export const startAfter = v => ({ t: 'after', v }); export const limit = n => ({ t: 'limit', n });
export const query = (col, ...w) => ({ path: col.path, w });
const fromCache = q => { const c = ld(CK, {}), pre = q.path + '/'; return Object.keys(c).filter(k => c[k] != null && k.startsWith(pre) && !k.slice(pre.length).includes('/') && (q.w || []).filter(w => !w.t).every(w => c[k][w.f] === w.v)).map(k => ({ id: k.slice(pre.length), data: c[k] })); };
const docs = list => ({ docs: list.map(d => ({ id: d.id, data: () => JSON.parse(JSON.stringify(d.data)) })), empty: !list.length });
export const getDocsFromServer = async q => { await flush(); const r = await server('list', { path: q.path, w: q.w || [] }); const c = ld(CK, {}); r.forEach(d => { c[q.path + '/' + d.id] = d.data; }); sv(CK, c); return docs(r); };
export const getDocsFromCache = async q => docs(fromCache(q));
export const getCountFromServer = async q => { await flush(); const r = await server('count', { path: q.path }); return { data: () => ({ count: r.count }) }; };
export const getDocs = async q => { try { return await getDocsFromServer(q); } catch (e) { if (e.code !== 'unavailable') throw e; return docs(fromCache(q)); } };
export const writeBatch = () => { const ops = []; return { set: (r, d, o) => { ops.push({ op: 'set', path: r.path, data: JSON.parse(JSON.stringify(d)), merge: !!(o && o.merge) }); }, update: (r, d) => { ops.push({ op: 'set', path: r.path, data: d, merge: true }); }, delete: r => { ops.push({ op: 'del', path: r.path }); }, commit: () => enqueue({ ops }) }; };
export const waitForPendingWrites = async () => { await flush(); };
