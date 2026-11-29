// Checks firestore.rules in the Firebase emulator: who can read and change what.
// Run (needs Java): npx firebase emulators:exec --only firestore --project demo-bc --config tests/rules/firebase.json "node --test tests/rules/"
// Runs on GitHub automatically when firestore.rules or these tests change (.github/workflows/rules-test.yml).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

let env;
const RULES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
// people: owner (admin), office admin, listed technician, a technician not on the list, a stranger, someone with an unconfirmed email
const P = {
  owner:    { uid: 'u-owner', email: 'bluecranesprojects@gmail.com', email_verified: true },
  admin:    { uid: 'u-admin', email: 'office@bc.co.za', email_verified: true },
  tech:     { uid: 'u-tech', email: 'Tech@BC.co.za', email_verified: true },   // capitals: emails are compared in lower case
  unlisted: { uid: 'u-unl', email: 'newtech@bc.co.za', email_verified: true },
  stranger: { uid: 'u-str', email: 'someone@gmail.com', email_verified: true },
  unconf:   { uid: 'u-unc', email: 'tech@bc.co.za', email_verified: false },
};
const as = k => env.authenticatedContext(P[k].uid, { email: P[k].email, email_verified: P[k].email_verified }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-bc', firestore: { rules: RULES, host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'admins/bluecranesprojects@gmail.com'), { owner: true });
    await setDoc(doc(db, 'admins/office@bc.co.za'), { by: 'owner' });
    await setDoc(doc(db, 'settings/email'), { url: 'https://script.google.com/macros/s/X/exec', v: 2, fromName: 'Blue Cranes' });
    await setDoc(doc(db, 'settings/technicians'), { list: [{ id: 't1', name: 'Tech One', email: 'tech@bc.co.za', lmi: '123', sig: 'data:image/png;base64,xx' }], emails: ['tech@bc.co.za'] });
    await setDoc(doc(db, 'settings/other'), { x: 1 });
    await setDoc(doc(db, 'jobs/J1'), { tech: 'tech@bc.co.za', card: 'C1', status: 'new' });
    await setDoc(doc(db, 'jobs/J2'), { tech: 'newtech@bc.co.za', card: 'C2', status: 'new' });
    await setDoc(doc(db, 'users/u-tech/items/sheet-1'), { kind: 'sheet' });
  });
});

const read = (k, path) => getDoc(doc(k === 'anon' ? anon() : as(k), path));

test('email settings: admins and listed technicians can read', async () => {
  for (const k of ['owner', 'admin', 'tech']) await assertSucceeds(read(k, 'settings/email'));
});
test('email settings: technician not on the list, stranger, unconfirmed email, signed out cannot read', async () => {
  for (const k of ['unlisted', 'stranger', 'unconf', 'anon']) await assertFails(read(k, 'settings/email'));
});
test('technicians list (signatures, LMI): admins and listed technicians can read', async () => {
  for (const k of ['owner', 'admin', 'tech']) await assertSucceeds(read(k, 'settings/technicians'));
});
test('technicians list: nobody else can read', async () => {
  for (const k of ['unlisted', 'stranger', 'unconf', 'anon']) await assertFails(read(k, 'settings/technicians'));
});
test('other settings: admins only', async () => {
  await assertSucceeds(read('admin', 'settings/other'));
  await assertFails(read('tech', 'settings/other'));
});
test('only admins change settings – a technician cannot add himself or change the email address', async () => {
  await assertSucceeds(setDoc(doc(as('admin'), 'settings/email'), { url: 'https://script.google.com/macros/s/Y/exec', v: 2 }));
  await assertFails(setDoc(doc(as('tech'), 'settings/email'), { url: 'https://evil.example/' }));
  await assertFails(updateDoc(doc(as('unlisted'), 'settings/technicians'), { emails: ['tech@bc.co.za', 'newtech@bc.co.za'] }));
  await assertFails(updateDoc(doc(as('tech'), 'settings/technicians'), { emails: ['tech@bc.co.za', 'someone@gmail.com'] }));
});
test('being on the Technicians list does not give Admin', async () => {
  await assertFails(read('tech', 'users/u-owner'));
  await assertFails(read('tech', 'jobs/J2'));
  await assertFails(setDoc(doc(as('tech'), 'jobs/J9'), { tech: 'tech@bc.co.za' }));
  await assertFails(setDoc(doc(as('tech'), 'admins/tech@bc.co.za'), { by: 'me' }));
});
test('once the office adds a technician to the list, he can read the shared settings', async () => {
  await assertFails(read('unlisted', 'settings/email'));
  await setDoc(doc(as('admin'), 'settings/technicians'), { list: [{ id: 't1', email: 'tech@bc.co.za' }, { id: 't2', email: 'newtech@bc.co.za' }], emails: ['tech@bc.co.za', 'newtech@bc.co.za'] });
  await assertSucceeds(read('unlisted', 'settings/email'));
});
test('a removed technician loses access straight away', async () => {
  await setDoc(doc(as('admin'), 'settings/technicians'), { list: [], emails: [] });
  await assertFails(read('tech', 'settings/email'));
});
test('a list saved before the emails field existed: only admins can read it (Admin adds the field when opened)', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'settings/technicians'), { list: [{ id: 't1', email: 'tech@bc.co.za' }] }));
  await assertSucceeds(read('admin', 'settings/technicians'));
  await assertFails(read('tech', 'settings/technicians'));
});
// unchanged parts of the rules, checked so nothing else broke
test('unchanged: everyone keeps their own space; admins read it; others cannot', async () => {
  await assertSucceeds(read('tech', 'users/u-tech/items/sheet-1'));
  await assertSucceeds(setDoc(doc(as('stranger'), 'users/u-str/items/a'), { kind: 'sheet' }));
  await assertSucceeds(read('admin', 'users/u-tech/items/sheet-1'));
  await assertFails(read('stranger', 'users/u-tech/items/sheet-1'));
});
test('unchanged: technician reads and updates only the progress of his own job', async () => {
  await assertSucceeds(read('tech', 'jobs/J1'));
  await assertSucceeds(updateDoc(doc(as('tech'), 'jobs/J1'), { status: 'busy', updatedAt: 'x' }));
  await assertFails(updateDoc(doc(as('tech'), 'jobs/J1'), { card: 'C999' }));
  await assertFails(read('unconf', 'jobs/J1'));
});
test('unchanged: admins and the owner', async () => {
  await assertSucceeds(read('tech', 'admins/tech@bc.co.za'));          // "am I an admin?" check (not one: empty)
  await assertSucceeds(setDoc(doc(as('owner'), 'admins/new@bc.co.za'), { by: 'owner' }));
  await assertFails(setDoc(doc(as('admin'), 'admins/new2@bc.co.za'), { by: 'admin' }));
  await assertFails(setDoc(doc(as('owner'), 'admins/new3@bc.co.za'), { owner: true }));
  await assertFails(deleteDoc(doc(as('owner'), 'admins/bluecranesprojects@gmail.com')));
});
