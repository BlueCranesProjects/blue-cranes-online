# Stage 1, build step 1 – implementation notes for independent review

Branch: `stage1-step1` (from main `e1711c1`, release 5 Dec (B)). **Not merged, not published, not deployed.**
Specification: Stage 1 Repair Specification v3.6 (final).
Review round 2 (6 Dec): corrections 1–3 from the reviewer are in section 7.

## 1. What was authorised, and what was built

| Authorised | Built | Where |
|---|---|---|
| A separate development branch | `stage1-step1`; main untouched | – |
| Read-only complete data export | Admin → ⚙ Settings → **Data backup** → "Download data backup" | `shared/backup-export.js`, 2 read-only functions added to `shared/cloud.js` |
| Backup encryption and recovery setup | Owner-only setup on the same tab | `shared/backup-crypto.js`, `shared/backup-ui.js` |
| First complete backup | Same tab; downloads the encrypted file(s) and the summary .txt | `shared/backup-export.js`, `shared/backup-ui.js` |
| Backup verification on a second device | "Check a backup file" (Admin) and the stand-alone **Open backup file** page (works from a file, offline) | `shared/backup-check.js`, `tools/open-backup.html` |

## 2. What was NOT changed (as instructed)

- Technician saving: no change to `timesheet/`, the report pages, `equipment/`, `shared/app.js`, or the save/sync code in `shared/cloud.js`.
- Firebase rules: `firestore.rules` unchanged. The live rules are not touched.
- Production Firestore data: the backup code makes **no write**. Only `getDocsFromServer` (paged, by document ID), `getCountFromServer` and a read-only REST `batchGet` for the server time are added.
- No restore: there is no restore function at all in this branch.
- Nothing published or deployed: `sw.js` version, README and the brief are unchanged. Nothing pushed to main.

One existing behaviour to note: opening any app page (including Admin) has always stamped the person's own "last seen" time on `users/{uid}` (`shared/app.js`, line 66, unchanged). The setup reloads Admin 3 times (as the spec requires), so that existing stamp happens 3 more times. The test checks it is the only write and that every record is otherwise unchanged.

## 3. How it works

### Backup encryption (owner only, once)
1. Password: at least 16 characters; not "Blue Cranes"; not the owner's name; no repeated pattern; typed twice.
2. The browser makes an RSA-OAEP 4096 key pair and a 24-word recovery code (BIP-39, 256-bit entropy).
   The private key is locked twice into the key file: with the password (PBKDF2-SHA-256, 600,000 iterations, NFC) and with the recovery code (HKDF-SHA-256, info "BCO backup recovery v1"), each AES-256-GCM with its own salt and nonce, AAD "BCOKEY1" + key ID + "PW"/"RC".
3. Recovery sheet: shown once and printed straight to the printer, two copies on one print job. It is never saved as a file. If printing fails, there is a "written by hand" option. As soon as the sheet is printed (or the owner confirms it is written by hand), all 24 words are removed from the page and from the print window, which is closed. They stay only in the page's memory for step 4; "Print again" prints from memory without showing them.
4. Check: 4 random words typed from the paper. A wrong word sends the owner back to print and shred.
5. A test file is encrypted, then the page reloads. Test 1: the password opens it. Reload. Test 2: the recovery code opens it. Reload. Test 3: a wrong password must be refused.
6. Only then is the key file kept on this computer (localStorage `BlueCranesBackupKey`, a name a user change does not clear) and downloaded as `backup-key-<keyId>.json` for "Blue Cranes backups/Keys". Other admin computers use "Load the key file". A key file never tested is refused.

### Download data backup (read-only)
- Reads `jobs`, `office`, `settings`, `register`, `admins`, `users` and every `users/{uid}/items` straight from the server, in pages of 300 by document ID.
- Reads everything again until a pass finds no change (at most 4 passes). Changes found between passes are listed in the manifest and the summary (F1–F6).
- Firestore's own count is compared with what was read for every collection. Any difference, a refused collection or an unreadable person marks the run INCOMPLETE. No connection marks it FAILED, and nothing is made.
- Photos and signatures become real image files (`photos/…/*.jpg|png`). The record keeps a reference with the file's SHA-256.
- Files are split into parts of at most 120 MB. Each part is a ZIP, encrypted (AES-256-GCM, 4 MiB pieces, 552-byte header, wrapped key per file).
- The summary .txt lists every file's size and SHA-256, the counts per collection, people with their last save, changes during the run, and problems.

### Check a backup file (second device)
- Compares each file's size and SHA-256 with the summary. Unlocks with the password **or** the recovery code. Opens every part, and every piece must pass.
- Checks that every photo file's SHA-256 matches the manifest.
- Checks every record against its stored SHA-256. When the photos total under 64 MB, it also rebuilds each record with its photos and checks it byte for byte against the original hash.
- Compares counts with the manifest and the summary. Shows PASS / FAIL with a line per check. Nothing is written.
- The stand-alone **Open backup file.html** is made from Admin as one self-contained file (all scripts and the word list inside). It works from a file with no network. After a PASS it offers to save the opened data as a ZIP, with a "NOT encrypted" warning and a confirmation.

## 4. Differences from the specification wording – please review

1. **No Firestore write in step 1.** The spec mentions copying the key file to `settings/backupKey`. That is a write, so the key file is downloaded and kept on the office PC (copied to `settings/backupKey` only in build step 3). Spec v3.6 setup step 14 says this. *(Times: now server time – see section 7.2.)*
2. **Test vectors.** The NIST CAVP files could not be downloaded here (blocked). AES-256-GCM and RSA-OAEP 4096 are tested against the Wycheproof vectors (66 and 37 cases) instead. PBKDF2 is tested against RFC 7914 §11, HKDF against RFC 5869 cases 1–3, and BIP-39 against the Trezor vectors. A separate Python implementation (`cryptography` library) opens our files and makes files we open (E10, both directions).
3. **People with no `users/{uid}` document.** Their items cannot be found, because the rules do not allow a collection-group read. Every person who has signed in has that document (the "last seen" stamp on every page open), so no gap is known. It is still a limitation. The manifest and the summary list every person with their record count and last save, so a missing person can be seen.
4. **E9 (real devices).** The browser tests cover desktop Chromium and a 390 px phone screen. The Android phone, office tablet and the real Drive round trip (upload, download from drive.google.com on another device) are manual steps for the owner during the first backup.
5. **Memory.** The check keeps photos for a byte-for-byte rebuild only up to 64 MB. Above that it checks every photo by SHA-256 and every stored record by SHA-256 (tested with a 3-part backup).
6. **Report photos.** Some report photos are smaller on the server than on the phones until build step 2 (R15). The manifest says so.

## 5. Tests (all in this branch) – 214 passed, 0 failed (after review round 2)

Full output: `test-results/` in the review pack. Run from the repo with `python3 -m http.server 8786`, then `node <file>`.

| Suite | Covers | Result |
|---|---|---|
| `tests/browser/backup-crypto.test.js` | E1 (RFC 7914, RFC 5869, Wycheproof AES-GCM 66 + RSA-OAEP 37, BIP-39 Trezor), E2–E8, E10 (Python `cryptography`, both ways), E12 speed (unlock 77 ms; 120 MB in ≈0.23 s each way), P1–P11 (10,000 files: no repeated key or nonce) | 35 / 35 |
| `tests/browser/data-export.test.js` | read-only (0 writes), every record, counts against the server, photos byte-identical, encrypted, check PASS with password and recovery, damaged / wrong password / tampered record or photo FAIL, F1–F6, P12, offline FAILED, unreadable person INCOMPLETE, 3-part ≈270 MB backup, missing part FAIL | 34 / 34 |
| `tests/browser/admin-backup.test.js` | the real Admin page: owner-only setup, password rules, sheet printed (2 copies, never saved), 4-word check, the three reload tests, E11 (no password, words or entropy in localStorage, sessionStorage, IndexedDB, server or downloads), first backup read-only, second device offline from the file (recovery code and password PASS; wrong password and damaged file FAIL; no network request), second admin computer loads the key and checks PASS, untested key refused | 47 / 47 |
| `tests/rules/backup-coverage.test.js` | every collection in firestore.rules is in the backup; a new one makes it fail | 3 / 3 |
| existing: shared-office, office-sync, multi-day, client-register, admin-downloads | nothing else changed | 15, 31, 18, 17, 14 – all pass |

Note: in the first full run the data-export suite's ≈270 MB test crashed the test browser, because the earlier test pages were still open. The test now closes them first (as on the office PC, one backup at a time) and passes. The app code did not change.

## 7. Review round 2 – corrections (6 Dec)

### 7.1 Recovery words cleared from the page after printing
- Before printing: the 24 words are shown once, with "Print the recovery sheet (2 copies)" and "Printing failed – I wrote the 24 words by hand". There is no "Next" button yet.
- After **Print**: the list is removed from the page at once. The page says "✓ Sent to the printer. The 24 words have been removed from this screen…". The print window's contents are cleared after printing and the window is closed.
- After **written by hand**: a confirmation ("They disappear from the screen now"), then the same.
- The words stay only in a JavaScript variable for the 4-word check. They are never put in localStorage, sessionStorage, IndexedDB, the address, the server or a file. After the 4-word check the variable is cleared and the page reloads.
- A wrong word in the check: back to step 2 **without** showing the words again. "Next" stays disabled until **Print again**, which prints from memory without showing the words.
- Tests: after printing, none of the 24 words appears in the page text or the page code (`#bkWordsGone`, no `.bkshow`). Words that are also ordinary page text (for example "check" or "again") are checked as standalone labels or inputs, and two words side by side. The print window is cleared and closed, the words are not in storage or the address, and the reprint path is covered. Proof that the test works: with the words left on screen on purpose, the test fails.
- Screenshot: `screens/bk-2b-after-print.png`.

### 7.2 Server time without writing
- Firestore's REST `documents:batchGet` returns the server's own `readTime`. It is a **read**, not a write. `Cloud.serverTime()` asks for the signed-in person's own `users/{uid}` record (which the rules let them read), with a field mask for a field that doesn't exist, so no data comes back, only the time. It uses their normal sign-in token. Each call is one Firestore document read.
- Used for: backup start and end (`tStart`, `tEnd`), the run ID and file-name date, "last data backup on this computer", and the key file's test times (`tested.at`, `password`, `recovery`, with `clock: "server"`).
- This computer's clock is recorded beside it. The summary says, for example, "This computer's clock was 300 seconds fast". The result box shows the same when the difference is 2 seconds or more.
- If the server time **cannot** be read but the server can (for example the call is refused), the backup is still made. The manifest and summary then say "this computer's clock – the server time could not be read" with a **WARNING** line, and the status is not changed. **This fallback is a design choice for your approval.** The alternative is to mark such a run INCOMPLETE. No connection at all still means FAILED, with nothing made.
- Not tested against the live server from here: the build machine cannot reach googleapis.com. The first real backup will show it. The summary's "Started:" line must say "server time (Firestore read time, read-only)".
- Tests: a fake server clock 5 minutes behind this computer (Admin) and 90 s ahead (export). Times in the manifest, summary and key file are the server's. The call is a POST batchGet of the person's own users record only, with their token. No write. If the time is refused, the summary gets a WARNING and is otherwise COMPLETE.

### 7.3 Real Google Drive check – an outstanding manual gate
- Not done and not replaced by the tests or the preview. After every backup, the Admin result shows a yellow **"Not finished yet – the real Google Drive check is still to do by you"** box. The summary .txt ends with "STILL TO DO BY THE OWNER", with a line to fill in date, device and PASS/FAIL for the password and for the recovery code.

### 7.4 Tests after the corrections
See section 5, updated: `backup-crypto` 35, `data-export` 34, `admin-backup` 47, `backup-coverage` 3, and the existing suites 15, 31, 18, 17, 14. `admin-backup` was also run 5 times more in a row (random recovery codes): all passed.
