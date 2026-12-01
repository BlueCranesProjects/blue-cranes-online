// fake firebase-auth module for tests: who is signed in is kept in this browser (like the real one)
const K = '__fauth'; const ls = []; let auth;
const mk = u => u && Object.assign({}, u, { emailVerified: true, reload: async () => {}, getIdToken: async () => 'tok:' + u.email });
export const getAuth = () => (auth = auth || { currentUser: mk(JSON.parse(localStorage.getItem(K) || 'null')) });
export const browserLocalPersistence = {}; export const indexedDBLocalPersistence = {}; export const initializeAuth = a => getAuth(a); export const setPersistence = async () => {};
export const onAuthStateChanged = (a, cb) => { ls.push(cb); setTimeout(() => cb(a.currentUser), 0); return () => {}; };
const set = u => { localStorage.setItem(K, JSON.stringify(u)); auth.currentUser = mk(u); ls.forEach(cb => cb(auth.currentUser)); return { user: auth.currentUser }; };
export const signInWithEmailAndPassword = async (a, email) => set({ uid: 'u-' + email.toLowerCase().replace(/[^a-z0-9]/g, ''), email: email.toLowerCase() });
export const createUserWithEmailAndPassword = signInWithEmailAndPassword;
export const sendEmailVerification = async () => {}; export const sendPasswordResetEmail = async () => {};
export const signOut = async () => { localStorage.removeItem(K); auth.currentUser = null; ls.forEach(cb => cb(null)); };
