# Blue Cranes Online – Stage 1, Build Step 1: complete implementation report

For: independent reviewer (ChatGPT)
From: Claude (implementation)
Date: 6 December 2026 (review round 3)
Specification: Stage 1 Repair Specification v3.6 (final)

This report replaces all earlier Step 1 reports. It covers the whole build and all three review rounds.

---

## 0. Status and boundaries

| | |
|---|---|
| Branch | `stage1-step1`, made from main `e1711c1` (release 5 Dec (B)) |
| Merged / published / deployed | **No**. main and the live app are unchanged. |
| Firebase rules | **Unchanged.** `firestore.rules` has no diff, and the GitHub "Firestore rules check" passed on every push. |
| Production Firestore data | **Unchanged by this work.** The backup and check code make no write (section 5). |
| Technician saving / sign-out | **Unchanged.** No diff in `timesheet/`, `equipment/`, the report pages, `shared/app.js`, or the save/sync code in `shared/cloud.js`. |
| Restore | **None.** There is no restore function. |
| `sw.js` version, README, project brief | Unchanged |
| Step 2 | Not started |

## 1. Review round 3 – the three points

| # | Request | Done |
|---|---|---|
| 1 | Server-time fallback: COMPLETE WITH WARNING with the timestamp marked unverified; the gate still requires verified server time | **Done** – section 4 |
| 2 | Export consistency explained precisely (additions, changes, deletions, between collection reads, after the 4th pass); no atomic-snapshot claim; INCOMPLETE if consistency cannot be established | **Done** – section 3. **Behaviour changed:** a backup still changing after 4 passes was COMPLETE and is now INCOMPLETE. |
| 3 | Last-seen write: document and test the difference between the backup process (no writes) and the existing Admin page | **Done** – section 5. The stricter test also found a **second existing Admin-page write** (the client-register refresh). It is documented and tested, and it does not happen during the backup. |
| – | Found while making the screenshots | **Fixed:** on the stand-alone "Open backup file" page, the "Save the opened data as a ZIP" box was **visible before any check and after a FAIL**. The page's card style overrode `hidden`. Its button did nothing without a PASS, but it should not be shown at all. The fix is one CSS line. The tests now check that the box is really **visible on screen** only after a PASS (before: they only checked the `hidden` marker). With the fix removed, the new tests fail. |

Earlier rounds:
- **Round 1:** the build itself.
- **Round 2:** recovery words cleared from the screen after printing; server time read without writing; the real Google Drive check kept as an outstanding manual gate. Sections 4, 6 and 7.

## 2. What was built

| Authorised | Built | Where |
|---|---|---|
| Separate development branch | `stage1-step1` | – |
| Read-only complete Firestore export | Admin → ⚙ Settings → **Data backup** → "Download data backup" | `shared/backup-export.js`; 3 read-only functions in `shared/cloud.js` |
| Backup encryption and recovery-code setup | Owner-only setup on the same tab | `shared/backup-crypto.js`, `shared/backup-ui.js` |
| Independent encryption tests | Standard vectors, plus a separate Python implementation | `tests/browser/backup-crypto.test.js`, `tests/crypto/` |
| First complete backup | Same tab: the encrypted file(s) and a summary .txt | `shared/backup-export.js`, `shared/backup-ui.js` |
| Verification on a second device | "Check a backup file" in Admin, plus the stand-alone **Open backup file** page (one file that works offline) | `shared/backup-check.js`, `tools/open-backup.html` |
| Automated tests and a report | Section 8, plus this report | `tests/…`, `docs/stage1-step1-review.md` |

## 3. Export consistency – exactly how it works

**It is not an atomic snapshot**, and it is not described as one. The manifest says `"atomic": false`.

### 3.1 One pass
- **Order:** `jobs`, `office`, `settings`, `register`, `admins`, `users`, then each person's `users/{uid}/items`. The list of people comes from the `users` read in the same pass.
- **Reads:** every collection is read **from the server only** (`getDocsFromServer`, never the offline cache), in pages of 300 ordered by document ID.
- **Fingerprint:** each record is turned into canonical JSON (keys sorted) and given a SHA-256. That SHA-256 is the record's fingerprint.
- **Timing:** before each pass starts (pass 2 onwards), the server time is read (section 4). The start of pass 1 is the backup's start time.

### 3.2 Comparing passes
Pass k is compared with pass k−1, record by record, using each record's path and fingerprint:
- in pass k but not in pass k−1 → **added**
- in pass k−1 but not in pass k → **removed** (deleted)
- in both, with a different fingerprint → **changed** (any field, at any depth)

Every difference is listed in the manifest and the summary, with the pass in which it was found.

### 3.3 The stop rule
- The run stops at the **first pass that is identical to the pass before it**. That backup is **consistent**.
- At most 4 passes. **If pass 4 still differs from pass 3, consistency is not established and the backup is INCOMPLETE** ("NOT CONSISTENT…"). Its "consistent at" time is empty, and the check of such a backup FAILS. *(Changed in this round: it used to be COMPLETE.)*

### 3.4 Why two identical passes give a consistent copy, and what that means
- **Timing:** let T be the server time read at the start of the last pass (k). Every record's read in pass k−1 happened **before** T, because pass k−1 had finished. Its read in pass k happened **after** T.
- **Same content:** both reads returned the same content. So each record held that content at T, unless it was changed and changed back between its two reads.
- **Existence:** the same holds for whether a record existed. If it is in both passes, it existed at T. If it is in neither, it did not exist at T, unless it was created and deleted between the reads.
- **Result:** this is true for every record **at the same moment T**. So the copy equals what the server held at T. The manifest records this as `consistency.consistentAt`, with whether that time is server-verified, and the passes that were compared.

### 3.5 Every case

| When the change happens | What the backup does | Test |
|---|---|---|
| During a pass, to a record **not yet read** in that pass (any collection) | This pass differs from the one before, so another pass runs. The latest version is kept, and the change is listed. | F1, F2, F7 |
| During a pass, to a record **already read** in that pass – including **between collection reads** (e.g. a job changed while `users` is being read) | This pass may equal the one before. If it does, T is the start of this pass and the change came after T. It is **not** in this copy, which is still exactly the server at T. It is in the next backup. | F8 |
| A record added on a page already read (paging) | Caught by the next pass as **added** | F5 |
| A record **deleted** during a pass | Caught as **removed** by the next comparison | F2, F7 |
| A new person signs up during the run | Their `users` record is **added**, and their items are read in the next pass | (same rule) |
| **After the last pass, before the counts** | The server's own count for each collection is compared with what was read. A record added or deleted then makes the count differ, so the backup is **INCOMPLETE**. An edit then does not change a count: it is after T, so it is not in this copy and is in the next backup. | F9, F3 |
| **Still changing in pass 4** | **INCOMPLETE – NOT CONSISTENT** | F4 |
| A person's records cannot be read | **INCOMPLETE**, naming the person | test "unreadable person" |
| Connection lost at any point | **FAILED**, and nothing is made | F6, "offline" |
| **Known limit:** a change made **and undone** between two reads of the same record, or a record created **and deleted** between them | Cannot be seen by any repeated read. The copy holds the value the server had at both reads. This is stated in the manifest and the summary. | F10 (shows the limit) |

### 3.6 Practical effect
- Every app page open stamps that person's "last seen" (section 5). So if technicians are opening the app during a backup, a pass will differ and more passes are needed.
- On a busy morning a backup may need 3–4 passes or end INCOMPLETE. The owner then runs it again when few people are working, for example at 05:00 or after 15:30. The summary says so.

### 3.7 A possible true snapshot (not used, not verified)
- **What Google documents:** Firestore can read at a fixed past `readTime` – up to about one hour back without point-in-time recovery (PITR), and up to 7 days with PITR enabled. All read methods support it, including `batchGet` and `runQuery`, by passing `readTime` in `readOptions` over REST. The web SDK this app uses does not support it. (Source: Google Cloud, "Work with point-in-time recovery (PITR)", https://docs.cloud.google.com/firestore/docs/use-pitr)
- **What it would give:** reading every collection at one `readTime` through REST would give a genuine point-in-time snapshot.
- **Status:** Step 1 does **not** use it, and it has not been tried against this project. It would be a separate change for review.

## 4. Timestamps

### 4.1 How server time is read
- **Method:** Firestore's REST `documents:batchGet` returns the server's own `readTime`. It is a **read**, not a write.
- **What it reads:** `Cloud.serverTime()` reads the signed-in person's **own** `users/{uid}` record, which the rules already let them read. A field mask asks for a field that does not exist, so only the time comes back.
- **How:** with their normal sign-in token, and an 8-second timeout. Each call is one document read.
- **When:** at the backup's start, at the start of every later pass, and at the end.
- **Used for:** start, end, "consistent at", the run ID, the date in the file names, "last data backup", and the key file's test times.
- **Clock difference:** this computer's clock is recorded beside the server time. For example: "This computer's clock was 300 seconds fast".

### 4.2 If the server time cannot be read
This means the export succeeds but the time call is refused or fails, while the server is still reachable.
- The status is **COMPLETE WITH WARNING**.
- The summary says "Timestamps: **UNVERIFIED**". The warning says the times are from this computer's clock, and that this backup **cannot be the Stage 1 acceptance baseline**.
- The manifest has `time.verified: false`.
- The Admin result shows the warning in yellow.
- "Check a backup file" opens it, and the data can PASS. It adds a warning: "Stage 1 acceptance gate – this backup does NOT count: timestamps UNVERIFIED".
- No connection at all is still **FAILED**.

**Status values:**
- **COMPLETE** – everything read, consistent, server time verified.
- **COMPLETE WITH WARNING** – everything read and consistent, but the timestamps are unverified.
- **INCOMPLETE** – not consistent, a count differs, or a person could not be read.
- **FAILED** – no connection, and nothing is made.

**The live call is not yet proven.** The build machine cannot reach googleapis.com. The tests use a fake server whose clock is 5 minutes behind (Admin test) or 90 seconds ahead (export test) of the computer. The first real backup must say "Timestamps: VERIFIED server time".

## 5. Writes: the backup process versus the existing Admin page

### 5.1 The backup and check processes make no write
- **Code:** the backup code (`backup-export.js`, `backup-check.js`, `backup-crypto.js`, `backup-ui.js`, `open-backup.html`) calls only three server functions: `readServerPage`, `countServer` and `serverTime`. All three only read. A test scans the code and fails if any other server function appears.
- **Measured, export:** the fake server logs every write. In the export test (no page loads), every backup run made **0 writes**.
- **Measured, Admin backup:** from the click on "Download data backup" until its result: **0 writes, and no page load**.
- **Measured, Admin check:** from the click on "Check" until its result: **0 writes**.

### 5.2 The existing Admin page makes two kinds of write (both on main today, unchanged here)
1. **"Last seen" stamp** (`shared/app.js` line 66).
   - Each time any app page opens, including Admin, it writes a merge of `{email, name, seen}` to the person's **own** `users/{uid}`. Only `seen` really changes.
   - The encryption setup reloads Admin 3 times, as the spec requires, so it causes 3 stamps.
   - Test: exactly one stamp per Admin page open (3 opens, 3 stamps), each a merge of only those 3 fields on the admin's own record. Email and name stay the same.
2. **Client-inventories register refresh** (admin/index.html, `buildReg`, in main since commit `3ce38bf`).
   - About 5 seconds after Admin opens, if this computer last built the register more than 6 hours ago, Admin rebuilds the shared client register. It rebuilds it from the technicians' inventories, the paper jobs and the jobs, then rewrites the `register/…` records (sets, and deletes the ones no longer needed).
   - In the test, the seeded `register/SPIER` was a simplified record with no source data behind it, so the refresh removed it. On the live system it is rebuilt from the real data.
   - Test: apart from the "last seen" stamps, the only writes while the Data backup tab was used were to `register/…`, and **none happened during the backup**.
   - Every other record – jobs, office, settings, admins, people and every technician's records – was unchanged.

**Decision for the reviewer (optional):** the Data backup tab could switch off the automatic register refresh. Then the setup's reloads would write only the "last seen" stamp. That changes existing Admin behaviour, so it has **not** been done without approval. If a refresh happens during a backup, the consistency rules handle it: the change is seen and another pass runs.

**Side observation, not in scope:** the register refresh deletes `register/…` records it did not rebuild. That is existing behaviour, but it may deserve its own review later.

## 6. Backup encryption and recovery-code setup

### 6.1 Encryption design
- **Files:** AES-256-GCM in 4 MiB pieces, with a 552-byte header and a key wrapped per file. Each piece's AAD binds it to its file and position.
- **Key pair:** RSA-OAEP 4096, made in the browser.
- **Password lock:** PBKDF2-SHA-256, 600,000 iterations.
- **Recovery code:** 24 words (BIP-39, 256-bit), turned into a key with HKDF-SHA-256 (info "BCO backup recovery v1").
- **Key file:** the private key is locked with the password and, separately, with the recovery code. The key file holds neither. Key ID format: `BK-XXXX-XXXX`.

### 6.2 Setup (owner only)
1. **Password:** at least 16 characters; not "Blue Cranes"; not the owner's name; no repeated pattern; typed twice.
2. **Recovery sheet:**
   - The 24 words are shown once and printed straight to the printer (2 copies), never saved as a file.
   - **As soon as the sheet is printed, or confirmed as written by hand, the words are removed from the page, and the print window is cleared and closed.**
   - The words stay only in a JavaScript variable for the next step.
3. **Paper check:** 4 random words are typed from the paper.
   - A wrong word sends the owner back to print, **without showing the words again**. "Print again" prints from memory.
   - When the check passes, the variable is cleared and the page reloads.
4. **Three tests, each after a reload:** a test file opens with the password; it opens with the recovery code; a wrong password is refused.
5. **Key file:** only then is it kept on this computer (`BlueCranesBackupKey`, a name that a change of user does not clear) and downloaded for "Blue Cranes backups/Keys". Other admin computers load that file. A key file that was never tested is refused.
6. **Where the secrets are not:** the password, the words and the entropy are never in localStorage, sessionStorage, IndexedDB, the server or any download. This is tested (E11).

## 7. Second-device check and the Stage 1 acceptance gate

### 7.1 Check a backup file (Admin) and the Open backup file page
- **Files:** each file's size and SHA-256 is compared with the summary.
- **Unlocking:** with the password **or** the recovery code. Every part and every 4 MiB piece must pass authentication.
- **Photos:** every photo's SHA-256 is checked.
- **Records:** every record's SHA-256 is checked. Records are also rebuilt with their photos and compared byte for byte when the photos total up to 64 MB.
- **Counts:** compared with the manifest and the summary.
- **Status:** shows the backup's status and its "consistent at" time. An INCOMPLETE backup FAILS.
- **Gate line:** "Stage 1 acceptance gate – this backup: COMPLETE, consistent, timestamps VERIFIED server time", or a warning saying why it does not count.
- **Writes:** none, anywhere.
- **The Open backup file page:** one self-contained file that works with no network. After a PASS it offers to save the opened data as an **unencrypted** ZIP, with a warning and a confirmation step.

### 7.2 The Stage 1 acceptance gate (all must be true)
1. The reviewer accepts this report, and all automated tests pass.
2. The owner approves publishing, and Step 1 is released.
3. The owner sets up backup encryption on the office PC, and the three tests pass.
4. The first complete backup is **COMPLETE** – consistent, with **verified server timestamps**. COMPLETE WITH WARNING does not count.
5. **The real Google Drive check:**
   - the encrypted baseline, the summary and the key file are uploaded to the business Google Drive;
   - they are downloaded from drive.google.com on a **different** device;
   - they are checked there with the **password** (PASS) and with the **recovery code** (PASS);
   - both checks show the gate line with "timestamps VERIFIED server time".
6. The Open backup file page opens on the Android phone and the office tablet (E9).
7. The result is written in the summary, and the reviewer is told.

After every backup, Admin shows a yellow "Not finished yet – the real Google Drive check is still to do by you" box. The summary ends with "STILL TO DO BY THE OWNER".

## 8. Tests

| Suite | Result | Covers |
|---|---|---|
| `backup-crypto` | 35 / 35 | E1 standard vectors (Wycheproof AES-GCM 66 and RSA-OAEP 37, RFC 7914 PBKDF2, RFC 5869 HKDF, BIP-39 Trezor), E2–E8, E10 independent Python `cryptography` both ways, E12 speed, P1–P11 (10,000 files with no repeated key or nonce) |
| `data-export` | 46 / 46 | read-only (0 writes; the code calls only the 3 read functions), every record, counts, photos byte-identical, encrypted; consistency facts and "not atomic"; gate MET / NOT MET; server time (start, each pass, end) read only from the own users record; unverified time → COMPLETE WITH WARNING and gate NOT MET, check PASS with a gate warning; check PASS / FAIL cases (damaged, wrong password, tampered record or photo); F1–F10 (F4 → INCOMPLETE and its check FAILS; F7 changes before being read; F8 change between collection reads in the last pass; F9 after the last pass → INCOMPLETE; F10 the known limit); F6 / P12 connection lost; offline FAILED; unreadable person INCOMPLETE; 3-part ≈270 MB backup; missing part FAILS |
| `admin-backup` | 53 / 53 | the real Admin page: owner-only setup, password rules, sheet printed and never saved, words gone after printing (and after a wrong word), not in storage, 4-word check, 3 reload tests, server-time key file, E11; **backup process 0 writes and 0 page loads; "last seen" one stamp per page open; register refresh the only other write and never during the backup; all other records unchanged**; first backup with server time and the "Not finished yet" box; second device offline from the file (recovery code and password PASS; wrong password and damaged file FAIL; no network request); second admin computer: **check process 0 writes**, gate line shown; untested key refused |
| `backup-coverage` | 3 / 3 | every collection in `firestore.rules` is in the backup; adding one makes the test fail |
| Existing: shared-office, office-sync, multi-day, client-register, admin-downloads | 15, 31, 18, 17, 14 (95 / 95) | the rest of the app is unaffected |
| **Total** | **232 passed, 0 failed** | (was 214 in round 2; +18 new tests for consistency, timestamps, writes and the save box) |

**Where the output is:** the actual output of every run is in `test-results/`, one file per suite, plus `00-overview.txt`. Each line starts with PASS or FAIL.

**How to run:** from the repo, start `python3 -m http.server 8786`, then run `node tests/<suite>.test.js`.

**Test faults fixed along the way (the app was not affected):**
- a recovery word that was also a page label ("check");
- short words found inside encoded key data;
- the server-time read count, after adding a read per pass;
- Admin-page writes not separated by kind. Fixing this one found the register refresh (section 5).
- The save box was tested by its `hidden` marker rather than by what is visible on screen. Fixing this one found the bug above.

## 9. Differences from the specification wording, and open decisions

**Differences:**
1. **Key file in `settings/backupKey`.** That is a write, so in Step 1 the key file is downloaded and kept on the office PC instead. It is copied in Build Step 3. (v3.6 setup step 14.)
2. **Test vectors.** NIST CAVP files could not be downloaded here, so Wycheproof, RFCs, Trezor and an independent Python implementation are used instead.
3. **People with no `users/{uid}` record.** Their items cannot be found, because a collection-group read is not allowed. Everyone who has signed in has that record, and the summary lists every person.
4. **E9 real devices.** Manual, at the gate.
5. **Memory.** The byte-for-byte rebuild is done when the photos total up to 64 MB. Above that, every photo and record is checked by SHA-256.
6. **R15 report photos.** Some are smaller on the server until Step 2. The manifest says so.

**Decisions for the reviewer / owner:**
1. Switch off the automatic register refresh on the Data backup tab (section 5.2)? Not done without approval.
2. Tidy the spec wording? "So a change cannot fall between two backups" and "nothing falls between two backups" could be read as "every change is kept". The tidy would also add that a record changed and then deleted before the next backup is lost. The design would not change.
3. Permission to publish Step 1, after this review.

## 10. Files changed (main → stage1-step1)

- **New:**
  - `shared/backup-crypto.js`
  - `shared/backup-export.js`
  - `shared/backup-check.js`
  - `shared/backup-ui.js`
  - `shared/bip39-english.txt`
  - `tools/open-backup.html`
- **Changed:**
  - `admin/index.html` (the Data backup sub-tab)
  - `shared/cloud.js` (3 read-only functions)
- **Tests:**
  - `tests/browser/backup-crypto.test.js`, `data-export.test.js`, `admin-backup.test.js`
  - `tests/rules/backup-coverage.test.js`
  - `tests/crypto/*`
  - the test fake Firebase (`harness.js`, `firestore.js`)
- **Report:** `docs/stage1-step1-review.md` (this file)
- **Not changed:** `firestore.rules`, `sw.js`, `shared/app.js`, `timesheet/`, `equipment/`, the report pages, `README.md`

The full diff is in `stage1-step1-full.diff` in the review pack.

## 11. Screenshots (in `screens/`)

| File | Shows |
|---|---|
| `bk-1-not-set-up.png` | Data backup tab before setup |
| `bk-1b-setup-password.png` | Step 1: choose the password |
| `bk-2-recovery-words.png` | Step 2: the 24 words, shown once (test words) |
| `bk-2b-after-print.png` | Straight after printing: the words are gone |
| `bk-2c-paper-check.png` | Step 3: 4 words from the paper |
| `bk-2d-test1-password.png`, `bk-2e-test2-recovery-code.png`, `bk-2f-test3-wrong-password.png` | The three tests after reloads |
| `bk-3-ready.png` | Ready, with the key ID |
| `bk-4-backup-done.png` | First backup: COMPLETE, verified server time, consistent, gate line, "Not finished yet" box |
| `bk-5-second-device-pass.png` | Open backup file page on a 390 px phone screen, offline: PASS |
| `bk-5b-second-device-wrong-password.png` | The same page: wrong password, FAIL |
| `bk-6-check-pass-admin.png` | Check a backup file on a second admin computer: PASS, with the gate line |

## 12. Still needing real-world action (after approval)

1. **Owner:** set up backup encryption on the office PC:
   - print the sheet twice;
   - do the 4-word check and the 3 tests;
   - put the key file in Blue Cranes backups/Keys;
   - put the sealed envelopes in the safe and at home.
2. **Owner:** make the first backup at a quiet time. It must say **COMPLETE** and "Timestamps: VERIFIED server time".
3. **Owner:** the real Google Drive check (section 7.2, item 5).
4. **Owner:** open the Open backup file page on the Android phone and the office tablet.
5. Report the results to the reviewer.

Step 2 will not start until Step 1 has passed this gate and the owner approves.
