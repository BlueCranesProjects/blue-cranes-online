// Blue Cranes Online – sends the client's reports after the job is signed off.        (script version 3)
// Runs in YOUR Google account, so the emails come from your Gmail address.
// No secret key: every request must carry the sender's Blue Cranes Online sign-in, which this script checks with Google.
// Only admins and Blue Cranes technicians may send. Every send is written to the sheet "Blue Cranes – email log" in your Google Drive.
const PROJECT = '@@PROJECT@@';      // Firebase project
const API_KEY = '@@APIKEY@@';       // Firebase web key (public – it only identifies the project)
const FROM_NAME = '@@FROM@@';       // set here, not by the app
const REPLY_TO = '@@REPLY@@';
const COPY_TO = 'reports.bluecranes@gmail.com';   // the office gets a hidden copy (Bcc) of every client email
const MAX_FILES = 12, MAX_MB = 20, PER_PERSON_PER_DAY = 60;
const TYPES = { 'application/pdf': /\.pdf$/i, 'image/jpeg': /\.jpe?g$/i, 'image/png': /\.png$/i };
// what the first bytes of each kind of file must be (a renamed .exe is not a PDF)
const MAGIC = { 'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2D], 'image/jpeg': [0xFF, 0xD8, 0xFF], 'image/png': [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] };
const MAX_REQUEST = Math.ceil(MAX_MB * 1048576 * 4 / 3) + 2 * 1048576;   // 20 MB of files as base64, plus the text

function doPost(e) {
  let who = '', d = {}, ref = '', ck = '', reserved = false;
  const props = PropertiesService.getScriptProperties();
  try {
    // 0. too big: refused before anything is read
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > MAX_REQUEST) return done({}, '', false, 'request too large');
    d = JSON.parse(raw);
    // 1. who is asking – Google checks the sign-in
    const u = signedInUser(d.idToken);
    if (!u) return done(d, '', false, 'not signed in – update the app and sign in again');
    who = u.email;
    if (u.disabled) return done(d, who, false, 'account switched off');
    if (!u.verified) return done(d, who, false, 'email not confirmed');
    if (u.revoked) return done(d, who, false, 'signed out everywhere – sign in again');
    // 2. are they Blue Cranes staff?
    if (!isStaff(who, d.idToken, d.jobId)) return done(d, who, false, 'not allowed – ask the office to add you in Admin → Technicians');
    // 3. what is being sent
    const to = String(d.to || '').trim().toLowerCase();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) return done(d, who, false, 'bad email address');
    const list = d.files || [];
    if (list.length > MAX_FILES) return done(d, who, false, 'too many attachments');
    let size = 0;
    list.forEach(f => { size += String(f.data || '').length; });
    if (size * 3 / 4 > MAX_MB * 1048576) return done(d, who, false, 'attachments too large (over ' + MAX_MB + ' MB)');
    const files = list.map(f => {
      const type = String(f.type || ''), name = String(f.name || 'file').replace(/[\\\/:*?"<>|]/g, '_').slice(0, 120);
      if (!TYPES[type] || !TYPES[type].test(name)) throw new Error('attachment type not allowed: ' + name);
      const b = Utilities.base64Decode(String(f.data || ''));
      if (!MAGIC[type].every((m, i) => (b[i] & 0xFF) === m)) throw new Error('attachment is not a real ' + type.split('/')[1].toUpperCase() + ': ' + name);
      return Utilities.newBlob(b, type, name);
    });
    // 4. the same sign-off to the same address is sent once (a phone that lost signal and tries again).
    //    Each one has a state: pending (being sent now) → sent, failed (Gmail refused – may be tried again) or unknown (Gmail
    //    gave no clear answer – it may have gone, so it is NOT sent again on its own; the office checks the log and decides).
    //    resend: true = the office's "Send again" (always sends); 'unsure' = the office checked the log and sends an unknown one.
    ref = d.ref ? 'sent:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d.ref + '|' + to)).slice(0, 32) : '';
    const day = Utilities.formatDate(new Date(), 'Africa/Johannesburg', 'yyyy-MM-dd');
    ck = 'n:' + day + ':' + who;
    const me = Utilities.getUuid();
    // 5. checked and reserved under a lock, so two requests at the same moment can't both pass
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return done(d, who, false, 'busy – not sent, try again', false, null, { busy: true });
    try {
      const st = ref ? readState(props, ref) : null;
      if (st && st.s === 'pending' && Date.now() - st.t < PENDING_MS)
        return done(d, who, false, 'still being sent by another request – not sent again', false, null, { pending: true });
      if (st && st.s === 'pending') { st.s = 'unknown'; writeState(props, ref, st); }   // a send that never reported back
      if (st && st.s === 'sent' && d.resend !== true) return done(d, who, true, 'already sent – not sent twice', true);
      if (st && st.s === 'unknown' && !d.resend)
        return done(d, who, false, 'not sure the earlier try reached the client – check the sheet "Blue Cranes – email log", then send it from Admin', false, null, { unsure: true });
      const n = Number(props.getProperty(ck) || 0);
      if (n >= PER_PERSON_PER_DAY) return done(d, who, false, 'daily limit reached for ' + who);
      props.setProperty(ck, String(n + 1));
      if (ref) writeState(props, ref, { s: 'pending', t: Date.now(), id: me });
      reserved = true;
    } finally { lock.releaseLock(); }
    const opts = { attachments: files, name: FROM_NAME };
    if (d.html) opts.htmlBody = String(d.html);
    if (REPLY_TO) opts.replyTo = REPLY_TO;
    if (COPY_TO && String(to).toLowerCase().indexOf(COPY_TO) < 0) opts.bcc = COPY_TO;
    try {
      GmailApp.sendEmail(to, String(d.subject || 'Blue Cranes').slice(0, 200), String(d.text || ''), opts);
    } catch (err) {
      const msg = String(err && err.message || err);
      reserved = false;
      if (unclear(msg)) {   // it may have gone: keep the day's count, mark unknown, never report "sent"
        finish(props, ref, me, 'unknown', null);
        console.error('Gmail gave no clear answer', msg);
        return done(d, who, false, 'Gmail gave no clear answer – it may have been sent; check the email log before sending again', false, null, { unsure: true });
      }
      finish(props, ref, me, 'failed', ck);   // definitely not sent: the day's count is given back, a retry may go
      console.error('Gmail refused', msg);
      return done(d, who, false, 'Gmail did not send: ' + msg);
    }
    reserved = false;
    finish(props, ref, me, 'sent', null);
    tidy(props);
    return done(d, who, true, '', false, MailApp.getRemainingDailyQuota());
  } catch (err) {
    if (reserved) finish(props, ref, '', 'failed', ck);
    console.error('email request failed', err);
    return done(d, who, false, String(err && err.message || err));
  }
}

const PENDING_MS = 10 * 60 * 1000;   // a send still "pending" after 10 minutes never reported back – treated as unknown
// Gmail errors that do not say whether the email went (time-outs, server trouble)
function unclear(msg) { return /time ?out|timed out|deadline|backend error|server error|internal error|temporar|unavailable|try again later|connection|socket|network/i.test(msg); }
function readState(props, ref) {
  const v = props.getProperty(ref); if (!v) return null;
  try { const o = JSON.parse(v); if (o && o.s) return o; } catch (e) {}
  return { s: 'sent', t: Number(v) || 0 };
}
function writeState(props, ref, o) { props.setProperty(ref, JSON.stringify(o)); }
// record how the send ended (only if this request still owns it), and give the day's count back when it surely failed
function finish(props, ref, me, state, giveBackKey) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    if (ref) { const st = readState(props, ref); if (!me || !st || st.id === me) writeState(props, ref, { s: state, t: Date.now(), id: me }); }
    if (giveBackKey) { const n = Number(props.getProperty(giveBackKey) || 0); if (n > 0) props.setProperty(giveBackKey, String(n - 1)); }
  } catch (e) { console.error('could not record the email state', state, e); }
  finally { try { lock.releaseLock(); } catch (e) {} }
}

// Google says who this sign-in belongs to (an expired or made-up one is refused)
function signedInUser(idToken) {
  if (!idToken) return null;
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  const u = (JSON.parse(r.getContentText()).users || [])[0];
  if (!u || !u.email) return null;
  // signed out everywhere (password changed / sessions revoked) after this sign-in was issued
  let iat = 0;
  try { iat = Number(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(String(idToken).split('.')[1])).getDataAsString()).iat || 0); } catch (e) {}
  return { email: String(u.email).toLowerCase(), verified: !!u.emailVerified, disabled: !!u.disabled, revoked: !!(u.validSince && iat && iat < Number(u.validSince)) };
}

// staff = an admin, on the Technicians list in Admin, or has a job loaded by the office.
// Read from the app's own database WITH the person's sign-in, so the app's safety rules apply.
function isStaff(email, idToken, jobId) {
  const cache = CacheService.getScriptCache(), ck = 'staff:' + email;
  if (cache.get(ck) === '1') return true;
  const base = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
  const get = (path, body) => UrlFetchApp.fetch(base + path, body
    ? { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true }
    : { headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true });
  let ok = get('/admins/' + encodeURIComponent(email)).getResponseCode() === 200;
  if (!ok) {
    const t = get('/settings/technicians');
    if (t.getResponseCode() === 200) {
      const f = JSON.parse(t.getContentText()).fields || {};
      const vals = ((f.list || {}).arrayValue || {}).values || [];
      ok = vals.some(v => { const m = ((v.mapValue || {}).fields || {}).email; return m && String(m.stringValue || '').trim().toLowerCase() === email; });
    }
  }
  if (!ok && jobId) ok = get('/jobs/' + encodeURIComponent(jobId)).getResponseCode() === 200;
  if (!ok) {
    const q = get(':runQuery', { structuredQuery: { from: [{ collectionId: 'jobs' }], where: { fieldFilter: { field: { fieldPath: 'tech' }, op: 'EQUAL', value: { stringValue: email } } }, limit: 1 } });
    if (q.getResponseCode() === 200) ok = JSON.parse(q.getContentText()).some(x => x.document);
  }
  if (ok) cache.put(ck, '1', 600);   // remembered 10 minutes: someone removed from the list loses access within 10 minutes
  return ok;
}

// the email log in your Google Drive: when, who sent, to whom, which job, result
function done(d, who, ok, msg, dup, left, extra) {
  if (who || ok) try {   // not logged: requests with no valid sign-in (nobody can fill your log)
    const props = PropertiesService.getScriptProperties();
    let ss = null, id = props.getProperty('logSheet');
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
    if (!ss) { ss = SpreadsheetApp.create('Blue Cranes – email log'); ss.getSheets()[0].appendRow(['When', 'Sent by', 'To', 'Job', 'Subject', 'Files', 'Result', 'Again?']); props.setProperty('logSheet', ss.getId()); }
    ss.getSheets()[0].appendRow([new Date(), who || '?', String(d.to || ''), String(d.job || ''), String(d.subject || '').slice(0, 120), (d.files || []).length,
      ok ? (dup ? 'skipped – already sent' : 'sent') : (extra && extra.unsure ? 'UNCLEAR: ' : 'not sent: ') + msg, d.resend ? 'yes' : '']);
  } catch (e) {
    // the email itself is not affected; the details are only in Apps Script → Executions (never on the public web address)
    console.error('email log failed', e);
    try { PropertiesService.getScriptProperties().setProperty('logFailedAt', new Date().toISOString()); } catch (e2) {}
  }
  return reply(Object.assign(ok ? { ok: true, dup: !!dup, left: left } : { ok: false, error: msg }, extra || {}));
}

// forget day counters and "already sent" marks after 30 days
function tidy(props) {
  const all = props.getProperties(), old = Date.now() - 30 * 864e5, day = Utilities.formatDate(new Date(Date.now() - 2 * 864e5), 'Africa/Johannesburg', 'yyyy-MM-dd');
  Object.keys(all).forEach(k => { if ((k.indexOf('sent:') === 0 && stateTime(all[k]) < old) || (k.indexOf('n:') === 0 && k.slice(2, 12) < day)) props.deleteProperty(k); });
}

// public: only says the service is there and which version (no error details – those are in Apps Script → Executions)
function stateTime(v) { try { const o = JSON.parse(v); return Number(o && o.t != null ? o.t : o) || 0; } catch (e) { return Number(v) || 0; } }

function doGet() { return reply({ ok: true, service: 'Blue Cranes email', version: 3 }); }
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
