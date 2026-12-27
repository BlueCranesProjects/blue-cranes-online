// Cloud saving through Firebase (Auth + Firestore with offline cache).
// Exposes window.Cloud for the app. If no config is set, Cloud.ready resolves to false.
const V = '10.14.1';
const base = `https://www.gstatic.com/firebasejs/${V}/`;

let resolveReady;
const ready = new Promise(r => { resolveReady = r; });
const listeners = [];
let current;            // undefined = not known yet, null = signed out
// whose work is on this phone / tablet
const OWNER = 'bco-owner';
const WIPE = /^(dts-|bco|bc-|bc_)/;
async function wipeDevice(){
  try { Object.keys(localStorage).filter(k => WIPE.test(k) && k !== OWNER).forEach(k => localStorage.removeItem(k)); } catch(e){}
  await Promise.all(['bc-forklift', 'bc-crane', 'bc-mancage', 'bc-pallettruck', 'bc-tipper', 'bc-mstacker', 'bc-photos'].map(n => new Promise(r => { try { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = q.onblocked = () => r(); setTimeout(r, 1500); } catch(e){ r(); } })));
}
const api = {
  ready,
  user: () => current || null,
  onAuth(cb){ listeners.push(cb); if (current !== undefined) cb(current); },
  signIn: () => Promise.reject(new Error('Cloud not set up')),
  signUp: () => Promise.reject(new Error('Cloud not set up')),
  resetPassword: () => Promise.reject(new Error('Cloud not set up')),
  signOut: () => Promise.resolve(),
  collection: () => { throw new Error('Cloud not set up'); }
};
window.Cloud = api;

(async () => {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey){ resolveReady(false); return; }
  try {
    const [{ initializeApp }, A, F] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
    ]);
    const app = initializeApp(cfg);
    // Every page (also Admin's hidden helper pages that make the PDFs) keeps the sign-in in the same place: localStorage first.
    // getAuth() would prefer IndexedDB and MOVE the sign-in out of localStorage – the open Admin page then saw itself signed out
    // in the middle of an export or print run and jumped to the start page ("the page restarted while the export was busy").
    // A sign-in still found only in IndexedDB (from before this fix) is moved back to localStorage.
    let auth; try { auth = A.initializeAuth(app, { persistence:[A.browserLocalPersistence, A.indexedDBLocalPersistence] }); } catch(e){ auth = A.getAuth(app); }
    let fs;
    try { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch (e) { fs = F.getFirestore(app); }
    const report = e => { console.error('Cloud save failed', e); if (api.onError) api.onError(e); };
    // the save icon: how many changes are still on their way to the server, and the last problem
    const sync = { pending:0, error:null, last:0 }, syncL = [];
    const emit = () => syncL.forEach(cb => { try { cb(Object.assign({}, sync)); } catch(e){} });
    api.onSync = cb => { syncL.push(cb); cb(Object.assign({}, sync)); };
    // a write counts as saved once the server has it (with no signal it stays "on its way" and is kept on the phone)
    const track = p => { sync.pending++; emit(); return p.then(v => { sync.pending--; sync.error = null; sync.last = Date.now(); emit(); return v; },
      e => { sync.pending--; sync.error = (e && (e.code || e.message)) || 'error'; emit(); throw e; }); };
    // inventories: combine with the copy already there (newest result per item), so an older copy can never undo newer work
    const chains = {};
    const putList = (ref, key, data) => { const run = async () => {
        let cur = null; try { const c = await F.getDocFromCache(ref); if (c.exists()) cur = c.data(); } catch(e){}
        if (!cur){ try { const c = await Promise.race([F.getDoc(ref), new Promise((_, rj) => setTimeout(() => rj(new Error('slow')), 5000))]); if (c.exists()) cur = c.data(); } catch(e){} }
        if (cur && cur.kind === 'deleted') cur = null;   // deleted with its job: a new inventory with the same number starts clean
        const fn = data.kind === 'sheet' ? (window.BC && window.BC.mergeSheet) : (window.BC && window.BC.mergeList);
        const merged = cur && fn ? Object.assign(fn(cur, data), { kind:data.kind }) : data;
        return track(F.setDoc(ref, JSON.parse(JSON.stringify(merged)))); };
      const p = (chains[key] || Promise.resolve()).then(run, run); chains[key] = p.catch(() => {}); return p; };

    // Same shape the app already uses: collection().doc(id).set/delete and collection().get()
    api.collection = () => {
      const u = auth.currentUser; if (!u) throw new Error('Not signed in');
      const col = F.collection(fs, 'users', u.uid, 'items');
      return {
        // Writes land in the phone's offline cache straight away and sync when there is signal.
        // We don't wait for the server, otherwise saves would stall with no signal.
        doc: id => ({
          set: data => { const ref = F.doc(col, id); (data && data.kind === 'sheet' && Array.isArray(data.jobs) ? putList(ref, (auth.currentUser && auth.currentUser.uid) + '/' + id, data) : track(F.setDoc(ref, data))).catch(report); return Promise.resolve(); },
          delete: () => { track(F.deleteDoc(F.doc(col, id))).catch(report); return Promise.resolve(); }
        }),
        get: async () => {
          let snap;
          try { snap = await F.getDocs(col); } catch (e) { snap = await F.getDocsFromCache(col); }
          return { docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })) };
        }
      };
    };
    const itemsCol = () => { const u = auth.currentUser; if (!u) throw new Error('Not signed in'); return F.collection(fs, 'users', u.uid, 'items'); };
    // ---- the office's shared work (collection 'office', admins only): paper jobs (eq-paper-…), the paper understudies
    // (paper-ut) and the last backup. Every admin sees and changes the same copy.
    // Deleting a paper job writes its id into office/paper-deleted in the same batch. Before every write the deleted list is
    // read from the server, and the Firebase rules refuse any write to a deleted paper job – so a save still queued on an
    // offline computer can never bring it back. Older copies in one admin's own account are moved in once (and kept there).
    const isOffice = id => /^eq-paper-/.test(id) || /^reg-edit-/.test(id) || id === 'paper-ut' || id === 'job-gtech' || id === 'backup' || id === 'backup-daily' || id === 'backup-full' || id === 'backup-settings';   // reg-edit-…: admins' corrections to Client inventories
    const officeCol = () => F.collection(fs, 'office');
    const TOMB = 'paper-deleted';
    let gone = {};   // { 'eq-paper-…': deletedAt } – last known
    const within = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(Object.assign(new Error('slow'), { code: 'unavailable' })), ms))]);
    // the deleted list: from the server when possible (fresh), else the copy on this computer
    const loadGone = async () => { const ref = F.doc(officeCol(), TOMB);
      try { const s = await within(F.getDocFromServer(ref), 5000); gone = (s.exists() && s.data().ids) || {}; return { gone, fresh: true }; }
      catch (e) { try { const s = await F.getDocFromCache(ref); gone = Object.assign({}, gone, (s.exists() && s.data().ids) || {}); } catch (_) {} return { gone, fresh: false, code: (e && e.code) || 'error' }; } };
    const isGone = id => !!gone[id];
    api.paperGone = () => Object.assign({}, gone);
    const officeGet = async id => {
      if (/^eq-paper-/.test(id)) { await loadGone(); if (isGone(id)) return null; }
      const ref = F.doc(officeCol(), id); let s = null;
      try { s = await F.getDoc(ref); } catch (e) { try { s = await F.getDocFromCache(ref); } catch (_) {} }
      if (s && s.exists()) return s.data();
      // not in the office copy yet: an older copy in this admin's own account is moved in
      let o = null; try { o = await F.getDoc(F.doc(itemsCol(), id)); } catch (e) {}
      if (o && o.exists()) { const d = o.data(); officeWrite(id, JSON.parse(JSON.stringify(d))).catch(() => {}); return d; }
      return null; };
    // one write at a time per document; a paper job on the deleted list is never written (true = written, false = skipped)
    const officeWrite = (id, data) => { const ref = F.doc(officeCol(), id), key = 'office/' + id;
      const run = async () => {
        if (/^eq-paper-/.test(id)) { await loadGone(); if (isGone(id)) return false; }
        let body = data;
        if (data && data.kind === 'paper' && Array.isArray(data.rows)) {
          let cur = null; try { const c = await F.getDocFromCache(ref); if (c.exists()) cur = c.data(); } catch (e) {}
          if (!cur) { try { const c = await within(F.getDoc(ref), 5000); if (c.exists()) cur = c.data(); } catch (e) {} }
          body = cur && window.BC && window.BC.mergeList ? Object.assign(window.BC.mergeList(cur, data), { kind: 'paper' }) : data; }
        try { await track(F.setDoc(ref, JSON.parse(JSON.stringify(body)))); return true; }
        catch (e) {
          // refused because another admin deleted it meanwhile: not an error for this person
          if (e && e.code === 'permission-denied' && /^eq-paper-/.test(id)) { await loadGone(); if (isGone(id)) { sync.error = null; emit(); return false; } }
          throw e; } };
      const p = (chains[key] || Promise.resolve()).then(run, run); chains[key] = p.catch(() => {}); return p; };
    const officeDelete = async id => { gone = Object.assign({}, gone, { [id]: Date.now() });
      const b = F.writeBatch(fs); b.set(F.doc(officeCol(), TOMB), { ids: { [id]: Date.now() } }, { merge: true }); b.delete(F.doc(officeCol(), id));
      await (chains['office/' + id] || Promise.resolve()); await track(b.commit()); };
    // all paper jobs, plus how sharing went: Cloud.paperStatus = { state, at, toMove, moved, waiting, failed:[{id,code}] }
    //   state: 'ok' (everything confirmed on the server) · 'offline' (no connection: this computer's copy) · 'waiting' · 'failed'
    api.paperStatus = { state: 'unknown' };
    // copy a paper job into the office and confirm it on the server ('ok' | 'waiting' | 'failed:<code>' | 'deleted')
    const shareConfirmed = async (id, data) => {
      try { const w = await within(officeWrite(id, data), 15000); if (w === false) return 'deleted';
        const c = await within(F.getDocFromServer(F.doc(officeCol(), id)), 8000); return c.exists() && c.data().kind === 'paper' ? 'ok' : 'failed:not-found'; }
      catch (e) { const code = (e && e.code) || 'error'; return code === 'unavailable' || code === 'deadline-exceeded' ? 'waiting' : 'failed:' + code; } };
    api.sharePaper = (id, data) => shareConfirmed(id, Object.assign({}, JSON.parse(JSON.stringify(data)), { kind: 'paper' }));
    const officePapers = async () => {
      const st = { state: 'ok', at: Date.now(), toMove: 0, moved: 0, waiting: 0, failed: [] };
      const g = await loadGone();
      const q = F.query(officeCol(), F.where('kind', '==', 'paper')); let s, online = true, refused = '';
      try { s = await within(F.getDocsFromServer(q), 8000); }
      catch (e) { const c = (e && e.code) || 'error';
        if (c === 'unavailable' || c === 'deadline-exceeded') online = false; else refused = c;   // refused (e.g. the rules): online, but the office copy can't be used
        try { s = await F.getDocsFromCache(q); } catch (_) { s = { docs: [] }; } }
      if (!online || (!g.fresh && (g.code === 'unavailable' || g.code === 'deadline-exceeded'))) { online = false; st.state = 'offline'; }
      if (refused) { st.state = 'failed'; st.failed.push({ id: '', code: refused }); }
      const out = {}; s.docs.forEach(d => { if (!isGone(d.id)) out[d.id] = d.data(); });
      // older paper jobs still only in this admin's own account: copied into the office copy, each one confirmed
      let mine = [];
      try { mine = (online ? await within(F.getDocs(F.query(itemsCol(), F.where('kind', '==', 'paper'))), 8000) : await F.getDocsFromCache(F.query(itemsCol(), F.where('kind', '==', 'paper')))).docs; } catch (e) {}
      for (const d of mine) {
        if (isGone(d.id)) continue; const m = d.data(), have = out[d.id];
        if (have && (m.savedAt || 0) <= (have.savedAt || 0)) continue;
        st.toMove++; out[d.id] = have && window.BC && window.BC.mergeList ? Object.assign(window.BC.mergeList(have, m), { kind: 'paper' }) : m;
        if (!online) { st.waiting++; continue; }
        const r = await shareConfirmed(d.id, JSON.parse(JSON.stringify(Object.assign({}, m, { kind: 'paper' }))));
        if (r === 'ok') st.moved++; else if (r === 'deleted') delete out[d.id]; else if (r === 'waiting') st.waiting++; else st.failed.push({ id: d.id, code: r.slice(7) });
      }
      if (st.failed.length) st.state = 'failed'; else if (st.state === 'ok' && st.waiting) st.state = 'waiting';
      if (st.failed.length || st.waiting) console.warn('paper jobs not shared yet', st);
      api.paperStatus = st;
      return Object.entries(out).map(([id, data]) => ({ id, data: JSON.parse(JSON.stringify(data)) }));   // copies: callers change them
    };
    // one document, e.g. the profile (server when online, phone cache when not)
    api.getItem = async id => {
      if (isOffice(id)) return officeGet(id);
      const ref = F.doc(itemsCol(), id); let s;
      try { s = await F.getDoc(ref); } catch (e) { try { s = await F.getDocFromCache(ref); } catch (_) { return null; } }
      return s.exists() ? s.data() : null;
    };
    // wait for the server for important saves (profile); falls back to "saved on phone" after a few seconds
    api.setItem = (id, data) => {
      if (isOffice(id)) return Promise.race([officeWrite(id, data), new Promise(r => setTimeout(r, 6000))]);
      const p = track(F.setDoc(F.doc(itemsCol(), id), data));
      return Promise.race([p, new Promise(r => setTimeout(r, 6000))]);
    };
    api.deleteItem = id => {
      if (/^eq-paper-/.test(id)) officeDelete(id).catch(report);
      track(F.deleteDoc(F.doc(itemsCol(), id))).catch(report); return Promise.resolve(); };
    api.putItem = (id, data) => { if (isOffice(id)) { officeWrite(id, data).catch(report); return Promise.resolve(); }
      const ref = F.doc(itemsCol(), id);
      (data && (data.kind === 'equipment' || data.kind === 'paper') && Array.isArray(data.rows) ? putList(ref, auth.currentUser.uid + '/' + id, data) : track(F.setDoc(ref, data))).catch(report); return Promise.resolve(); };
    // all documents of one kind, e.g. 'forklift'
    api.listKind = async kind => {
      if (kind === 'paper') return officePapers();
      const q = F.query(itemsCol(), F.where('kind', '==', kind)); let s;
      try { s = await F.getDocs(q); } catch (e) { s = await F.getDocsFromCache(q); }
      return s.docs.map(d => ({ id: d.id, data: d.data() }));
    };
    // admins' corrections to Client inventories (office/reg-edit-…, one per client) – read-only here; saved with setItem
    api.listRegEdits = async () => { const q = F.query(officeCol(), F.where('kind', '==', 'regedit')); let s;
      try { s = await within(F.getDocsFromServer(q), 8000); } catch (e) { try { s = await F.getDocsFromCache(q); } catch (_) { return []; } }
      return s.docs.map(d => JSON.parse(JSON.stringify(d.data()))); };
    // ---- client inventories register (register/{id}): Admin writes it, admins and listed technicians read it ----
    // A client with many items is split over several documents (part 0, 1 …) so no document gets too big.
    // Cloud.registerStatus = { ok, code, from:'server'|'cache', at }
    api.registerStatus = {};
    api.listRegister = async () => {
      const col = F.collection(fs, 'register'); let s, from = 'server';
      try { s = await within(F.getDocsFromServer(col), 8000); api.registerStatus = { ok:true, from, at:Date.now() }; }
      catch (e) { from = 'cache'; api.registerStatus = { ok:false, code:(e && e.code) || 'error', from, at:Date.now() };
        try { s = await F.getDocsFromCache(col); } catch (_) { return []; } }
      const by = {};
      s.docs.forEach(d => { const x = d.data(); if (!x || x.kind !== 'register' || !x.key) return; const c = by[x.key] = by[x.key] || { key:x.key, name:x.name, last:x.last || '', sites:x.sites || [], aka:x.aka || [], jobs:x.jobs || 0, builtAt:x.builtAt || 0, items:[], parts:{} };
        c.parts[x.part || 0] = x.items || []; if ((x.builtAt || 0) > c.builtAt) c.builtAt = x.builtAt; });
      return Object.values(by).map(c => { c.items = Object.keys(c.parts).sort((a, b) => a - b).reduce((a, k) => a.concat(c.parts[k]), []); delete c.parts; return c; });
    };
    // the clients' names, sites, contact, number and email for + Unplanned job on the phone (rule: README "Client details on the phone"): one document next to the register, written by Admin
    api.getClients = async () => { const r = F.doc(fs, 'register', '~clients'); let d = null; try { d = await within(F.getDocFromServer(r), 8000); } catch (e) { try { d = await F.getDocFromCache(r); } catch (_) { return null; } } return d.exists() ? JSON.parse(JSON.stringify(d.data())) : { kind:'clients', list:[], at:0 }; };
    api.putClients = async list => within(track(F.setDoc(F.doc(fs, 'register', '~clients'), { kind:'clients', list:JSON.parse(JSON.stringify(list)), at:Date.now() })), 30000);
    // replaces the shared copy with a new build: writes every client (in parts), removes documents no longer in it
    api.putRegister = async (clients, by) => {
      const col = F.collection(fs, 'register'), at = Date.now(), keep = new Set(['~clients']), writes = [];
      clients.forEach(c => { const id = window.BC.regDocId(c.key); const PART = 700;
        for (let p = 0, i = 0; i === 0 || i < c.items.length; p++, i += PART){ const did = p ? id + '~' + p : id; keep.add(did);
          writes.push(['set', did, JSON.parse(JSON.stringify({ kind:'register', key:c.key, name:c.name, last:c.last, sites:c.sites, aka:c.aka || [], jobs:c.jobs, part:p, items:c.items.slice(i, i + PART), builtAt:at, builtBy:by || '' }))]); } });
      let old = []; try { old = (await within(F.getDocsFromServer(col), 8000)).docs.map(d => d.id); } catch (e) {}
      old.filter(id => !keep.has(id)).forEach(id => writes.push(['del', id]));
      // batches of at most 200 writes and about 3 MB (Firestore's limits are 500 writes and 10 MB)
      const groups = []; let g = [], size = 0;
      writes.forEach(w => { const n = w[2] ? JSON.stringify(w[2]).length : 100; if (g.length && (g.length >= 200 || size + n > 3e6)){ groups.push(g); g = []; size = 0; } g.push(w); size += n; });
      if (g.length) groups.push(g);
      for (const grp of groups){ const b = F.writeBatch(fs);
        grp.forEach(([op, id, data]) => op === 'del' ? b.delete(F.doc(col, id)) : b.set(F.doc(col, id), data));
        await within(track(b.commit()), 30000); }
      return { docs:keep.size - 1, at };
    };
    // shares ONE client after a correction (rule: README "Client inventories – fast save"): writes only that client's parts and
    // removes its parts that are no longer needed – the other clients are not read or written again
    api.putRegisterClient = async (c, by) => {
      const col = F.collection(fs, 'register'), at = Date.now(), keep = new Set(), writes = [], items = c.items || [], id = window.BC.regDocId(c.key), PART = 700;
      if (items.length) for (let p = 0, i = 0; i === 0 || i < items.length; p++, i += PART){ const did = p ? id + '~' + p : id; keep.add(did);
        writes.push(['set', did, JSON.parse(JSON.stringify({ kind:'register', key:c.key, name:c.name, last:c.last, sites:c.sites, aka:c.aka || [], jobs:c.jobs, part:p, items:items.slice(i, i + PART), builtAt:at, builtBy:by || '' }))]); }
      let old = []; try { old = (await within(F.getDocsFromServer(F.query(col, F.where('key', '==', c.key))), 8000)).docs.map(d => d.id); } catch (e) {}
      old.filter(x => !keep.has(x)).forEach(x => writes.push(['del', x]));
      const b = F.writeBatch(fs); writes.forEach(([op, x, data]) => op === 'del' ? b.delete(F.doc(col, x)) : b.set(F.doc(col, x), data));
      if (writes.length) await within(track(b.commit()), 30000);
      return { docs:keep.size, at };
    };
    // ---- shared: jobs loaded by the office, admin role, user directory ----
    // the sign-in pass the email script checks with Google (instead of a secret key on every phone)
    api.idToken = async () => { try { return auth.currentUser ? await auth.currentUser.getIdToken() : null; } catch (e) { return null; } };
    api.email = () => String((auth.currentUser && auth.currentUser.email) || '').trim().toLowerCase();
    // shared settings (settings/{id}): every signed-in technician reads them, only admins change them – e.g. 'email' = the Google script that sends the client emails
    // how the last read of each setting went: { ok, code, at } – a refused read (permission-denied) is shown, not hidden behind the copy on the phone
    api.settingStatus = {};
    // straight from the server (no copy on the phone): used to check that a save really arrived; throws when it can't be read
    api.getSettingServer = async id => { const s = await F.getDocFromServer(F.doc(fs, 'settings', id)); return s.exists() ? s.data() : null; };
    api.getSetting = async id => { try { const s = await F.getDoc(F.doc(fs, 'settings', id)); api.settingStatus[id] = { ok:true, at:Date.now() }; return s.exists() ? s.data() : null; } catch (e) { api.settingStatus[id] = { ok:false, code:(e && e.code) || 'error', at:Date.now() }; try { const c = await F.getDocFromCache(F.doc(fs, 'settings', id)); return c.exists() ? c.data() : null; } catch (_) { return null; } } };
    api.setSetting = (id, data) => F.setDoc(F.doc(fs, 'settings', id), data);
    api.isAdmin = async () => { try { const s = await F.getDoc(F.doc(fs, 'admins', api.email())); api.adminKnown = true; return s.exists(); } catch (e) { api.adminKnown = false; return false; } };   // adminKnown: a real answer, not a lost signal
    // admin accounts: the owner (admins/{email} with owner:true, set once in Firebase) adds and removes the others in Admin
    api.adminInfo = async () => { try { const s = await F.getDoc(F.doc(fs, 'admins', api.email())); return s.exists() ? Object.assign({ email: api.email() }, s.data()) : null; } catch (e) { return null; } };
    // full backup (rule: README "Full backup"): every document of a collection, with Firebase dates kept as { __ts: milliseconds }
    const plain = v => { if (v && typeof v.toMillis === 'function') return { __ts: v.toMillis() }; if (Array.isArray(v)) return v.map(plain);
      if (v && typeof v === 'object'){ const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; } return v; };
    // restore (rule: README "Full backup"): puts a document back ONLY when it is missing – never changes or deletes one that is there
    const unplain = v => { if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.__ts === 'number') return F.Timestamp ? F.Timestamp.fromMillis(v.__ts) : v.__ts;
      if (Array.isArray(v)) return v.map(unplain); if (v && typeof v === 'object'){ const o = {}; for (const k of Object.keys(v)) o[k] = unplain(v[k]); return o; } return v; };
    api.idsOf = async (...path) => (await F.getDocs(F.collection(fs, ...path))).docs.map(d => d.id);
    api.restoreDoc = async (path, data) => { const ref = F.doc(fs, ...path); const s = await (F.getDocFromServer || F.getDoc)(ref); if (s.exists()) return 'there';
      await F.setDoc(ref, unplain(data)); return 'added'; };
    api.dumpCol = async (...path) => (await F.getDocs(F.collection(fs, ...path))).docs.map(d => ({ id: d.id, data: plain(d.data()) }));
    api.listAdmins = async () => (await F.getDocs(F.collection(fs, 'admins'))).docs.map(d => Object.assign({ email: d.id }, d.data()));
    api.addAdmin = (email, data) => F.setDoc(F.doc(fs, 'admins', String(email).trim().toLowerCase()), data || {});
    api.removeAdmin = email => F.deleteDoc(F.doc(fs, 'admins', String(email).trim().toLowerCase()));
    api.saveUser = data => { const u = auth.currentUser; if (!u) return Promise.resolve(); return F.setDoc(F.doc(fs, 'users', u.uid), data, { merge:true }).catch(() => {}); };
    // a technician's jobs (null when they can't be read, e.g. rules not set up yet)
    api.myJobs = async () => {
      const q = F.query(F.collection(fs, 'jobs'), F.where('tech', '==', api.email())); let s;
      try { s = await F.getDocs(q); } catch (e) { try { s = await F.getDocsFromCache(q); } catch (_) { return null; } }
      return s.docs.map(d => Object.assign({ id: d.id }, d.data()));
    };
    api.updateJob = (id, fields) => { track(F.updateDoc(F.doc(fs, 'jobs', id), fields)).catch(report); return Promise.resolve(); };
    // admin only
    api.allJobs = async () => (await F.getDocs(F.collection(fs, 'jobs'))).docs.map(d => Object.assign({ id: d.id }, d.data()));
    api.putJobs = async list => {
      for (let i = 0; i < list.length; i += 400){
        const b = F.writeBatch(fs); list.slice(i, i + 400).forEach(j => { const { id, ...data } = j; b.set(F.doc(fs, 'jobs', id), data, { merge:true }); });
        await track(b.commit());
      }
    };
    api.deleteJob = id => F.deleteDoc(F.doc(fs, 'jobs', id));
    api.listUsers = async () => (await F.getDocs(F.collection(fs, 'users'))).docs.map(d => Object.assign({ uid: d.id }, d.data()));
    // one item of another user (Admin reading a technician's photo)
    api.getItemOf = async (uid, id) => { const s = await F.getDoc(F.doc(fs, 'users', uid, 'items', id)); return s.exists() ? s.data() : null; };
    // only the reports of these jobs (speed – rule: README "Speed"): the job numbers as written on the reports, 30 at a time
    api.listKindOfJobs = async (uid, kind, jobs) => { const vals = [...new Set((jobs || []).filter(Boolean))], out = [];
      for (let i = 0; i < vals.length; i += 30){ const q = F.query(F.collection(fs, 'users', uid, 'items'), F.where('kind', '==', kind), F.where('job', 'in', vals.slice(i, i + 30)));
        (await F.getDocs(q)).docs.forEach(d => out.push({ id: d.id, data: d.data() })); }
      return out; };
    api.listKindOf = async (uid, kind) => (await F.getDocs(F.query(F.collection(fs, 'users', uid, 'items'), F.where('kind', '==', kind)))).docs.map(d => ({ id: d.id, data: d.data() }));
    api.signIn = (email, pw) => A.signInWithEmailAndPassword(auth, email, pw);
    // a new account gets a "confirm your email" link: only confirmed emails can open jobs or Admin
    api.signUp = async (email, pw) => { const c = await A.createUserWithEmailAndPassword(auth, email, pw); try { localStorage.setItem('bco-vsent-' + c.user.uid, String(Date.now())); await A.sendEmailVerification(c.user); } catch(e){} return c; };
    api.sendVerify = () => auth.currentUser ? A.sendEmailVerification(auth.currentUser) : Promise.reject(new Error('Not signed in'));
    // after the person opened the link: refresh the account (and its sign-in token, which the security rules check)
    api.checkVerified = async () => { const u = auth.currentUser; if (!u) return false; await u.reload(); if (!u.emailVerified) return false;
      await u.getIdToken(true); current = { uid: u.uid, email: u.email, verified: true }; return true; };
    api.resetPassword = email => A.sendPasswordResetEmail(auth, email);
    // signing out empties this phone / tablet (inventories, reports, drafts, photos): everything stays in the account
    api.signOut = async () => {
      try { await Promise.race([F.waitForPendingWrites(fs), new Promise(r => setTimeout(r, 6000))]); } catch(e){}
      await wipeDevice(); try { localStorage.removeItem(OWNER); } catch(e){}
      return A.signOut(auth);
    };
    A.onAuthStateChanged(auth, async u => {
      // another person signing in on this phone / tablet: clear what the last person left here first
      if (u){ let o = null; try { o = localStorage.getItem(OWNER); } catch(e){}
        if (o && o !== u.uid){ await wipeDevice(); try { localStorage.setItem(OWNER, u.uid); localStorage.setItem('bco-restore', '1'); } catch(e){} location.reload(); return; }
        // first sign-in on this phone / tablet (or after signing out): bring the person's work back from the account
        if (!o) try { localStorage.setItem(OWNER, u.uid); if (!localStorage.getItem('bco-equipment')) localStorage.setItem('bco-restore', '1'); } catch(e){} }
      current = u ? { uid: u.uid, email: u.email, verified: !!u.emailVerified } : null;
      if (u) track(F.waitForPendingWrites(fs)).catch(() => {});
      listeners.forEach(cb => { try { cb(current); } catch (e) { console.error(e); } });
    });
    resolveReady(true);
  } catch (e) {
    console.error('Firebase failed to load', e);
    api.loadError = e;
    resolveReady(false);
  }
})();
