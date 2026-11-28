// Blue Cranes Online – sends the client's reports after the job is signed off.        (script version 2)
// Runs in YOUR Google account, so the emails come from your Gmail address.
// No secret key: every request must carry the sender's Blue Cranes Online sign-in, which this script checks with Google.
// Only admins and Blue Cranes technicians may send. Every send is written to the sheet "Blue Cranes – email log" in your Google Drive.
const PROJECT = '@@PROJECT@@';      // Firebase project
const API_KEY = '@@APIKEY@@';       // Firebase web key (public – it only identifies the project)
const FROM_NAME = '@@FROM@@';       // set here, not by the app
const REPLY_TO = '@@REPLY@@';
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
    // 4. the same sign-off to the same address is sent once (a phone that lost signal and tries again) – unless the office presses "Send again"
    ref = d.ref ? 'sent:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d.ref + '|' + to)).slice(0, 32) : '';
    // 5. a limit per person per day
    // checked and reserved under a lock, so two requests at the same moment can't both pass; given back if Gmail fails
    const day = Utilities.formatDate(new Date(), 'Africa/Johannesburg', 'yyyy-MM-dd');
    ck = 'n:' + day + ':' + who;
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return done(d, who, false, 'busy – try again');
    try {
      if (ref && !d.resend && props.getProperty(ref)) return done(d, who, true, 'already sent – not sent twice', true);
      const n = Number(props.getProperty(ck) || 0);
      if (n >= PER_PERSON_PER_DAY) return done(d, who, false, 'daily limit reached for ' + who);
      props.setProperty(ck, String(n + 1));
      if (ref) props.setProperty(ref, String(Date.now()));
      reserved = true;
    } finally { lock.releaseLock(); }
    const opts = { attachments: files, name: FROM_NAME };
    if (d.html) opts.htmlBody = String(d.html);
    if (REPLY_TO) opts.replyTo = REPLY_TO;
    GmailApp.sendEmail(to, String(d.subject || 'Blue Cranes').slice(0, 200), String(d.text || ''), opts);
    reserved = false;
    tidy(props);
    return done(d, who, true, '', false, MailApp.getRemainingDailyQuota());
  } catch (err) {
    if (reserved) giveBack(props, ck, ref);
    return done(d, who, false, String(err && err.message || err));
  }
}

// Gmail did not send: the day counter and the "already sent" mark are given back, so a retry can go
function giveBack(props, ck, ref) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const n = Number(props.getProperty(ck) || 0); if (n > 0) props.setProperty(ck, String(n - 1));
    if (ref) props.deleteProperty(ref);
  } catch (e) { console.error('giveBack failed', e); }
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
function done(d, who, ok, msg, dup, left) {
  if (who || ok) try {   // not logged: requests with no valid sign-in (nobody can fill your log)
    const props = PropertiesService.getScriptProperties();
    let ss = null, id = props.getProperty('logSheet');
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
    if (!ss) { ss = SpreadsheetApp.create('Blue Cranes – email log'); ss.getSheets()[0].appendRow(['When', 'Sent by', 'To', 'Job', 'Subject', 'Files', 'Result', 'Again?']); props.setProperty('logSheet', ss.getId()); }
    ss.getSheets()[0].appendRow([new Date(), who || '?', String(d.to || ''), String(d.job || ''), String(d.subject || '').slice(0, 120), (d.files || []).length,
      ok ? (dup ? 'skipped – already sent' : 'sent') : 'refused: ' + msg, d.resend ? 'yes' : '']);
  } catch (e) {
    // the email itself is not affected; the problem shows in Apps Script → Executions and on the script's web address
    console.error('email log failed', e);
    try { PropertiesService.getScriptProperties().setProperty('logError', new Date().toISOString() + ' ' + String(e && e.message || e).slice(0, 300)); } catch (e2) {}
  }
  return reply(ok ? { ok: true, dup: !!dup, left: left } : { ok: false, error: msg });
}

// forget day counters and "already sent" marks after 30 days
function tidy(props) {
  const all = props.getProperties(), old = Date.now() - 30 * 864e5, day = Utilities.formatDate(new Date(Date.now() - 2 * 864e5), 'Africa/Johannesburg', 'yyyy-MM-dd');
  Object.keys(all).forEach(k => { if ((k.indexOf('sent:') === 0 && Number(all[k]) < old) || (k.indexOf('n:') === 0 && k.slice(2, 12) < day)) props.deleteProperty(k); });
}

function doGet() { return reply({ ok: true, service: 'Blue Cranes email', version: 2, logProblem: PropertiesService.getScriptProperties().getProperty('logError') || '' }); }
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
