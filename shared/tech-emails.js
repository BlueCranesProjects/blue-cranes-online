// The Technicians list's access field (settings/technicians.emails): the list's app emails, trimmed, lower case, no blanks, no repeats.
// The Firebase rules let a technician read the shared settings only when their sign-in email is in this field (see firestore.rules).
// Used by Admin (and by the tests in Node).
(function (g) {
  const norm = v => String(v == null ? '' : v).trim().toLowerCase();
  const ok = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const techEmails = list => [...new Set((Array.isArray(list) ? list : []).map(t => norm(t && t.email)).filter(ok))].sort();
  // is the saved document ready for the rules? state: 'ok' | 'none' (no list yet) | 'missing' (old list, no emails field) | 'stale' (emails differ from the list)
  const techAccessState = doc => {
    const list = doc && Array.isArray(doc.list) ? doc.list : null;
    if (!list) return { state: 'none', want: [], have: [], noEmail: [] };
    const want = techEmails(list), have = Array.isArray(doc.emails) ? doc.emails.slice().sort() : null;
    const noEmail = list.filter(t => !ok(norm(t && t.email))).map(t => (t && t.name) || '?');
    if (!have) return { state: 'missing', want, have: [], noEmail };
    return { state: JSON.stringify(have) === JSON.stringify(want) ? 'ok' : 'stale', want, have, noEmail };
  };
  g.BCTech = { techEmails, techAccessState };
  if (typeof module !== 'undefined' && module.exports) module.exports = { techEmails, techAccessState };
})(typeof window !== 'undefined' ? window : globalThis);
