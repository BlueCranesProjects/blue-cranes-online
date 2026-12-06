// Blue Cranes Online – Admin → Settings → Data backup (Stage 1, build step 1) and the "Open backup file" page.
//  · Backup encryption: the owner's one-time setup (password, 24-word recovery code, printed sheet, 4-word check,
//    a test file opened with the password and then the recovery code after reloads, a wrong password refused).
//    Nothing is written to Firestore: the locked key file is kept on this computer and downloaded for
//    "Blue Cranes backups/Keys/". Other admin computers load that key file.
//  · Download data backup: the complete, read-only backup (backup-export.js), encrypted, with its summary file.
//  · Check a backup file: opens a backup with the password or the recovery code and checks everything (backup-check.js).
(function (G) {
  'use strict';
  const KEY = 'BlueCranesBackupKey', SETUP = 'BlueCranesBackupSetup', LAST = 'BlueCranesLastDataBackup';   // names outside the bco-/bc- prefixes: a change of user on this computer must not clear them
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const ss = { get: k => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del: k => { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const nice = iso => { try { return new Date(iso).toLocaleString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } };
  const save = (bytes, name, type) => { const url = URL.createObjectURL(new Blob([bytes], { type: type || 'application/octet-stream' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  const keyFile = () => ls.get(KEY);
  let ctx = null, root = null, mem = null;   // mem: the recovery words while the sheet is printed – only in memory, never stored

  // ---------------- shared bits ----------------
  function wordBoxes(id) {
    return `<div class="bkwords" id="${id}">${Array.from({ length: 24 }, (_, i) => `<label><span>${i + 1}</span><input data-w="${i}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Word ${i + 1}"></label>`).join('')}</div>`;
  }
  function wireWords(box) {
    const ins = [...box.querySelectorAll('input[data-w]')];
    ins.forEach((inp, i) => {
      inp.addEventListener('input', () => { const v = inp.value;
        if (/\s/.test(v.trim())) { const parts = v.trim().split(/\s+/); parts.forEach((w, k) => { if (ins[i + k]) ins[i + k].value = w; }); (ins[Math.min(23, i + parts.length)] || inp).focus(); return; }
        try { const w = G.BCCrypto.completeWord(v); if (w && w !== v.trim().toLowerCase()) { inp.value = w; if (ins[i + 1]) ins[i + 1].focus(); } } catch (e) {} });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && ins[i + 1]) { e.preventDefault(); ins[i + 1].focus(); } }); });
    return () => ins.map(x => x.value);
  }
  // the server's time (read-only Firestore read time) when it can be read; otherwise this computer's clock, marked as such
  const now = async () => { try { if (G.Cloud && G.Cloud.serverTime) return { at: await G.Cloud.serverTime(), src: 'server' }; } catch (e) {} return { at: new Date().toISOString(), src: 'computer clock' }; };
  const msg = (el, t, bad) => { if (el) { el.textContent = t; el.style.color = bad ? 'var(--bad, #b3261e)' : 'var(--ok, #15703a)'; } };

  // ---------------- the recovery sheet (printed straight to the printer; never saved as a file) ----------------
  function printSheet(words, kid) {
    const cols = [0, 8, 16].map(s => words.slice(s, s + 8).map((w, k) => `<tr><td class="n">${s + k + 1}</td><td class="w">${esc(w)}</td></tr>`).join(''));
    const one = `<section><h1>Blue Cranes – Backup recovery sheet</h1>
      <p class="m">Key ID <b>${esc(kid)}</b> · made ${esc(new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }))}</p>
      <div class="g">${cols.map(c => `<table>${c}</table>`).join('')}</div>
      <h2>To open a backup with this sheet</h2>
      <ol><li>On any computer, open the "Open backup file" page (Blue Cranes backups/Tools on Google Drive, or Admin → Settings → Data backup → Check a backup file).</li>
      <li>Choose the backup file(s) and the key file <b>backup-key-${esc(kid)}.json</b> (Blue Cranes backups/Keys).</li>
      <li>Choose <b>Recovery code</b> and type these 24 words in order.</li></ol>
      <p class="w2">Keep this sheet in a sealed envelope, signed across the seal: one in the office safe, one at the owner's home. Never photograph, scan, email or WhatsApp it, or save it in Google Drive. Anyone with this sheet can open the backups. The password is not on this sheet.</p></section>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Backup recovery sheet</title><style>
      body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#111} section{padding:18mm 16mm;page-break-after:always} section:last-child{page-break-after:auto}
      h1{font-size:22px;color:#1B2F6E;margin:0 0 4px} h2{font-size:15px;color:#1B2F6E;margin:18px 0 6px} .m{margin:0 0 14px;font-size:13px}
      .g{display:flex;gap:18px} table{border-collapse:collapse;flex:1} td{border:1px solid #888;padding:7px 8px;font-size:17px} td.n{width:28px;text-align:right;color:#555;font-size:13px} td.w{font-weight:700;letter-spacing:.5px}
      ol{font-size:13px;line-height:1.5;padding-left:18px} .w2{font-size:12.5px;border:2px solid #C62828;padding:8px 10px;margin-top:14px}</style></head><body>${one}${one}</body></html>`;
    const w = G.open('', '_blank', 'width=900,height=1000'); if (!w) return false;
    w.document.open(); w.document.write(html); w.document.close(); w.focus();
    // after printing, the words are cleared from the print window too, and it is closed
    setTimeout(() => { try { w.print(); } catch (e) {} try { w.document.body.innerHTML = ''; } catch (e) {} setTimeout(() => { try { w.close(); } catch (e) {} }, 300); }, 300);
    return true;
  }

  // ---------------- views ----------------
  function vStatus() {
    const kf = keyFile(), st = ss.get(SETUP);
    const ready = kf && kf.tested && kf.tested.pw && kf.tested.rc;
    return `<section class="card wide" id="bkKey"><h2>Backup encryption</h2>
      ${ready ? `<p><b style="color:var(--ok)">✓ Ready</b> · key <b>${esc(kf.keyId)}</b> · tested ${esc(nice(kf.tested.at))} by ${esc(kf.tested.by || '–')}</p>
        <p class="hint">Every backup made on this computer is locked with this key. Only the owner's password or the printed recovery code can open it. The key file holds no password and no recovery words.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary" id="bkKeyDl" style="width:auto">⬇ Key file again (for Blue Cranes backups/Keys)</button>
        <label class="btn secondary" style="width:auto">Load another key file<input type="file" id="bkKeyLoad" accept=".json,application/json" hidden></label></div>`
      : `<p><b style="color:var(--bad)">Not set up on this computer.</b></p>
        <p class="hint">${ctx.owner ? 'Set it up once (about 20 minutes, alone, with the printer ready). On other admin computers, load the key file from Blue Cranes backups/Keys instead.' : 'Ask the owner to set up backup encryption, then load the key file from Blue Cranes backups/Keys here.'}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">${ctx.owner && !st ? '<button class="btn primary" id="bkSetup" style="width:auto">Set up backup encryption</button>' : ''}
        <label class="btn secondary" style="width:auto">Load the key file<input type="file" id="bkKeyLoad" accept=".json,application/json" hidden></label></div>`}
      <p class="hint" id="bkKeyMsg"></p>
      ${st ? vSetup(st) : ''}</section>`;
  }
  function vSetup(st) {
    const head = n => `<div class="bkstep"><b>Step ${n} of 5</b> · <button class="x" id="bkCancel">Cancel setup</button></div>`;
    if (st.stage === 'pw') return `<div class="bkbox">${head(1)}<h3>Choose the backup password</h3>
      <p class="hint">At least 16 characters. Four or more unrelated words work well. Not "Blue Cranes", not your name, no repeated pattern. You will need it for every restore and check – keep it in your head or your own password manager, never on the recovery sheet.</p>
      <div class="field"><label for="bkPw1">Password</label><input type="password" id="bkPw1" autocomplete="new-password"></div>
      <div class="field"><label for="bkPw2">Type it again</label><input type="password" id="bkPw2" autocomplete="new-password"></div>
      <button class="btn primary" id="bkMake" style="width:auto">Create the key and the recovery code</button><p class="hint" id="bkSetMsg"></p></div>`;
    // the 24 words are on the screen only until the sheet is printed (or written by hand); after that they are removed from the
    // page and kept only in this page's memory for the 4-word check (step 3). "Print again" prints from memory without showing them.
    if (st.stage === 'print') return `<div class="bkbox">${head(2)}<h3>Print the recovery sheet</h3>
      ${!mem ? '<p class="warn">The page was reloaded before the sheet was checked, so the words are gone (they are never stored). Cancel and start the setup again.</p>'
      : !st.printed ? `<p class="hint">Key ID <b>${esc(st.kf.keyId)}</b>. These 24 words are shown <b>once</b> and disappear from this screen as soon as the sheet is printed. Print two copies straight to the printer – choose the printer, never "Save as PDF".</p>
      <ol class="bkshow" id="bkWordsShown">${mem.map(w => `<li>${esc(w)}</li>`).join('')}</ol>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" id="bkPrint" style="width:auto">🖨 Print the recovery sheet (2 copies)</button><button class="btn secondary" id="bkHand" style="width:auto">Printing failed – I wrote the 24 words by hand, twice</button></div>`
      : `<p id="bkWordsGone"><b style="color:var(--ok,#15703a)">✓ ${st.byHand && !st.reprinted ? 'Written by hand.' : 'Sent to the printer.'}</b> The 24 words have been removed from this screen. They are kept only in this page's memory for the check in the next step, and are never saved.</p>
      ${st.needReprint ? '<p class="warn">A word on the sheet was wrong. Print it again, shred the bad copy, then check again.</p>' : `<p class="hint">Check that both copies printed clearly${st.byHand && !st.reprinted ? ' (both hand-written copies)' : ''}. If a copy did not print properly, use Print again and shred the bad copy.</p>`}
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary" id="bkPrintAgain" style="width:auto">🖨 Print again (2 copies)</button>
      <button class="btn navy" id="bkToCheck" style="width:auto" ${st.needReprint ? 'disabled' : ''}>Next: check the printed sheet</button></div>`}</div>`;
    if (st.stage === 'confirm') return `<div class="bkbox">${head(3)}<h3>Check the printed sheet</h3><p class="hint">Type these words from the <b>paper</b> (the words are no longer on the screen).</p>
      ${st.ask.map(n => `<div class="field"><label for="bkAsk${n}">Word ${n + 1}</label><input id="bkAsk${n}" data-ask="${n}" autocomplete="off" autocapitalize="none" spellcheck="false"></div>`).join('')}
      <button class="btn primary" id="bkAskGo" style="width:auto">Check</button><p class="hint" id="bkSetMsg"></p></div>`;
    if (st.stage === 'testpw') return `<div class="bkbox">${head(4)}<h3>Test 1: open the test file with the password</h3><p class="hint">The page was reloaded, so nothing is left in its memory. Type the password.</p>
      <div class="field"><label for="bkTpw">Password</label><input type="password" id="bkTpw" autocomplete="off"></div><button class="btn primary" id="bkTpwGo" style="width:auto">Open the test file</button><p class="hint" id="bkSetMsg"></p></div>`;
    if (st.stage === 'testrc') return `<div class="bkbox">${head(4)}<h3>Test 2: open the test file with the recovery code</h3><p class="hint">The page was reloaded again. Type the 24 words from the paper (the first 4 letters of a word are enough).</p>
      ${wordBoxes('bkTrc')}<button class="btn primary" id="bkTrcGo" style="width:auto">Open the test file</button><p class="hint" id="bkSetMsg"></p></div>`;
    if (st.stage === 'testwrong') return `<div class="bkbox">${head(5)}<h3>Test 3: a wrong password must be refused</h3><p class="hint">Type a wrong password once.</p>
      <div class="field"><label for="bkTw">A wrong password</label><input type="password" id="bkTw" autocomplete="off"></div><button class="btn primary" id="bkTwGo" style="width:auto">Try it</button><p class="hint" id="bkSetMsg"></p></div>`;
    return '';
  }
  function vBackup() {
    const kf = keyFile(), ready = kf && kf.tested && kf.tested.pw && kf.tested.rc, last = ls.get(LAST);
    return `<section class="card wide" id="bkRun"><h2>Download data backup</h2>
      <p class="hint">A complete copy of every record on the server – jobs, paper jobs, settings, client inventories, admins, people, and every technician's time sheets, inventories, reports, photos and signatures – locked with the backup key. <b>Read-only: it changes nothing.</b> It reads everything at least twice, until two complete reads match (a stable two-pass export – not a point-in-time snapshot; the summary lists its limits). Then copy the file(s) and the summary into Blue Cranes backups on Google Drive and check them from another device.</p>
      ${last ? `<p class="hint">Last data backup on this computer: <b>${esc(nice(last.at))}</b> – ${esc(last.status)}, ${esc(last.files)} file(s).</p>` : ''}
      <button class="btn primary" id="bkGo" style="width:auto" ${ready ? '' : 'disabled'}>⬇ Download data backup</button>
      ${ready ? '' : '<p class="hint">Set up or load the backup key first.</p>'}
      <div id="bkProg" class="hint"></div><div id="bkOut"></div></section>`;
  }
  function vCheck() {
    return `<section class="card wide" id="bkCheck"><h2>Check a backup file</h2>
      <p class="hint">Opens a backup with the password or the recovery code and checks every file, record and photo. Nothing is written anywhere. For the Stage 1 Drive check, use a file downloaded from drive.google.com on a <b>different</b> device.</p>
      <div class="field"><label for="ckFiles">Backup file(s) – all parts – and the summary .txt</label><input type="file" id="ckFiles" multiple accept=".bcbackup,.txt"></div>
      <div class="field"><label for="ckKey">Key file <span class="hint">(not needed on a computer where the key is set up)</span></label><input type="file" id="ckKey" accept=".json,application/json"></div>
      <div class="row" style="gap:14px"><label><input type="radio" name="ckHow" value="pw" checked> Password</label><label><input type="radio" name="ckHow" value="rc"> Recovery code</label></div>
      <div class="field" id="ckPwBox"><label for="ckPw">Password</label><input type="password" id="ckPw" autocomplete="off"></div>
      <div id="ckRcBox" style="display:none">${wordBoxes('ckRc')}</div>
      <button class="btn navy" id="ckGo" style="width:auto">Check</button><div id="ckProg" class="hint"></div><div id="ckOut"></div>
      ${ctx.mode === 'tools' ? '' : '<p class="hint" style="margin-top:8px;border-top:1px solid #E1E6EE;padding-top:10px"><button class="btn secondary" id="bkTools" style="width:auto">⬇ "Open backup file" page</button><br>One file for Blue Cranes backups/Tools on Google Drive: it opens and checks backups on any computer, even without the internet.</p>'}</section>`;
  }
  const STYLE = `<style>.bkwords{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}.bkwords label{display:flex;align-items:center;gap:6px}.bkwords span{width:22px;text-align:right;color:var(--muted,#566070);font-size:12px}.bkwords input{flex:1;min-width:0;height:38px;border:1.5px solid var(--field,#AEB8C7);border-radius:8px;padding:0 8px;font-size:15px}
    .bkbox{border:2px solid var(--navy,#21457F);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px} .bkstep{display:flex;justify-content:space-between;align-items:center} .bkshow{columns:3;font-size:18px;font-weight:700;letter-spacing:.5px;line-height:1.7;padding-left:30px}
    .bkres{border-radius:10px;padding:10px 12px;font-size:13.5px;line-height:1.5} .bkres.ok{background:#E7F5EC;border:1px solid #15703a} .bkres.no{background:#FDECEA;border:1px solid #b3261e} .bkres.wa{background:#FFF8E1;border:1px solid #B7791F} .bkres div.w{font-weight:700;color:#7A4B00} .bkres div{margin:2px 0}
    @media (max-width:600px){.bkshow{columns:2}}</style>`;
  function render() { root.innerHTML = STYLE + (ctx.mode === 'tools' ? vCheck() : vStatus() + vBackup() + vCheck()); wire(); }

  // ---------------- actions ----------------
  function wire() {
    const $ = id => root.querySelector('#' + id);
    const keyLoad = $('bkKeyLoad'); if (keyLoad) keyLoad.onchange = async () => { const f = keyLoad.files[0]; if (!f) return;
      try { const kf = JSON.parse(await f.text()); G.BCCrypto.checkKeyFile(kf); if (!(kf.tested && kf.tested.pw && kf.tested.rc)) throw new Error('This key file was never tested with the password and the recovery code');
        await G.BCCrypto.importPub(G.BCCrypto.util.unb64(kf.pub)); ls.set(KEY, kf); render(); msg(root.querySelector('#bkKeyMsg'), 'Key ' + kf.keyId + ' loaded on this computer.'); }
      catch (e) { msg($('bkKeyMsg'), e.message || 'Not a key file', true); } };
    const kdl = $('bkKeyDl'); if (kdl) kdl.onclick = () => { const kf = keyFile(); save(new TextEncoder().encode(JSON.stringify(kf, null, 1)), 'backup-key-' + kf.keyId + '.json', 'application/json'); };
    const setup = $('bkSetup'); if (setup) setup.onclick = () => { if (keyFile() && !confirm('A key is already set up on this computer. A new key pair needs a new recovery sheet. Continue?')) return; ss.set(SETUP, { stage: 'pw' }); render(); };
    const cancel = $('bkCancel'); if (cancel) cancel.onclick = () => { if (!confirm('Cancel the setup? Nothing has been saved.')) return; mem = null; ss.del(SETUP); render(); };
    const st = ss.get(SETUP), setMsg = t => msg(root.querySelector('#bkSetMsg'), t, true);
    // step 1: password -> key pair, recovery code, locked key file
    const make = $('bkMake'); if (make) make.onclick = async () => { const a = $('bkPw1').value, b = $('bkPw2').value;
      if (a !== b) return setMsg('The two passwords are not the same');
      try { G.BCCrypto.checkPassword(a, ctx.name); } catch (e) { return setMsg(e.message); }
      make.disabled = true; make.textContent = 'Making the key… (a few seconds)';
      try { const ent = G.BCCrypto.util.rnd(32), words = await G.BCCrypto.wordsFromEntropy(ent), kf = await G.BCCrypto.makeKeyFile(a, ent, { ownerName: ctx.name });
        mem = words; ss.set(SETUP, { stage: 'print', kf }); render(); }
      catch (e) { make.disabled = false; make.textContent = 'Create the key and the recovery code'; setMsg(e.message); } };
    // step 2: print
    const pr = $('bkPrint'); if (pr) pr.onclick = () => { if (!printSheet(mem, st.kf.keyId)) return alert('The browser blocked the print window – allow pop-ups for this page and try again.'); ss.set(SETUP, Object.assign(st, { printed: true })); render(); };
    const again = $('bkPrintAgain'); if (again) again.onclick = () => { if (!printSheet(mem, st.kf.keyId)) return alert('The browser blocked the print window – allow pop-ups for this page and try again.'); ss.set(SETUP, Object.assign(st, { needReprint: false, reprinted: true })); render(); };
    const hand = $('bkHand'); if (hand) hand.onclick = () => { if (!confirm('Have you written all 24 words by hand, twice, and checked them? They disappear from the screen now.')) return; ss.set(SETUP, Object.assign(st, { printed: true, byHand: true })); render(); };
    const toCheck = $('bkToCheck'); if (toCheck) toCheck.onclick = () => { const ask = []; while (ask.length < 4) { const n = Math.floor(Math.random() * 24); if (!ask.includes(n)) ask.push(n); } ask.sort((x, y) => x - y); ss.set(SETUP, Object.assign(st, { stage: 'confirm', ask })); render(); };
    // step 3: 4 words from the paper -> the test file, then a reload
    const askGo = $('bkAskGo'); if (askGo) askGo.onclick = async () => {
      if (!mem) return setMsg('The page was reloaded, so the words are gone. Cancel and start again.');
      const wrong = st.ask.filter(n => G.BCCrypto.normaliseWord(root.querySelector('[data-ask="' + n + '"]').value) !== mem[n]);
      if (wrong.length) { ss.set(SETUP, Object.assign(st, { stage: 'print', printed: true, needReprint: true })); render(); return msg(root.querySelector('#bkKeyMsg'), 'Word ' + (wrong[0] + 1) + ' on the sheet is wrong. Print the sheet again and shred the bad copy.', true); }
      const sample = new TextEncoder().encode(JSON.stringify({ test: 'Blue Cranes backup key test', keyId: st.kf.keyId, made: new Date().toISOString() }));
      const test = G.BCCrypto.util.b64(await G.BCCrypto.encryptFile(sample, st.kf));
      mem = null; ss.set(SETUP, { stage: 'testpw', kf: st.kf, test, byHand: !!st.byHand }); location.reload(); };
    // step 4: open the test file with the password, reload, then with the recovery code
    const openTest = async (priv) => JSON.parse(new TextDecoder().decode(await G.BCCrypto.openFile(G.BCCrypto.util.unb64(st.test), priv)));
    const tpw = $('bkTpwGo'); if (tpw) tpw.onclick = async () => { tpw.disabled = true;
      try { const t = await openTest(await G.BCCrypto.unlockWithPassword(st.kf, $('bkTpw').value)); if (t.keyId !== st.kf.keyId) throw new Error('Test file mismatch');
        ss.set(SETUP, Object.assign(st, { stage: 'testrc', pwOk: (await now()).at })); location.reload(); }
      catch (e) { tpw.disabled = false; setMsg(e.code === 'wrong-secret' ? 'Wrong password – the test file did not open. Try again.' : e.message); } };
    let words = null; const trcBox = $('bkTrc'); if (trcBox) words = wireWords(trcBox);
    const trc = $('bkTrcGo'); if (trc) trc.onclick = async () => { trc.disabled = true;
      try { const t = await openTest(await G.BCCrypto.unlockWithRecovery(st.kf, words())); if (t.keyId !== st.kf.keyId) throw new Error('Test file mismatch');
        ss.set(SETUP, Object.assign(st, { stage: 'testwrong', rcOk: (await now()).at })); location.reload(); }
      catch (e) { trc.disabled = false; setMsg(e.message); } };
    // step 5: a wrong password is refused -> the key is ready; the key file is downloaded for Blue Cranes backups/Keys
    const tw = $('bkTwGo'); if (tw) tw.onclick = async () => { tw.disabled = true;
      try { await G.BCCrypto.unlockWithPassword(st.kf, $('bkTw').value); tw.disabled = false; return setMsg('That password opened the key – it is the right password. Type a WRONG one.'); }
      catch (e) { if (e.code !== 'wrong-secret') { tw.disabled = false; return setMsg(e.message); } }
      const t = await now(), kf = Object.assign({}, st.kf, { tested: { at: t.at, clock: t.src, by: ctx.email || '', pw: true, rc: true, wrongRefused: true, password: st.pwOk, recovery: st.rcOk, sheet: st.byHand ? 'written by hand' : 'printed' } });
      ls.set(KEY, kf); ss.del(SETUP); save(new TextEncoder().encode(JSON.stringify(kf, null, 1)), 'backup-key-' + kf.keyId + '.json', 'application/json'); render();
      msg(root.querySelector('#bkKeyMsg'), 'Backup encryption is ready. The key file was downloaded: put it in Blue Cranes backups/Keys on Google Drive. Put the two sealed envelopes away now.'); };
    const tl = $('bkTools'); if (tl) tl.onclick = async () => { try { save(new TextEncoder().encode(await standalonePage(new URL(ctx.base, location.href).href)), 'Open backup file.html', 'text/html'); } catch (e) { alert(e.message); } };
    // download data backup
    const go = $('bkGo'); if (go) go.onclick = async () => { const prog = $('bkProg'), out = $('bkOut'); go.disabled = true; out.innerHTML = '';
      const t0 = Date.now(); let read = 0;
      try { const r = await G.BCBackup.run({ keyFile: keyFile(), by: ctx.email || '', onProgress: x => { if (x.stage === 'pass') prog.textContent = 'Reading everything from the server – pass ' + x.pass + ' (passes repeat until nothing changes)…';
            else if (x.stage === 'read') { read++; if (read % 5 === 0) prog.textContent = 'Pass ' + x.pass + ': ' + x.path + ' – ' + x.read + ' records…'; }
            else if (x.stage === 'count') prog.textContent = 'Checking the counts with the server…'; else if (x.stage === 'files') prog.textContent = 'Making the files (photos as image files)…';
            else if (x.stage === 'encrypt') prog.textContent = 'Locking part ' + x.part + ' of ' + x.of + ' with key ' + keyFile().keyId + '…'; } });
        for (const f of r.files) save(f.bytes, f.name);
        save(new TextEncoder().encode(r.summary.text), r.summary.name, 'text/plain');
        ls.set(LAST, { at: r.manifest.tEnd, status: r.status, files: r.files.length, run: r.manifest.runId, driveChecked: false });
        const m = r.manifest; prog.textContent = '';
        out.innerHTML = `<div class="bkres ${r.status === 'COMPLETE' ? 'ok' : r.status === 'COMPLETE WITH WARNING' ? 'wa' : 'no'}"><div><b>${r.status === 'COMPLETE' ? '✓ COMPLETE' : '⚠ ' + esc(r.status)}</b> – ${Object.keys(m.records).length} records, ${m.photos.length} photos and signatures, ${m.passes} read passes${m.quiet ? '' : ' (still changing – latest versions kept)'}, ${Math.round((Date.now() - t0) / 1000)} s.</div>
          ${m.changedDuring.length ? `<div>Changed while the backup ran: ${m.changedDuring.length} (listed in the summary).</div>` : ''}${m.problems.map(p => `<div>⚠ ${esc(p)}</div>`).join('')}
          ${r.files.map(f => `<div>📦 ${esc(f.name)} – ${(f.size / 1048576).toFixed(1)} MB – SHA-256 ${esc(f.sha256.slice(0, 16))}…</div>`).join('')}<div>📝 ${esc(r.summary.name)}</div>
          ${m.time.verified ? `<div>🕒 Timestamps VERIFIED (server time)${Math.abs(m.time.pcOffsetSeconds) >= 2 ? ' – this computer\'s clock is ' + esc(m.time.pcOffsetText) : ''}.</div>` : `<div class="w">⚠ ${esc(m.time.warning)}</div>`}
          <div>${m.stability.stable ? '✓ Stable two-pass export: read passes ' + m.stability.matchedPasses.join(' and ') + ' matched, record by record. Not a point-in-time snapshot (limits in the summary).' : '⚠ Not stable – still changing after ' + m.stability.passes + ' passes.'}</div>
          <div><b>Stage 1 acceptance gate (this backup): ${m.gate.met ? 'met for the backup itself' : 'NOT MET'}</b>${m.gate.met ? '' : ' – ' + esc([!m.gate.complete && 'not complete', !m.gate.stable && 'not stable', !m.gate.serverTimeVerified && 'timestamps unverified'].filter(Boolean).join(', ')) + '. Make another backup.'}</div></div>
          <div class="bkres no" id="bkGate" style="margin-top:8px;background:#FFF8E1;border-color:#B7791F"><div><b>Not finished yet – the real Google Drive check is still to do by you.</b> This page cannot do it or see it. The backup only counts once all of these are done:</div>
          <div>1. Upload all ${r.files.length} backup file(s), the summary .txt and the key file to Blue Cranes backups on the business Google Drive. Wait until Drive shows them uploaded.</div>
          <div>2. On a <b>different</b> device, download them from drive.google.com (not from this computer's folder).</div>
          <div>3. On that device, open them with <b>Check a backup file</b> (or the "Open backup file" page) – once with the <b>password</b> and once with the <b>recovery code</b> from the paper. Both must say ✓ PASS and "Stage 1 acceptance gate … timestamps VERIFIED server time".</div>
          <div>4. Tell the reviewer the result.</div></div>`; }
      catch (e) { prog.textContent = ''; out.innerHTML = `<div class="bkres no"><b>FAILED</b> – ${esc(e.message || e)}. Nothing was made; nothing was changed. Try again when the connection is back.</div>`; }
      go.disabled = false; };
    // check a backup file
    root.querySelectorAll('input[name="ckHow"]').forEach(r => r.onchange = () => { const rc = root.querySelector('input[name="ckHow"]:checked').value === 'rc'; $('ckPwBox').style.display = rc ? 'none' : ''; $('ckRcBox').style.display = rc ? '' : 'none'; });
    const ckWords = $('ckRc') ? wireWords($('ckRc')) : null;
    const ck = $('ckGo'); if (ck) ck.onclick = async () => { const out = $('ckOut'), prog = $('ckProg'); out.innerHTML = ''; ctx.lastCheck = null;
      const chosen = [...$('ckFiles').files]; if (!chosen.length) return (out.innerHTML = '<div class="bkres no">Choose the backup file(s) first.</div>');
      let kf = null; try { kf = $('ckKey').files[0] ? JSON.parse(await $('ckKey').files[0].text()) : keyFile(); if (!kf) throw new Error('Choose the key file (backup-key-….json from Blue Cranes backups/Keys)'); G.BCCrypto.checkKeyFile(kf); }
      catch (e) { return (out.innerHTML = `<div class="bkres no">${esc(e.message)}</div>`); }
      const how = root.querySelector('input[name="ckHow"]:checked').value; ck.disabled = true; prog.textContent = 'Opening…';
      try { const files = [], txt = chosen.filter(f => /\.txt$/i.test(f.name));
        for (const f of chosen.filter(f => !/\.txt$/i.test(f.name))) files.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        const res = await G.BCBackupCheck.check({ files, keyFile: kf, summaryText: txt[0] ? await txt[0].text() : null, password: how === 'pw' ? $('ckPw').value : undefined, recovery: how === 'rc' ? ckWords() : undefined,
          onProgress: x => { prog.textContent = x.stage === 'open' ? 'Opening ' + x.name + '…' : x.stage === 'records' ? 'Checking every record…' : x.stage === 'photos' ? 'Checking every photo…' : 'Unlocking…'; } });
        prog.textContent = ''; ctx.lastCheck = res; files.length = 0;
        out.innerHTML = `<div class="bkres ${res.pass ? (res.warns.length ? 'wa' : 'ok') : 'no'}"><div style="font-size:16px"><b>${res.pass ? (res.warns.length ? '✓ PASS – with a warning' : '✓ PASS') : '✗ FAIL'}</b>${txt[0] ? '' : ' <span class="hint">(no summary chosen – the file checksums were not compared)</span>'}</div>${res.lines.map(l => `<div${l.warn ? ' class="w"' : ''}>${l.warn ? '⚠' : l.ok ? '✓' : '✗'} ${esc(l.t)}</div>`).join('')}</div>`; }
      catch (e) { prog.textContent = ''; out.innerHTML = `<div class="bkres no"><b>✗ FAIL</b> – ${esc(e.message || e)}</div>`; }
      ck.disabled = false; };
  }

  // ---------------- the stand-alone "Open backup file" page (for Blue Cranes backups/Tools) ----------------
  async function standalonePage(base) {
    const get = async p => { const r = await fetch(new URL(p, base).href); if (!r.ok) throw new Error('Could not load ' + p); return r.text(); };
    const [zip, cr, ex, chk, ui, words, page] = await Promise.all(['vendor/jszip.min.js', 'shared/backup-crypto.js', 'shared/backup-export.js', 'shared/backup-check.js', 'shared/backup-ui.js', 'shared/bip39-english.txt', 'tools/open-backup.html'].map(get));
    const inl = s => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
    const all = inl(zip) + inl(cr) + inl(ex) + inl(chk) + inl(ui) + inl('BCCrypto.setWords(' + JSON.stringify(words) + ').then(()=>BCBackupUI.mountTools(document.getElementById("app")));');
    return page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => all);   // a function, so "$" in the scripts is kept as it is
  }

  async function mount(el, c) { root = el; ctx = c || {}; ctx.mode = 'admin';
    if (!G.BCCrypto || !G.BCBackup || !G.BCBackupCheck) { el.innerHTML = '<p class="hint">Loading…</p>'; return; }
    try { await G.BCCrypto.loadWords(ctx.base + 'shared/bip39-english.txt'); } catch (e) { el.innerHTML = '<p class="warn">' + esc(e.message) + '</p>'; return; }
    render(); }
  function mountTools(el) { root = el; ctx = { mode: 'tools' }; render(); }
  G.BCBackupUI = { mount, mountTools, standalonePage, lastCheck: () => ctx && ctx.lastCheck, KEY, SETUP, LAST };
})(typeof window !== 'undefined' ? window : globalThis);
