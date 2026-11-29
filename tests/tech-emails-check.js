// Checks shared/tech-emails.js – the access field the Firebase rules read.  Run: node tests/tech-emails-check.js
const { techEmails, techAccessState } = require('../shared/tech-emails.js');
let fail = 0; const T = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + name + (ok ? '' : ' → got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want))); };
T('mixed case and spaces → trimmed lower case', techEmails([{ email: ' Tech@BC.co.za ' }]), ['tech@bc.co.za']);
T('repeats (also in other case) kept once', techEmails([{ email: 'tech@bc.co.za' }, { email: 'TECH@bc.co.za' }, { email: 'a@b.co' }]), ['a@b.co', 'tech@bc.co.za']);
T('empty, missing, null and broken emails left out', techEmails([{ email: '' }, {}, null, { email: null }, { email: 'not an email' }, { email: 'x@y' }]), []);
T('no list / not a list', [techEmails(undefined), techEmails({})], [[], []]);
T('no document → none', techAccessState(null).state, 'none');
T('old list without emails → missing', techAccessState({ list: [{ email: 'a@b.co' }] }).state, 'missing');
T('emails match the list → ok (order and case of the list do not matter)', techAccessState({ list: [{ email: 'B@b.co' }, { email: 'a@b.co' }], emails: ['a@b.co', 'b@b.co'] }).state, 'ok');
T('someone added to the list but not to emails → stale', techAccessState({ list: [{ email: 'a@b.co' }, { email: 'c@b.co' }], emails: ['a@b.co'] }).state, 'stale');
T('someone removed from the list but still in emails → stale', techAccessState({ list: [{ email: 'a@b.co' }], emails: ['a@b.co', 'gone@b.co'] }).state, 'stale');
T('emails saved in capitals → stale (the rules compare lower case)', techAccessState({ list: [{ email: 'A@b.co' }], emails: ['A@b.co'] }).state, 'stale');
T('empty list saved → ok with nobody authorised (Admin shows "No technician access prepared")', [techAccessState({ list: [], emails: [] }).state, techAccessState({ list: [], emails: [] }).want], ['ok', []]);
T('only paper-job technicians (no app emails) → ok with nobody authorised', techAccessState({ list: [{ name: 'Paper Piet' }], emails: [] }).want, []);
T('people without an app email are named', techAccessState({ list: [{ name: 'Paper Piet', email: '' }, { name: 'T', email: 't@b.co' }], emails: ['t@b.co'] }).noEmail, ['Paper Piet']);
console.log(fail ? 'RESULT: ' + fail + ' FAILED' : 'RESULT: all checks passed'); process.exitCode = fail ? 1 : 0;
