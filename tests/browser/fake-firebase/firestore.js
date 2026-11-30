// fake firebase-firestore module for tests: data lives in the test runner (shared by all browsers in a test) via /__fs/
const call = async (op, body) => { const r = await fetch('/__fs/' + op, { method:'POST', body:JSON.stringify(body) }); return r.json(); };
export const initializeFirestore = () => ({ db:true }); export const getFirestore = () => ({ db:true });
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
const join = (base, segs) => [base && base.path, ...segs].filter(Boolean).join('/');
export const collection = (b, ...segs) => ({ path: join(b && b.path ? b : null, segs), type:'col' });
export const doc = (b, ...segs) => { const path = join(b && b.path ? b : null, segs); return { path, id: path.split('/').pop(), type:'doc' }; };
const snap = (path, r) => ({ id: path.split('/').pop(), exists: () => !!r.exists, data: () => r.data });
export const getDoc = async ref => snap(ref.path, await call('get', { path: ref.path }));
export const getDocFromCache = getDoc, getDocFromServer = getDoc;
export const setDoc = async (ref, data, o) => { await call('set', { path: ref.path, data, merge: !!(o && o.merge) }); };
export const updateDoc = async (ref, data) => { await call('set', { path: ref.path, data, merge: true }); };
export const deleteDoc = async ref => { await call('del', { path: ref.path }); };
export const where = (f, op, v) => ({ f, op, v });
export const query = (col, ...w) => ({ path: col.path, w });
export const getDocs = async q => { const r = await call('list', { path: q.path, w: q.w || [] }); return { docs: r.map(d => ({ id: d.id, data: () => d.data })), empty: !r.length }; };
export const getDocsFromCache = getDocs;
export const writeBatch = () => { const ops = []; return { set: (r, d, o) => ops.push(() => setDoc(r, d, o)), update: (r, d) => ops.push(() => updateDoc(r, d)), delete: r => ops.push(() => deleteDoc(r)), commit: async () => { for (const f of ops) await f(); } }; };
export const waitForPendingWrites = async () => {};
