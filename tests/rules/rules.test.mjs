// Checks firestore.rules in the Firebase emulator: who can read and change what.
// Run (needs Java): npx firebase emulators:exec --only firestore --project demo-bc "node --test tests/rules/"
// Runs on GitHub automatically when firestore.rules or these tests change (.github/workflows/rules-test.yml).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { createRequire } from 'node:module';
const { techEmails } = createRequire(import.meta.url)('../../shared/tech-emails.js');   // the same code Admin uses to build the access field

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
// ---- migration of a list saved before the emails field existed
const OLD = [{ id: 't1', name: 'Tech One', email: ' Tech@BC.co.za ' }, { id: 't1b', name: 'Tech One again', email: 'tech@bc.co.za' }, { id: 't3', name: 'Paper Piet', email: '' }, { id: 't4', name: 'No field' }];
const oldList = () => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'settings/technicians'), { list: OLD }));
test('old list without emails: technicians are refused, admins can still read it', async () => {
  await oldList();
  await assertSucceeds(read('admin', 'settings/technicians'));
  await assertFails(read('tech', 'settings/technicians'));
  await assertFails(read('tech', 'settings/email'));
});
test('migration by an admin (Admin\'s techEmails) → the technician gets access', async () => {
  await oldList();
  const d = (await getDoc(doc(as('admin'), 'settings/technicians'))).data();
  await assertSucceeds(setDoc(doc(as('admin'), 'settings/technicians'), { ...d, emails: techEmails(d.list) }));
  const back = (await getDoc(doc(as('admin'), 'settings/technicians'))).data();          // Admin reads it back to confirm
  assert.deepEqual(back.emails, ['tech@bc.co.za']);
  await assertSucceeds(read('tech', 'settings/technicians'));                            // token email has capitals: Tech@BC.co.za
  await assertSucceeds(read('tech', 'settings/email'));
});
test('failed migration (not an admin) changes nothing and gives no access', async () => {
  await oldList();
  await assertFails(setDoc(doc(as('tech'), 'settings/technicians'), { list: OLD, emails: techEmails(OLD) }));
  await assertFails(setDoc(doc(as('unlisted'), 'settings/technicians'), { list: OLD, emails: ['newtech@bc.co.za'] }));
  await assertFails(setDoc(doc(as('stranger'), 'settings/technicians'), { list: [], emails: ['someone@gmail.com'] }));
  let d; await env.withSecurityRulesDisabled(async c => { d = (await getDoc(doc(c.firestore(), 'settings/technicians'))).data(); });
  assert.equal(d.emails, undefined);
  assert.equal(d.list.length, OLD.length);
  await assertFails(read('tech', 'settings/email'));
});
test('empty and duplicate emails, mixed case: one lower-case entry, blanks give nobody access', async () => {
  const list = [{ email: 'TECH@bc.co.za' }, { email: 'tech@BC.co.za ' }, { email: '' }, {}];
  assert.deepEqual(techEmails(list), ['tech@bc.co.za']);
  await setDoc(doc(as('admin'), 'settings/technicians'), { list, emails: techEmails(list) });
  await assertSucceeds(read('tech', 'settings/email'));
  await assertFails(read('unconf', 'settings/email'));                                   // same email, not confirmed
  await assertFails(read('stranger', 'settings/email'));
});
test('emails stored in capitals do not match (why Admin always saves lower case)', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'settings/technicians'), { list: [{ email: 'TECH@BC.CO.ZA' }], emails: ['TECH@BC.CO.ZA'] }));
  await assertFails(read('tech', 'settings/email'));
});
test('list with nobody authorised (empty, or paper-job technicians only): only admins can read', async () => {
  for (const list of [[], [{ name: 'Paper Piet', email: '' }]]) {
    await setDoc(doc(as('admin'), 'settings/technicians'), { list, emails: techEmails(list) });
    assert.deepEqual(techEmails(list), []);
    await assertSucceeds(read('admin', 'settings/email'));
    await assertFails(read('tech', 'settings/email'));
    await assertFails(read('tech', 'settings/technicians'));
  }
});
test('no technicians document at all: only admins can read the email settings', async () => {
  await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), 'settings/technicians')));
  await assertSucceeds(read('admin', 'settings/email'));
  await assertFails(read('tech', 'settings/email'));
});
test('app user who is not on the list: own space works, shared settings refused', async () => {
  await assertSucceeds(setDoc(doc(as('unlisted'), 'users/u-unl/items/sheet-1'), { kind: 'sheet' }));
  await assertSucceeds(read('unlisted', 'users/u-unl/items/sheet-1'));
  await assertSucceeds(read('unlisted', 'jobs/J2'));                                     // a job the office loaded for them still works
  await assertFails(read('unlisted', 'settings/email'));
  await assertFails(read('unlisted', 'settings/technicians'));
});
test('removed from the list: access to both settings ends, own data stays', async () => {
  await assertSucceeds(read('tech', 'settings/technicians'));
  const list = [{ id: 't9', email: 'someone.else@bc.co.za' }];
  await setDoc(doc(as('admin'), 'settings/technicians'), { list, emails: techEmails(list) });
  await assertFails(read('tech', 'settings/email'));
  await assertFails(read('tech', 'settings/technicians'));
  await assertSucceeds(read('tech', 'users/u-tech/items/sheet-1'));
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
  await assertSucceeds(updateDoc(doc(as('tech'), 'jobs/J1'), { cont: true, parts: ['2026-12-01'] }));   // multi-day job: paused, days worked
  await assertFails(updateDoc(doc(as('tech'), 'jobs/J1'), { days: 9 }));                                 // only the office plans the days
  await assertFails(read('unconf', 'jobs/J1'));
});
test('unchanged: admins and the owner', async () => {
  await assertSucceeds(read('tech', 'admins/tech@bc.co.za'));          // "am I an admin?" check (not one: empty)
  await assertSucceeds(setDoc(doc(as('owner'), 'admins/new@bc.co.za'), { by: 'owner' }));
  await assertFails(setDoc(doc(as('admin'), 'admins/new2@bc.co.za'), { by: 'admin' }));
  await assertFails(setDoc(doc(as('owner'), 'admins/new3@bc.co.za'), { owner: true }));
  await assertFails(deleteDoc(doc(as('owner'), 'admins/bluecranesprojects@gmail.com')));
});

// ---- the office's shared work (paper jobs, paper understudies, last backup): every admin, nobody else
test('office: every admin reads and changes the same paper job', async () => {
  await assertSucceeds(setDoc(doc(as('admin'), 'office/eq-paper-P1'), { kind: 'paper', id: 'paper-P1', rows: [] }));
  await assertSucceeds(read('owner', 'office/eq-paper-P1'));
  await assertSucceeds(setDoc(doc(as('owner'), 'office/eq-paper-P1'), { kind: 'paper', id: 'paper-P1', rows: [{ id: 'r1' }] }));
  await assertSucceeds(setDoc(doc(as('owner'), 'office/paper-deleted'), { ids: { 'eq-paper-X': 1 } }, { merge: true }));
  await assertSucceeds(deleteDoc(doc(as('admin'), 'office/eq-paper-P1')));
});
test('office: technicians (listed or not), strangers and signed-out users cannot read or change it', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'office/eq-paper-P2'), { kind: 'paper' }));
  for (const k of ['tech', 'unlisted', 'stranger', 'unconf', 'anon']) await assertFails(read(k, 'office/eq-paper-P2'));
  for (const k of ['tech', 'unlisted', 'stranger', 'unconf']) {
    await assertFails(setDoc(doc(as(k), 'office/eq-paper-P2'), { kind: 'paper', rows: [] }));
    await assertFails(deleteDoc(doc(as(k), 'office/eq-paper-P2')));
  }
});
test('office: a deleted paper job can never be written again (a save waiting offline is refused)', async () => {
  await setDoc(doc(as('admin'), 'office/eq-paper-P7'), { kind: 'paper', id: 'paper-P7', rows: [] });
  // deleted by an admin: the id goes on the deleted list and the document goes, in one batch
  const db = as('owner'); const { writeBatch } = await import('firebase/firestore'); const b = writeBatch(db);
  b.set(doc(db, 'office/paper-deleted'), { ids: { 'eq-paper-P7': 1 } }, { merge: true }); b.delete(doc(db, 'office/eq-paper-P7')); await assertSucceeds(b.commit());
  await assertFails(setDoc(doc(as('admin'), 'office/eq-paper-P7'), { kind: 'paper', id: 'paper-P7', rows: [{ id: 'late' }] }));   // the other admin's late save
  await assertFails(setDoc(doc(as('owner'), 'office/eq-paper-P7'), { kind: 'paper', id: 'paper-P7', rows: [] }));
  await assertSucceeds(setDoc(doc(as('admin'), 'office/eq-paper-P8'), { kind: 'paper', id: 'paper-P8', rows: [] }));            // other paper jobs still fine
  await assertSucceeds(setDoc(doc(as('admin'), 'office/backup'), { kind: 'backup', at: 1 }));
  await assertSucceeds(setDoc(doc(as('admin'), 'office/paper-ut'), { kind: 'paperut', map: {} }));
});
test('client inventories register: admins and listed technicians can read it', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'register/c-SPIER-1'), { kind: 'register', key: 'SPIER', items: [] }); });
  for (const k of ['owner', 'admin', 'tech']) await assertSucceeds(read(k, 'register/c-SPIER-1'));
  for (const k of ['unlisted', 'stranger', 'unconf', 'anon']) await assertFails(read(k, 'register/c-SPIER-1'));
});
test('client inventories register: only admins change it – technicians read only', async () => {
  await assertSucceeds(setDoc(doc(as('admin'), 'register/c-NEW-1'), { kind: 'register', key: 'NEW', items: [] }));
  await assertSucceeds(deleteDoc(doc(as('owner'), 'register/c-NEW-1')));
  for (const k of ['tech', 'unlisted', 'stranger', 'unconf']) await assertFails(setDoc(doc(as(k), 'register/c-X-1'), { kind: 'register', key: 'X', items: [] }));
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'register/c-SPIER-1'), { kind: 'register', key: 'SPIER', items: [] }); });
  await assertFails(deleteDoc(doc(as('tech'), 'register/c-SPIER-1')));
});
