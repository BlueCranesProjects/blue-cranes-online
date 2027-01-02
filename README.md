# Blue Cranes Online

One installable phone app (PWA) with all Blue Cranes technician tools. One sign-in; each person has a profile (name, cell number, signature) that fills in the technician on every tool.

Live: https://bluecranesprojects.github.io/blue-cranes-online/

## Tools

| Folder | Tool |
|---|---|
| `timesheet/` | Daily Time Sheet – vehicle check, jobs, schedule, PDF, WhatsApp |
| `forklift/` | Forklift Inspection / Load Test report and load test certificate |
| `mancage/` | Man cage (work platform) inspection report to SANS 583:2015 – MC<job>.1 numbers, opens from a man cage on the client's inventory or the job's Man cage tab; W / X items take up to 3 photos (camera or gallery), printed on a PHOTOS page after the report |
| `equipment/` | Client's inventory per job (location, serial nr, description, manufacturer, SWL, safe/unsafe) and all client inventories |
| `admin/` | Admin: schedule jobs (with client inventories from Excel or from the Client inventories register), change/remove jobs, Client inventories (one list per client), Supply equipment (new equipment supplied to a client, with certificates), download per job the inventory PDF/Excel, certificates and forklift reports, export client inventories |

## Adding a new tool

1. Make a folder, e.g. `crane/`, with an `index.html`.
2. In its `<head>` load the shared files:
   ```html
   <script src="../shared/firebase-config.js"></script>
   <script type="module" src="../shared/cloud.js"></script>
   <script src="../shared/app.js"></script>
   ```
3. Call `BC.requireUser()` → `{ user, profile }` (sends people to the home screen if not signed in).
   Save with `Cloud.putItem('crane-<id>', { kind:'crane', ... })`, list with `Cloud.listKind('crane')`.
   Share or download files with `BC.saveFiles([{ blob, name }])`.
4. Add a tile to the `TOOLS` list at the top of the script in the root `index.html`.
5. Add the new files to `SHELL` in `sw.js` and change `VERSION`.
6. Report rules for every new report: **One layout on every report (rule, 5 Dec 2026): only the checklist differs.** Bottom section, the same on inspection and load test reports: the SANS line in bold (empty when the equipment has no SANS standard – pallet trucks, bin tippers); one row of three dates – PREVIOUS LOAD TEST : | NEXT INSPECTION DUE : | NEXT LOAD TEST DUE : (man cages, inspection only: PREVIOUS INSPECTION : and N/A); the Remarks box, stretched to fill the page; TECHNICIAN NAME / TECHNICIAN SIGNATURE boxes on the left (the client's on the right once signed off); the key line ✓ / W / X / N/A. Man cage report header: CUSTOMER | DATE · MANUFACTURER | YEAR | JOB NO · SERIAL NO | MAX PERSONS + TOOLS | SWL · LOCATION (no Description or Site on the report – they stay on the screen for the client's inventory). When copying a report page, never find-and-replace short codes over the whole file: the embedded logo is base64 text (BCP → BCT broke the tipper logo until 5 Dec). The blank Word / PDF forms (office PC C:\BlueCranes\Blank forms) follow the same layout. Job details fold up with `BC.foldDetails(...)` (see `forklift/`), N/A boxes grey on the PDF, Submit report with a green Submitted indicator, Safe / Unsafe picked from the checklist, checklist groups fold up. After Submit report, a report opened from the client's inventory offers "Back to the client's inventory" (see `afterSave` in `forklift/` and `crane/`); otherwise "Next … → <next doc no>". Job details have a "▴ Fold up job details" button at the bottom (`data-jdclose`). No customer's name / signature on the report screen – the client signs once at Finish job. Report PDFs start every page (also the technician's quote pages) with `letterhead(doc,L,R)`, which ends with the navy rule 35 mm from the top. Back: every in-page screen is a browser-history step (`BC.viewHistory` in shared/app.js – time sheet, inventory, Admin; the reports' saved-reports list), so the phone's back and the on-screen ‹ go to the previous screen; new pages must use it too. Jobs carry an Order nr and a Site (Admin → time sheet job → inventory Site → report Site address; once the inventory's Site is filled in it wins). Report numbers run per kind within the job (CR<job>.1, .2… cranes; F<job>.1… forklifts; S<job>.1… stackers; MC<job>.1… man cages; a new kind gets its own letter and series) – the certificate number C<job>/<n> stays the item's own number. On the PDF the technician's name sits with the signature underneath it (the client's name and signature the same way beside it, once signed).

## Shared files

| File | What it is |
|---|---|
| `index.html` | Home screen: sign in, create account + profile, tool tiles |
| `shared/firebase-config.js` | Firebase project keys |
| `shared/cloud.js` | Firebase sign-in and saving (works offline, syncs later) |
| `shared/app.js` | Profile, sign-in check, share/download, signature upload, offline worker |
| `sw.js` | Offline support. **Change `VERSION` after every update** |
| `vendor/` | jsPDF, pdf-lib, JSZip, SheetJS, ExcelJS (kept locally; ExcelJS makes the styled census export) |
| `firestore.rules` | Database rules: each person only sees their own data |

## Data in Firebase

Everything for a person is under `users/{uid}/items/`:
`profile`, `settings`, `sheet-YYYY-MM-DD`, `sched-<id>` (time sheet), `fl-<doc no>` (forklift reports), `eq-<date>_<job>` (equipment lists).

## Admin and shared jobs

- `jobs/{id}` – jobs loaded by the office: date, time, card, customer, contact, notes, `tech` (email, lower case), status (planned / busy / done).
- `users/{uid}` – name and email of everyone who has signed in (for the admin's technician list).
- `admins/{email}` – a document whose ID is the admin's email in lower case makes that account an admin (fields: name, addedBy, added).
- The **owner** is the admin document with the field `owner: true` (boolean), set once by hand in Firebase. Only the owner sees Admin → 🎛️ Control room → **Admins** and adds or removes other admins there; nobody can make another owner or change the owner's own document (firestore.rules).
- Admins see the Admin tile **and** the technician tools on the home screen; the tool pages no longer send admins to Admin.
- Technicians read the jobs with their email and can only change the progress fields.

## Firebase settings that must stay in place

- Authentication → Sign-in method → **Email/Password** enabled
- Authentication → Settings → Authorized domains → **bluecranesprojects.github.io**
- Firestore → Rules → contents of `firestore.rules`
- Firestore → `admins` collection → one document per admin, ID = email in lower case
- Firestore → `admins` → the owner's document has the field `owner` = true (boolean)

## Admin layout (rule)

- **Admin – Settings (rule, 24 Dec 2026):** the order is Technicians, Email, Descriptions, **Backup** (was Export: backups, find jobs to export, Excel), Print run. ⚙ opens the first one. Admins and 🧹 Tidy are in the Control room (1 Jan 2027). No search bar on the Settings pages – it stays on Jobs, Client inventories, Paper jobs and Supply equipment. **Print run is hidden until it is in use** (`printOn`, `settings/print`), also in Needs attention: it comes back for every admin the first time the office computer's print program opens Admin (?printrun=auto); `admin/?printrun=1` opens the page to set it up.
- **Control room (rule, 1 Jan 2027):** 🎛️ beside ⚙, seen by the owner only (`S.owner`; `CONTROL` in admin/index.html). Its pages: 🧹 Tidy (opens first), **Descriptions** (2 Jan 2027: the set-up that was behind Settings → Descriptions → Advanced settings – Groups, Certificates, Manufacturers, 🔍 Find copies) and Admins. Only the screens moved: who may read or change what is the same (firestore.rules unchanged). For anyone else a remembered or typed-in Control room page opens Technicians. On a phone it is the icon only. Test: tests/browser/control-room.test.js.
- Main tabs: **Jobs** (schedule, ＋ New job, ⬆ New job from client's file, ⬆ Add inventory per job), **Client inventories**, **Paper jobs**, **Print run**, **Export** (backup reminder only here; a red dot on Export when a backup is due), and **⚙ Settings** with Technicians, Email, Descriptions and Backup.
- Admin opens on Jobs.

## Technicians and LMI numbers (rule)

- Admin → **Technicians** is the office's list (`settings/technicians` = { list:[{ id, name, email, lmi, sig }] }): name and surname, sign-in email (only if they use the app), own LMI number, signature (drawn, uploaded or taken from their app profile). Only admins change it; every signed-in phone reads it (`BC.loadTechs`, kept in `bco-techs`).
- A technician **with an LMI number** tests on their own: on every load test certificate (inventory and forklift) their LMI goes under their name and there is **no UNDERSTUDY line**; the app doesn't ask for an understudy (`techLmiOf`, `needsUt`; forklift `f.engLmi`; Admin `lmiFor`, `stWithUt(…, lmi)`).
- Paper jobs pick the technician from this list first (also people without an app account), then app users not on it; the paper job keeps `techRec`, `techLmi`, `techSig` and refreshes them from the list when opened.

## Paper jobs (rule)

- For jobs that were done on paper in the past. Admin → **Paper jobs**: choose the technician who did the job, the job number, the date from the paper, the client and the site, then **Start paper job**.
- The inventory page opens in paper mode (`equipment/?paper=<id>`): the client's inventory with Safe / Unsafe and reasons, and the understudy typed in for that job. No reports (crane, forklift, man cage), no time card or time sheet, no client sign-off.
- Downloads: certificates PDF, inventory PDF and Excel, equipment for quote – the same layout as a technician's job.
- Certificates: the **technician's name and signature** (from their profile, refreshed when the job is opened) and the **paper job's date** (test date, next test and 6-monthly inspection dates worked out from it).
- The understudy belongs only to that paper job – it is not remembered for the next job.
- Stored in the admin's own account: kind `paper`, id `eq-paper-<job>-<code>`, and on the computer in `bco-paper` (kept apart from `bco-equipment`).
- A paper job can start from the client's digital inventory (optional file on New paper job – the same reader as Import jobs), and **⬆ Import inventory** on a paper job adds a file's items later; items already on it (same item no) are left out. The items come in unmarked (office:true) – mark each Safe or Unsafe as on the paper.
- **Inspection or Load test:** a new paper job must be one of the two (also changeable on the paper job's inventory). Load test: lifting machinery gets load test certificates, forklifts and stackers too – made from the inventory item with load centre, attachment type, attachment serial and SWL typed in from the paper (`paperFlState` → forklift `buildCert`, `f.certNoText`). Inspection: lifting machinery and forklifts get the INSPECTION CERTIFICATE – Lifting Machinery (no understudy, LMI under the name). Lifting tackle, harnesses and safety gear always get their inspection certificate.
- **Previous test date** (load test paper jobs): one for the whole job at the top of the paper job, and optionally per item; printed on the load test certificates (forklift too).
- **Understudy on paper jobs** is remembered (per technician, else the last one; `bco-paper-ut` and the admin's item `paper-ut`) and filled in on the next paper jobs until the office changes it (Edit / Change understudy).
- Admin → Paper jobs: each paper job has the same downloads as a job: **⬇ Inventory** (census layout), **⬇ Excel**, **⬇ Certificates**, **⬇ Equipment for quote** and **⬇ All files (zip)** (`paperFiles`, through the hidden inventory page).
- **Report number** on a paper job's machinery, forklift and man cage items (typed from the paper, e.g. CR7101.1): stored as the item's `report.no`, shown in the inventory's REPORT column and as SEE REPORT on its certificate (then no reason on the certificate).
- Paper jobs are **not** in the print run, Schedule jobs or the exports – they are downloaded by hand.

## Supply equipment (rule)

- For new equipment the office supplies to a client (6 Dec 2026). Admin → **Supply equipment** → **＋ New supply**: the client (searched on Client inventories), the site, a **new job number**, the date supplied, **Signed by** (the admin or the technician in charge – anyone on Admin → Technicians, with their signature and LMI number), **Inspection** or **Load test** for lifting machinery, and **6 monthly / 3 monthly** on load test – then **Start supply → add the items**.
- **Job number:** refused when it is already used by a scheduled job (except a scheduled *Delivery / supply* job – it has no certificates, so its own number may be used for its supply), a paper job, another supply, or a job on any client's inventory. Certificate numbers are per job, so earlier certificates never change.
- **Items** (the inventory page in supply mode, `isSup` in equipment/): only the supplied items, never the client's whole inventory. Each new item starts **Safe** with the client's **next item number** (`BC.supNext`: the most used pattern of their item numbers, e.g. SW-003 → SW-004; can be changed). An item number already on the client's inventory is warned about – keep it only when the new item replaces that one (it then replaces it on the client's list). No previous test date and no report numbers. The description list gives the kind of item.
- **Certificates:** exactly the same rules and layout as every job (tackle, slings, harnesses: inspection certificate; lifting machinery: load test or inspection certificate as chosen; 3 monthly lines; LMI or understudy; condemned rules) – C<job>/<n> for the supplied items only, dated the supply date, in the name of the person who signs.
- **Client inventories:** the supply is stored as a paper job with `supply:true` (`office/eq-paper-…`), so the items join the client's list as new items with their result and the supply's job number; nothing already on the list changes, and nothing is marked not found.
- **Client and Site boxes** are searchable drop-downs: type to search (name, item count or site), or tap ▾ for the whole list; choosing a client with one site fills in the site.
- **Is the client's inventory updated?** Each supply shows ✓ "Client's inventory updated – all n items on <client>'s list" when every supplied item number is on Client inventories as last put together, or ⚠ "not updated yet" (items missing, or the supply changed after the last update). The Supplies card shows when Client inventories were last updated and whether they are shared with the technicians, with **↻ Update client inventories**.
- No report, time card, time sheet or client sign-off. **Not in the print run or the exports** – download from the supply (⬇ Certificates, Inventory, Excel, All files). Supplies are not listed under Paper jobs.

## Downloads on a tablet (rule)

- Android may restart the Admin page when a PDF is opened or shared. Admin keeps the files it just made for 30 minutes (IndexedDB `bc-admin-files`) and shows the **Files ready** box again after the restart ("Still here"); Close removes them.
- After a restart Admin shows the same tab, technician filter, period and open days, with this tab's last copy of the jobs straight away (sessionStorage `bco-admin-cache`, `bco-admin-view`), then the latest.
- After any download or share the app does not redraw the page when you come back (`BC.justDownloaded`, 2 minutes).

## Multi-day jobs (rule)

- Admin → Jobs downloads (rule, 5 Dec 2026): every day row of a job (one day or several) has its own **⬇ Time sheet** for that day (days still to come have none; a day with no time sheet says so). The job's other downloads (Inventory PDF, Excel, Certificates, reports, Job PDF, All files zip, Equipment for quote, Report & time card) and the client's sign-off line sit **only on the row of the day the job was finished** (`finishDay`: the `sheetDate` if it is a planned day; finished on an unplanned day → the last planned day, which then also has that day's time sheet; while busy → the latest day worked). Test: tests/browser/admin-downloads.test.js.
- Admin: **Runs until (last day)** – a calendar (date picker) on New job, New job from the client's file and Change job (since 7 Dec 2026, replaced the "Runs for" 1–10 list). The office picks the job's last day; it is stored as the number of working days (`job.days`, Mon–Fri, the start day always counts, at most 30) with a line under it ("3 working days · Wed 9 Dec – Fri 11 Dec (weekends skipped)"). Moving the start date keeps the number of days, so the last day moves with it. The job shows on each of those days on the technician's schedule (`workDays` / `onDay` in timesheet); it can still be started early or continued later. Admin's list shows "Planned · N days", "Busy – day n of N", "Busy – day n done of N, continues" and a line "N days (first – last day) · n days worked" (`stPill`, `daysLine`). While a job is not done its inventory buttons are **⬇ Progress list (PDF / Excel)** (the inventory so far).
- Time sheet: the job page has **Continue tomorrow** under Finish job. It opens the finish form as "END OF DAY" (arrival, finish, travel, hours on site); saving marks today's part done with `cont` and `day` on today's sheet (no client sign-off, email or print), and the schedule entry gets `parts` (dates worked) and `cont` (paused) and loses `addedTo` (`pauseJob`). An unplanned job gets its own schedule entry so it can come back. The next day it shows as **Continue job – day n** (`dayNo`); starting it puts a new part (`day`) on that day's sheet with the same `sched`, so it keeps the same inventory and reports. Opening a continued day again as "Not finished" makes the job busy on that day again (`unpauseJob`).
- Each planned day works like a normal job: the Jobs tab shows **Start next job · Day n of N** (no "Continue" wording). On the days before the last planned day the job page's main button is **✓ Finish today – day n of N** (the same end-of-day save as Continue tomorrow: no client signature); **Job completed early – client signs off** finishes it sooner. On the last day (and on one-day jobs) the main button is **Finish job**, with a small **Not finished – carry on tomorrow** link.
- A continued day never finishes the job (`syncSchedDone`, `linkSched` ignore `cont`); only **Finish job** on the last day does: client signs once, email, Admin "Done", print run. The time card's time record already lists every day of the job (same `sched`).
- Office copy: the phone sends status (busy while paused), `sheetDate`, and in a separate update `cont` and `parts`, so the status still reaches the office with older rules (firestore.rules lets technicians change `cont` and `parts`). Another device takes the pause from the office copy (loadAssigned). Test: tests/browser/multi-day.test.js.

## Client details (rule, 26 Dec 2026)

- Admin → Client inventories → a client → **✎ Client details** (every admin): name, contact person, phone, email, address, a note for the office, and the names of the sites. Two sites with the same name become one. Saved with the client's corrections (`office/reg-edit-…`, field `client`), so every rebuild keeps it and it is in the backups. Past jobs, reports and certificates never change.
- A renamed client keeps its own key; the new name's key is kept in `aka`. `BC.custKey` turns it into the client's own key (`BC.setCustAliases`, kept on the device; the phones get it with the shared register), so jobs under the old and the new name are one client – also for signing existing certificates. A name another client already has is refused.
- Planned jobs that are not started get the new name and site, and the contact / email when theirs were empty or still the old ones.
- A new job for the client (job form, "New job with this inventory", Next job) starts with these details, else with the latest job's.
- Contact details stay in Admin: the shared register only gets the name, the sites and `aka`.
- Test: tests/browser/client-details.test.js.

## Client inventories register (rule)

- Admin → **Client inventories**: one master list per client, built (`BC.buildRegister` in shared/app.js) from every technician's saved inventories (`users/*/items`, kind equipment), the paper jobs (`office/eq-paper-…`) and the items the office loaded on jobs (`job.inv`). Client names are matched loosely (`BC.custKey`: capitals, punctuation and Pty / Ltd / CC ignored), so "SPIER WINES" and "Spier Wines (Pty) Ltd" are one client; the properly written name is shown.
- Items match by item no (`BC.regItemKey`; without a number: description, location, make and SWL). The newest result per item wins; a newer job that lists the item without a result keeps the last result; the office's imported lists only add items nobody has listed yet. Each item shows its last result (Safe / Unsafe + reason / Condemned – `BC.isCondemnedRow`, the same rule as the certificates), report number, and the last job, date and technician. Sites (the inventory's Site) are kept per item; a client with several sites gets site buttons.
- Per client: search, **⬇ Census Excel** (REPORT column as on the inventory: report nr, else the unsafe reason), **＋ New job with this inventory**, and **Add to a scheduled job** for that client. **New job from the client's file** and **⬆ Add inventory** also have **📋 Or load from Client inventories** (client, site, include condemned). Items go onto the job (`job.inv`, with length / HOL / thread size) **without results**; condemned items are left out unless ticked. The technician's phone picks them up as before (`loadOffice`).
- Shared copy for the technicians: Admin writes the build to Firestore `register/{id}` (split in parts of 700 items; old documents removed) when Client inventories opens, on ↻ Refresh and in the background at most every 6 hours (not in the auto print / backup runs). Rules: admins and technicians on Admin → Technicians read it, only admins write it. The technician's **All client inventories** merges it with their own jobs (read-only; their own same-day or newer item wins) and notes "Includes the office's shared list". Nothing in the jobs or the technicians' inventories is changed. Test: tests/browser/client-register.test.js.

- One item number on different items: when one job lists the same number on items of different kinds (001 a bow shackle and 001 an A-frame), both stay on the client's list. The kind is the standard group (after Tidy's name), else the first word. In that job the kind listed last keeps the plain key S:<no> (earlier corrections stay on it), the one before S:<no>~2, then ~3 …; a later job with only one of them goes to the item of the same kind. The same number on the same kind of item is one item, as before.

## Search boxes (rule)

- Every search box in the app looks the same as the other fields: 46 px high, the grey field border, rounded corners, 16 px text and a magnifier on the left; yellow focus ring (7 Dec 2026). The style is defined once in `shared/app.js` (added after each page's own styles) for every `input type="search"` and the inventory's item search (`.isrch`). A new search box only needs `type="search"` – no style of its own.

## Paper jobs search (rule)

- Admin → Paper jobs has a search box (the app's one search look): client, job no, technician, site, date or an item no; every word typed must match. Shows "n of N paper jobs" or "Nothing found" (7 Dec 2026).

## Client inventories – admin corrections (rule)

- Admin → Client inventories → a client: **✎ Edit** on any item (item no, description, make, SWL in kg, length or HOL, location, site), **＋ Add item**, and **Remove from the list** (with an optional reason; removed items are listed under "Removed from the list by the office" with **↩ Put back**) (7 Dec 2026).
- Stored per client in the office's shared copy (`office/reg-edit-…`, kind `regedit`, `BC.applyRegEdits` in shared/app.js): every change keeps who and when, every admin sees the same corrections, and they are put on top each time the list is put together, so a refresh keeps them. Shared with the technicians (All client inventories) like the rest of the list.
- **Newest wins:** a technician's job (or paper job / supply) on a **later day** than the correction takes over that item – its details, and an item the office removed comes back if a later job lists it.
- **Results** (Safe / Unsafe / condemned / report / not found) only ever come from inspections – admins can't change them. Added items show "Not inspected yet".
- Corrections change the client's list, the census Excel from it and what the next job loads. **Past jobs, reports and certificates never change.**
- An item no already on the client's list can't be used twice. No Firebase rule change (admins may already write the office collection).
- **Last update:** every client (in the list and on its page) shows "🕓 Updated <date>, <time> by <admin>" after an admin's correction, or "🕓 Updated <date> by <technician> (job n)" from the latest job – whichever is newer, like the paper jobs.
- **Fits every screen:** on a phone (under 700 px) the items show as cards, each with its ✎ Edit; from 700 px a table. The edit form opens above the list. Admin's tabs fit a phone (Settings shows just ⚙).

## Import the inventory afterwards (rule)

- Admin → Schedule jobs: every job that is not done has **⬆ Add inventory** (or **⬆ Inventory (n)** when it has items). Choose the client's file (census layout or their own list – the same reader as Import jobs), check the preview, **Add n items**.
- The items are added to the job's office list (`job.inv`); items already on it (same item no, or for items without a number the same description, location, make and SWL) are left out, so loading the same file twice does nothing.
- The technician's Client's inventory picks the new items up when it is opened (`loadOffice`, also while the job is busy); items the technician already added with the same item no are not doubled.

## Inventory import – several sheets (rule)

- A client's Excel file with several sheets (one per site, e.g. AES AFRICA: MARTIN & MARTIN, APL CARTONS, TWINSAVER …) is read sheet by sheet (`readInv` → `parseInvGrid` per sheet). Empty sheets are left out.
- **Each sheet is a site; one job per site.** Every import screen (New job from the client's file, ⬆ Add inventory, New paper job, Import into a paper job) shows a chip per sheet with its item count; the first sheet is chosen, tapping another loads its items (`invSheet`). There is no "all sheets": the next site is its own job from the same file.
- Client = the first title line (e.g. AES AFRICA). Site = the title line that names the site (not "census / lifting equipment / inventory" and not the month and year), else the sheet name. Choosing another sheet changes the site unless it was typed by hand.
- **Area on the site = ITEM LOCATION.** When the file has no location column, an area written in the description moves to ITEM LOCATION (`areaOf`): "@ …" (WEB SLING - 2m @WINELANDS PORK-GIANT → WEB SLING - 2m - GIANT, location WINELANDS PORK) and brackets with an area word such as HOUSE, ROOM, WORKSHOP, STORE, PLANT, BAY (CRAWL BEAM (BOILER HOUSE) → location BOILER HOUSE). Brackets with a make, e.g. HARNESS(GUNNEBO), stay in the description.
- **Sites inside a sheet** (e.g. VEOLIA: "Kleinmond:" … then "Kleinmond Waste Water Treatment Works:" further down): a line on its own with a ":" starts the next site. The sheet gets a second row of chips, one per site on that sheet; the headings repeated under a site heading are not items.
- Site lines: a town line in front of the site line becomes "Hermanus – Workshop" (left out when the site line already names the town); text in brackets on a site line (e.g. "(Gate Pin: 1289#)") goes to the job's Notes, not on the certificates. A date typed in Excel (2026-05-01) is read as its month (MAY 2026).
- **⬇ Download this file in our census layout** on a file with several sheets gives the census template (CUSTOMER / CENSUS OF LIFTING EQUIPMENT / MONTH, ITEM NO · DESCRIPTION · MANUFACTURER · TONNAGE · ITEM LOCATION) with one sheet per site, the tab named after the site and the month from the client's sheet (`censusSites`). Read back in, a sheet without a site line takes its tab name as the site.
- Red / blue font colours in old .xls files can't be read, so Safe / Unsafe / Not found is not imported – it is marked on the job as usual.
- **Paper jobs – Inspection / Load test (10 Dec):** chosen in one place only: the paper job page (Lifting machinery: Inspection / Load test, and for Load test 6 / 3 monthly and the previous test date). The New paper job form no longer asks; a new paper job opens with "Choose for the lifting machinery" in red until one is tapped, and can be changed any time.
- **Paper jobs – tick several sites (10 Dec):** on a paper job (New paper job and ⬆ Import the client's inventory) the sites are tick boxes: tick any number, a whole sheet (<sheet> – all), or **All sites in the file**; Clear unticks. The ticked sites' items all go on the one paper job, each with its site in front of its Item location ("STANFORD – RASS PUMPS"). The paper job's site is the sheet's name when all ticks are on one sheet, else the shared town, else empty to type. Scheduled jobs keep one site (or All sites on a sheet) per job.
- **All sites on <sheet>** (chip in front of a sheet's site chips): every site on that sheet in one job; each item's site goes in front of its Item location ("HERMANUS WW PLANT – RASS PUMP HOUSE"). The job's site is the sheet's name, or for "Sheet1" the town all its sites share – else empty for the office to type.

## Job card – billed hours (rule)

- Non-quoted jobs (time record on; a quoted job – order nr from the office – has no time record): the client's TIME RECORD is in whole hours (`billHrs` in `cardTimes`, equipment/).
- **Travel** = travel one way from the time sheet × 2 (to site and back to the workshop), then rounded up to the next hour: 15 min → 1:00, 45 min → 2:00, 1:00 → 2:00.
- **Site hours** = time on site rounded up to the next hour; any part of an hour counts: 2:10 → 3:00, 1:00 → 1:00.
- **WORK HOURS = workshop hours**: extra work done at the workshop. Starts at 0:00; the technician fills it in. TOTAL = travel + site + workshop (older cards, where WORK was a copy of the site hours, keep their old total).
- Done per day. The real times show under the table on the phone; the technician can still tap a time to change it. The technician's daily time sheet keeps the real times (pay).

## Manual stacker (rule)

- Manual (hand-pump) pedestrian stackers have their own inspection / load test report (mstacker/, report numbers MS<job>.n), like pallet trucks and tippers. Same layout as every report; no SANS standard, so the SANS line stays empty.
- Checklist: mast, forks & structure; hydraulic (hand / foot pump, cylinder, release valve, oil); wheels, brake & handles; safety & markings; functional checks; load test (load test only).
- Like the forklift reports, the report has LOAD CENTRE and MAST HEIGHT (mm) in a row under SERIAL NO / LOCATION / SWL.
- An inventory item is a manual stacker when its description says stacker and manual / hand / pump, and not electric, battery, powered, reach, walkie or rider (or it already has a manual stacker report). It gets "Manual stacker – open a report" (Inspection / Load test) and a **load test certificate** (lifting machinery), with SEE REPORT MS….
- Electric pedestrian stackers stay on the forklift report (Electric stacker, S numbers) with the forklift / stacker certificate.
- Unlike pallet trucks and tippers, manual stackers are repaired: W / X items get the For quote box and the technician's copy.

## Certificates (rule)

- Load test certificate: lifting machinery – cranes, gantries, hoists, chain blocks, lever hoists, winches / Tirfors. With a report: SEE REPORT … under the remarks, no reason.
- Inspection certificate: lifting tackle, safety harnesses / lanyards, man cages (SANS 583:2015, SEE REPORT MC…, next inspection due, 3 inspection lines) and any other equipment that is not lifting machinery.
- Forklifts and stackers: their own certificate from the forklift report.
- Unsafe items that can't be repaired (shackles, round / web / wire rope slings, eye bolts, eye nuts, harnesses, lanyards, fall arrestors) are condemned: no further inspection lines and a faint red CONDEMNED / REMOVED FROM SITE watermark across the certificate; repairable items (man cages, chain slings, chain blocks, other equipment) keep their inspection lines.

## Equipment for quote (rule)

- Technician's copy for the office, never in the client's files: TECHNICIAN_Equipment_for_quote (equipment/ quoteDoc). Replace = condemned items counted per description / manufacturer / SWL / length or HOL with their item numbers; Repair = other unsafe items (what's wrong, report nr); Refurbish = items marked Refurbish.
- In the app: red link under the inventory download links when there are unsafe or refurbish items. In Admin: ⬇ Equipment for quote button, and in the Job PDF, All files zip and period export.

## Job card number (rule)
- In Admin's job form the Job card box always starts with **C**; the office types only the number and taps **N** (not quoted – hours are billed, the default) or **Q** (quoted – no hours billed). It is saved as e.g. C125300N or C125300Q.
- A job is still quoted when it has an order nr, whatever N/Q says (the hint under the box says so). An existing job opens split into its number and N/Q; a typed C is not doubled.
- The technician's **Unplanned job** form on the phone has the same C + N/Q box (14 Dec 2026). Office (planned) jobs keep their job card read-only on the phone; internal jobs have no job card. The box always shows the whole number. Test: tests/browser/tech-card.test.js.

## Inventory – downloads folded (rule)
- On the client's inventory (equipment/) the downloads at the bottom (Save PDF – whole job, zip, inventory PDF, certificates, Excel, By type / By site, Equipment for quote) are folded behind one small **⬇ Downloads** button (14 Dec 2026); tapping it opens them, tapping again folds them. Paper jobs the same. Tests open it with `#dlTog` first.

## Inventory – location type search (rule)
- The location picker on the client's inventory (an item's location, a new location, the selected items) has a search box at the top (14 Dec 2026): typing shrinks the list to matching locations, names starting with the text first, then the rest that contain it; spaces, dots and dashes are ignored ("amill5" finds "A-MIL.L 5TH FLOOR"). Enter picks the top match; text that matches nothing is added as a new location (**＋ Add "…" as new**); a name already on the list (any case) is reused, never copied. Test: tests/browser/loc-search.test.js.

## Combined tasks (rule)
- Task list (14 Dec 2026) also has **Inspection + Load test**, **Service + Load test**, **Installation / repairs + Load test** and **Breakdown + Load test**, saved as that text in `job.task`. `BC.taskParts`, `BC.taskHasInv` (any part Inspection or Load test) and `BC.taskAllIn` (every part in a list) decide: a job with an Inspection or Load test part gets the client's inventory and certificates (and the 3 / 6 monthly choice); billing follows the first (main) part – a Breakdown part always has hours; Materials used only drops when every part is Inspection / Load test; the card's work text and the email name every part ("Installed / repaired and load tested").
- Admin → Jobs: a finished job has **✎ Task** to change its task afterwards (old one kept in `taskWas`). Admin's downloads use the job's current task (`stampJob` sets the list's task from the job), so changing Installation / repairs → Installation / repairs + Load test makes its certificates. A job whose task gets no certificates has no ⬇ Certificates button, and the message says why. Test: tests/browser/combo-task.test.js.

## Inventory – auto item number (rule)
- An item without a serial nr has **🔢 Auto no.** (14 Dec 2026): the next number nobody at this client uses yet. Items of the same group that already have numbers set the style (SH 14 → SH 15, VEO-101 → VEO-102, via `BC.supNext`); with none yet, the type's code starts at 1 (`NO_CODE` in equipment/: SH shackles, EB eye bolts, EN eye nuts, RS / WS / CS / WR / SL slings, HK hooks, CB chain blocks, LH lever hoists, HO hoists, WT winches, BT trolleys, BCL beam clamps, PC plate clamps, LB load beams, CR cranes, MC man cages, FL forklifts, HN harnesses, LY lanyards, FA SRLs, LL lifelines, RE rescue, RP ropes, AN anchors; anything else IT). It steps past any number already used at the client: this job, the technician's other jobs and the office register. Needs the description first. Test: tests/browser/auto-no.test.js.

## Smoother app – 14 Dec (rule)
- **Reports on a job without Load test:** Admin → Jobs shows a yellow warning on a job whose task gets no certificates but has machinery reports (crane, forklift, man cage, pallet truck, tipper, stacker), with **＋ Add Load test** (after a confirm the task becomes "<main task> + Load test", old one kept in `taskWas`). Test: tests/browser/combo-task.test.js.
- **Small phones:** every technician screen is checked at 360 × 640 (tests/browser/small-phone.test.js): nothing may stick out past the screen; the job page puts the task label above the client's name, which wraps between words only; report headers hide the logo below 381 px; checklist counters don't wrap; equipment/ pop-ups scroll (max-height 100dvh) and the location search scrolls back into view when the keyboard opens.
- **Copy last** gives the copy the next free number (see "Inventory – auto item number") when the last item has a number.
- **Schedule – day numbers:** the phone's Schedule week shows each day of a job with its own number (`daysTextOn`); a job already started is not shown on past days it was not worked. Test: tests/browser/dayfix.test.js.
- **Save badge on weak signal:** when changes are still on their way after 20 s while the phone is online, the badge says "Weak signal · n waiting" and its note says they are kept on the phone (since when) and go by themselves. Test: tests/browser/save-badge.test.js.

## Job number box everywhere (rule)
- Every job number box has the C + number + N / Q box (15 Dec 2026): Admin's New job and the phone's Unplanned job (own code), and through `BC.cardBox(input)` in shared/app.js: Admin's Schedule a job with this inventory (`njCard`) and New paper job (`pjJob`), the phone's own schedule entry (`sCard`) and the Job no of the six report pages (crane, forklift, man cage, manual stacker, pallet truck, tipper). `BC.cardBox` hides the original input, which keeps the whole value (e.g. C125301N) so each page's own code works as before; the visible box is `<id>No`. `BC.cardParts` / `BC.cardOf` split and join. Paper jobs' certificates then read C7101N/1, like normal jobs. Test: tests/browser/card-caps.test.js.

## Inventory – capitals (rule)
- On the client's inventory every item's text is in capitals (15 Dec 2026): typing (item no, description, manufacturer, attachment serial / SWL) and new locations (`addLoc` → `UP`) are saved in capitals; old entries typed in small letters show in capitals on the screen (CSS text-transform, item headings, the client inventory table) and in the inventory PDF / Excel, by-site lists, quote list and certificates (`upL(l)` copies the list in capitals; nothing saved is changed). Unsafe reasons and remarks stay as typed. Test: tests/browser/card-caps.test.js.

## Office backup – own window (rule)
- print/bc-backup.ps1 (15 Dec 2026) opens Admin's backup with `--new-window`, so it never lands as a tab in a window someone is working in. It notes every visible window before it starts (`BcWin.All`) and only minimises / closes a window that was not there before and whose title starts with "BC Backup"; a backup tab inside an existing window is left open (noted in the log). Before, closing "the BC Backup window" closed the office's own Chrome window with all its tabs. Keep .ps1 / .bat / READ ME files with Windows (CRLF) line endings.

## Move a job (rule)
- Admin → Jobs (15 Dec 2026): **⇄ Move** next to ✎ Edit on planned jobs and on started jobs over several days (not done, unplanned or internal). A planned job gets a new start date (removed days and the holiday answer are cleared; the holiday question is asked again for jobs over several days) and optionally another technician. **→ Next working day** skips weekends and public holidays. A started job keeps its date, worked days and technician; only the days still to come move: the work days between the last day worked and the new date go into `job.skip` (`moveRest`). `movedFrom` keeps the old date. Test: tests/browser/move-job.test.js.

## Supply – inventory list (rule)
- A supply's ⬇ Inventory list PDF and Excel (17 Dec 2026) show the client's whole inventory from Client inventories (the shared register, matched by `BC.custKey`), with the supply's items added in their groups and **NEW ITEM** in the REPORT column (`supWhole(l)` in equipment, used by listDoc / listXlsx). Old items keep their location and result (unsafe in red). The supply's certificates stay supply-only. Test: tests/browser/supply.test.js.

## Supply – numbers (rule)
- Supply items (15 Dec 2026) show **🔢 Auto no.** even when a number is filled in: the next free number for the client in their own style (also counting the office list's numbers, `l.supNos`). The supply form's job number has the C + N / Q box; `supKey` treats 7002, C7002N and C7002Q as the same job. Test: tests/browser/supply.test.js.

## Client inventories – reports (rule)
- Admin → Client inventories (15 Dec 2026): an item whose report number is F… / S… (forklift / stacker), CR… (crane / hoist), MC… (man cage), MS… (manual stacker), PT… (pallet truck) or TP… (tipper) has **⬇ Report**. `regReport` finds the newest saved report with that doc no among the technicians' items (`listKindOf`, cached in `S._repc`, looked up again once when not found) and builds its PDF with the report page's own `buildPdf` (hidden tool). Not found → a message that the phone may not have sent it yet. Test: tests/browser/reg-report.test.js.

## Client inventories – after repairs (rule)
- ✎ Edit on a client's item has 🔧 After repairs: Condition Safe / Unsafe, Repaired on (required; today when the condition is changed), Repair job no, Repaired by (a technician) and, for Unsafe, why (required). Saved in the correction document as `repair: { status, reason, date, job, by, byName }`.
- Repair certificate numbers (23 Dec): per repair job C125500N/1, /2, /3 … in the order the repairs were saved (`numberRepairs`), after the job's own certificates if it has any. The number is kept with the repair (`n`, `nj`), so it stays the same when more items are repaired or the repair is corrected; another repair job gives a new number. No repair job no: the item keeps its last certificate's number.
- Repaired by (23 Dec): everyone on the Technicians list, also those without the app (saved as `rec:<id>`), then app users who are not on it (`repTechs`) – in ✎ Edit and in the big ✎ Edit list. The certificate takes their name, signature and LMI number from that list; with an own LMI number no understudy, else the understudy of the item's last certificate stays. Nobody's signature saved: the choice says so.
- BC.applyRegEdits puts it on the item: status, reason (cleared when Safe), not condemned when Safe, resDate = repair date. A technician's job on a later day still wins.
- The inventory shows "🔧 Repaired <date> · <technician> · job <no>". 📄 Repair cert (Safe items) makes the certificate from the item's last certificate's job (or the item alone): one item, status SAFE, test date = repair date, certificate number on the repair job no (below), in the chosen technician's name, signature and LMI, previous test date = the last test. 📄 Cert keeps giving the certificate of the last job; older ones come from the jobs themselves.

## Certificates per group (rule)
- Admin → Control room → Descriptions → Certificates (17 Dec 2026): per group **Standard rule** (load test certificate for lifting machinery, inspection certificate for tackle, harnesses, man cages and the rest), **Load test certificate** or **Inspection certificate**. Saved in settings/descNames `certKind[group] = 'lt' | 'insp'`; `isInspCert` / `isCertItem` in equipment follow it (`BC.certKindOf`), so the phone, Admin downloads and the Print run agree.
- It only decides which kind is made when certificates are made (annual load test, new items on an inspection). The 3 monthly / 6 monthly inspections still sign the existing certificate; no extra certificates.
- Forklifts & stackers are in the list too (never leave them out). Standard rule / Load test = the certificate from the forklift load test report; Inspection certificate = an item inspection certificate instead, and the forklift report's certificate is not made.
- Test: tests/browser/std-edit.test.js.

## Remove a standard name (rule)
- ✕ on a Standard names row sets settings/descNames `std[NAME].removed` (18 Dec 2026): the name leaves the table and `BC.stdList` no longer uses it; removed names are listed under the table with ↺ to bring them back. Test: tests/browser/std-edit.test.js.

## Descriptions page layout (rule)
- Order: Standard descriptions (try a description), Your own names, Groups, Certificates per group, Learned from your fixes, Standard names; every box folds from its heading, remembered per computer in localStorage `bco-desc-fold` (18 Dec 2026).
- Own names pull through: they show first in the Standard names table (marked own, same fields), and an own name without a group gets its own group named after it (`BC.ownGroupOf`, e.g. GEARBOX LIFTER → Gearbox lifter) – listed in Groups ("from your own name", can be renamed) and in Certificates per group, and used by `BC.stdGroupOf`.

## Inspection certificate title (rule)
- Every inspection certificate (fall protection / harnesses, man cages, other equipment) is titled INSPECTION CERTIFICATE, and its line under the title reads "INSPECTION CERTIFICATE IN ACCORDANCE WITH …" (18 Dec 2026). Lifting tackle keeps "CERTIFICATE OF TEST AND INSPECTION …" and lifting machinery "CERTIFICATE OF THOROUGH INSPECTION …".

## Tidy – its own page (rule)
- 29 Dec 2026 (user): 🧹 Tidy is only in 🎛️ Control room → 🧹 Tidy (until 1 Jan 2027 in Settings), and only the owner sees it. Gone from Client inventories (button, "Tidy all clients", the ✓ / 🧹 marks), ✎ Edit list and paper jobs. To check moved here from Descriptions (other admins no longer see it). Imports still come in tidied.
- Show = all clients, or one client.
- ❓ Not recognised: wordings the app doesn't know, and names only remembered from a correction by hand that are in none of the groups. "Name it" asks Name on the list, Which group? (only when the name is new; ＋ New group…) and Also written as. ✕ = remove from the inventory, or only off this list.
- Saving (`askName`): a new name goes to the groups (`custom`). The wording, and each line of Also written as, is one whole wording, commas and all; it is remembered exactly (`learned`), never as a loose word that can fit other items (30 Dec: ROPE, TIRFOR, STEEL ROPE was cut at its commas and ROPE also fitted the wire rope slings). Nothing else changes: a wording that already had a name keeps it, also when the new name happens to fit it (it is remembered under its old name). The items change at every client and a make, SWL, length or size in the old words goes to its own empty box. `BC.commaFix` takes the pieces that 29 Dec (B)/(C) saved out again, once (`cfg.comma`).
- ✏ Ready to tidy: every wording that can get a name from the groups. Nothing is ticked beforehand; ▸ shows the items, each with its own tick; ✎ gives a wording another name (also one of the fixed answers in BC.DESC_DECIDED: `cfg.redo` lets the owner's choice win). Change saves one correction document per client.
- 📌 Keep as is (user, 29 Dec: some items are custom): on both lists and in the Name box. The wording goes to descNames.keep: it stays as written on every client, also in imports (`BC.tidyRow` returns null, `list.keep`) and in Find copies. Kept as is (n) at the bottom, ↺ Undo puts it back.
- The owner corrects an item on a client's inventory (✎ Edit, ＋ Add, Edit list) with a description that is not exactly a name in the groups → the same box at once (`askNew`); Later = it waits under Tidy. The other admins are never asked.
- Test: tests/browser/tidy-page.test.js.

## Tidy – the main item (rule)
- 20 Dec 2026: BC.stdHit picks the standard name: (1) the office's learned fix for that exact wording; (2) the main item = the text before C/W / WITH / COMPLETE WITH (SINGLE LEG CHAIN SLING C/W BOW SHACKLE → CHAIN SLING 1 LEG; HYDRAULIC BIN TIPPER C/W SPREADER → BIN TIPPER), unless a combined name that holds the main item matches the whole text (A-FRAME C/W 2x CRAWLS (MOBILE) → MOBILE A-FRAME, CRAWL); (3) a more exact standard name that starts with the found one wins (FULL BODY HARNESS → FULL BODY HARNESS C/W DOUBLE LANYARD). Curly quotes count as plain ones (“D” SHACKLE). Gantries C/W beam / crawl / hoist become GANTRY CRANE, <hoist>.
- Learning: a hand correction is learned only when the standard names don't know the old wording (learnDesc); a fix to an item that already has a standard name stays on that item. The three overhead crane rules (OVERHEAD CRANE, OVERHEAD CRANE ROPE HOIST, SINGLE GIRDER CRANE C W HOIST 7MM) are taken out of Learned once (LEARNED_DROP, office's yes 20 Dec). Tests: tests/browser/tidy-desc.test.js, learned-drop.test.js.

## Clean-up 20 Dec (rule)
- Job card numbers: one matcher, BC.cardCore (capitals, no spaces, no leading C) – used by Admin, the inventory and the time sheet; "C 125110N", "c125110n" and "125110N" are one job. (Certificate numbers still keep the job as typed.)
- Item boxes: one rule, BC.itemKind(desc, group) – Length for slings (by word or sling group), Height of lift for fall arrestors, Size (thread) for eye bolts / eye nuts; BC.EB_SIZES; used by the job and Admin's edit box.
- Reports by number: one finder in Admin, findReports (⬇ Report, 📋 Current reports, History); loadProgress fetches the six report kinds in one loop.
- Removed unused old code (old time sheet tabs / Today screen, old Admin certificates and jobs export, two helpers).

## Client inventories – current reports and history (rule)
- 20 Dec 2026: 📋 Current reports (n) on a client (or a site) puts every item's own report in one PDF (currentReports; found by number like ⬇ Report, newest saved copy; reports typed only on a paper job or not sent yet are left out and counted).
- 🕘 History per item (data-reghist): every saved job of the client that listed the item (matched by its key, its item no and a replaced item's old no), newest first – result (Safe / Unsafe + reason / Not found on a finished job), job type, job no, technician, report no, certificate no, signed line – plus the office's corrections, additions and repairs / replacements. 🕘 History per client (regHist): every saved job (site filter applies) with item counts and ⬇ Inventory / 📄 Certificates / 📋 Reports made again from the saved job. Nothing new is stored: all read from S.regSrc (buildReg). Tests: tests/browser/reg-history.test.js, reg-report.test.js.

- **Client history – timeline (rule, user 27 Dec 2026).** 🕘 History (client and item) is a timeline, newest first, the year above its first event, a dot per event: green safe, red unsafe, amber repair, grey not found / not signed off. Every certificate opens on its own inside the app with ⬇ Save (`data-h1`, `certBtn`, `viewFile`): on a client under each job's "Each certificate", on an item at its event; a line signed on an existing certificate opens that certificate; reports open the same way.
  - The office's corrections are not shown in the history (an item only added by the office, without a job, shows Added to the list). A repair that was corrected shows once, as it is now; repaired again on another job and later day keeps the earlier one (`past`, `histRepairs`).
- **Repair certificates say Safe (rule, user 27 Dec 2026).** A repair / replacement certificate is SAFE and starts clean: inspection lines signed before the repair (also an UNSAFE one, with its CONDEMNED stamp) stay on the old certificate only; later ones go on its first lines (`signsFor`, `r.repaired`). On the list a repaired item that is Safe has only its 📄 Repair / Replacement cert; the old certificate is in the history. A replaced item can be signed on again at the next inspection.
- Repairs and replacements (🔧 After repairs) show in 🕘 History as their own line per repair date and job, among the jobs by date: the items repaired / replaced, 🖨 Updated inventory (the list as it is now) and 📄 Repair / Replacement cert for each item now Safe.

## Client inventories – keep your place (rule)
- 20 Dec 2026: opening a client remembers where the list was (regSpot: scroll and client key, also in sessionStorage bco-reg-spot so it survives ✎ Edit list's reload). ← Back, the browser's back and coming back from ✎ Edit list scroll the list back there (regBackSpot) and mark that client with a yellow ring for a few seconds. Test: tests/browser/reg-spot.test.js.

## Client inventories – the edit box (rule)
- 20 Dec 2026: Admin's ✎ Edit / ＋ Add item box follows the job's rules: Manufacturer (not Make; suggests from BC.makeList), item no, description, manufacturer and location in CAPITALS (site stays as written so it matches the client's other items), descriptions suggest the standard names, Length (m) only for slings, Height of lift (m) only for fall arrestors, Size (thread) only for eye bolts / eye nuts (reKind; the boxes change when the description changes). A box that is not shown changes nothing; only fields in BC.REG_EDIT_FIELDS are saved. The client's list says Manufacturer. Tests: tests/browser/reg-edit.test.js, regedit.test.js.

## Client inventories – after replacement (rule)
- 19 Dec 2026: items under the condemned rule (BC.isNoRepair: lifting tackle, slings, harnesses, lanyards, fall arrestors – the same test as condemned) can't be repaired, so the after-repairs box says replace (BC.rpWords): 🔁 After replacement, Replaced on, Replacement job no, Replaced by, 📄 Replacement cert, file name …_replaced_<date>. It has New item no and New manufacturer boxes (they change the item's own item no and make); the repair record keeps oldNo / oldMake and the list shows "🔁 Replaced <old no> <date> (was <old make>)". Same in Admin's ✎ Edit box and on the ✎ Edit list page. Repairable equipment keeps 🔧 After repairs. Tests: tests/browser/reg-edit.test.js, repaired.test.js.

## Easier screens, 19 Dec (rule)
- Home – one Reports tile: the report tools (href with ?reports=1) sit behind one Reports tile that opens a list of links (remembered per tab in sessionStorage bco-rep-open).
- Admin – Jobs list: the Time column shows only when a job on the list has a planned time. The search box has one magnifier (the box's own icon; no 🔍 in the placeholder).
- Admin – one Files button per job: a job's downloads (inventory, Excel, certificates, 👷, reports, report & time card, time sheet, quote, Job PDF, All files) fold behind "⬇ Files (n)" (filesMenu); one download alone stays a plain button. The browser tests open the menus (window.__filesOpenAll in the fake-firebase harness).
- Bigger buttons for gloves: report marks ✓ / W / X / N/A are 48 px, 8 px apart (on a phone they go on their own line under the item's name; per-part marks 44 px); inventory Safe / Unsafe 56 px high, 12 px apart; time sheet A / W / X 52 px, 10 px apart. Test: tests/browser/easy-two.test.js.

## Tidy – the office's decisions (rule)
- BC.DESC_DECIDED (shared/app.js): the office's name for each exact wording from the equipment descriptions sheet (21 Dec 2026). It comes first in BC.stdList – before the office's learned fixes and the standard names. Add new decisions there.

## Client inventories – updated inventory PDF (rule)
- 🖨 Inventory PDF on a client's page: the client's list as it is now (corrections, repairs and replacements in), in the job inventory list's layout (census, by type, lowest to highest SWL), dated today. Repaired items show REPAIRED <date> JOB <no>, replaced ones REPLACED <date> in REPORT; unsafe items stay red; not found items are left out; a chosen site prints only that site.

## Client inventories – fast save (rule)
- A correction (✎ Edit, Edit list, Tidy) shares only that client with the technicians (Cloud.putRegisterClient: its parts written, its old extra parts removed). The other clients are not read or written again. A full ↻ Refresh / build still shares the whole list.
- New wordings learned from a save go in one write, in a queue, so two saves at once can't lose a learned wording.

## Admin – Jobs, week by week (rule, 23 Dec 2026)
- Admin → Jobs shows one week at a time, Monday to Sunday, with ‹ › and "This week" (like the phone's Schedule). It opens on this week; back from another page (an inventory, a report) within half an hour it is still on the week you were in. The choice "All jobs, also older" is not remembered.
- All seven days show, also days without jobs ("Nothing planned"). A job of several days shows in every week it runs in.
- Unfinished planned jobs of last week are mentioned above the days ("⏳ n jobs from last week not finished – show").
- Finding a job (search, Needs attention) or scheduling / moving its date in ✎ Edit goes to that job's week. Changing week clears the ticked jobs, so nothing is removed that can't be seen.
- Reports are read for the week on screen (loadProgress).

## Speed (rule)
- BC.stdGroupOf remembers its answer per settings object and wording (BC._sgMemo), and BC.stdCfgFix per settings object. A settings object that is changed in place (the Descriptions editor) is passed as a fresh copy.
- Admin asks every user's items of one kind at the same time (eachUser), and handles them in the users' order.
- Measured 21 Dec 2026 on the backup (103 clients, 3,740 items): Client inventories list 11 s → 4 s on a normal PC.
- Job progress (loadProgress): signatures and inventory progress for every job from the lists already fetched; the reports only for the jobs on screen: from 8 days ago, or not finished, in the week shown, or all with "All jobs, also older". Their reports are fetched by job number (Cloud.listKindOfJobs: the card as written, C+number, C number, number; 30 at a time); if the cloud refuses, all reports of that kind as before.

## Keep your place (rule)
- Every screen remembers where it was scrolled to and opens there when you go back to it: Admin (each tab, an open job, an open client – the client list keeps the client you opened on screen), the inventory page (each screen) and the time sheet (a screen you go back to). A new screen opens at the top.

## Client inventories – edit like a job (rule)
- 19 Dec 2026: Client inventories → a client → ✎ Edit list (per site when a site is picked) opens the inventory page in REG mode (equipment/?reg=<client key>; the list is handed over in localStorage bco-regedit-in and kept on this computer only, never in the cloud). Same layout and rules as a job: To do / Completed, groups (shown, not changed – groups come from ⚙ Settings → Descriptions), search, locations, select, + Add item, Copy last, Auto no., remove, standard names, makes, SWL check, Unsafe needs a reason, duplicate item numbers stop the save. Safe / Unsafe follows the after-repairs rules: a changed condition (or a new unsafe reason) needs the repair date (today filled in), with repair job no and who repaired it. 💾 Save changes lists what to fix first, then hands the changes back (bco-regedit-out) and Admin writes them in one go as the office's corrections (set / add / del / repair, learned descriptions too). Undo all throws the changes away; leaving without saving asks first. Test: tests/browser/reg-edit.test.js.

## Manufacturer from the description (rule)
- 18 Dec 2026: 🧹 Tidy and imports put a make named in the description into Manufacturer when it is empty or "Unknown" (BC.noMake: Unknown, N/A, -, none count as empty); a make already filled stays (misspellings fixed: BC.MAKE_FIX, e.g. GAINT → GIANT). Known makes (BC.makeList): BC.MAKES + every make typed in a Manufacturer box on the client inventories (BC.seenMakes; Admin regMakes, phone adds the client's own rows) + the office's own (settings/descNames.makes), less removed ones (makesOff). Whole words, longest first; "3m" in a description is a length, never the make 3M. Length also reads 2 M / 2 meters / metres; Length, Size and SWL are filled when "Unknown" too. Admin 🎛️ Control room → Descriptions → Manufacturers lists them (✕ remove, ↺ bring back, + add). Test: tests/browser/tidy-desc.test.js.

- Admin → Control room → Descriptions → Manufacturers lists the makes A–Z under letter headings, in compact rows with a ✕ each, with a Find box and the count. Removed makes are listed A–Z to bring back.

## Cranes keep their hoist (rule)
- 18 Dec 2026: overhead cranes, jib cranes, gantry cranes, monorails, davits, A-frames, mobile A-frames and load beams keep the hoist named in the description, joined with a comma, never C/W: OVERHEAD CRANE, CHAIN HOIST; JIB CRANE, CHAIN BLOCK; OVERHEAD CRANE, ROPE HOIST, CHAIN BLOCK (in the order written). Hoist kinds: ELECTRIC CHAIN HOIST, CHAIN HOIST, CHAIN BLOCK, ROPE HOIST, AIR HOIST, ELECTRIC HOIST, HOIST (only when nothing more exact). No hoist named → the plain name. Group stays the crane's (BC.HOIST_SUFFIX). Code: BC.STD_HOISTED, BC.hoistsOf. Test: tests/browser/tidy-desc.test.js.

## Beams and A-frames with crawls (rule)
- 18 Dec 2026: CRAWL BEAM is renamed LOAD BEAM, CRAWL (`BC.STD_RENAMED` carries the office's changes and learned fixes over: `BC.stdCfgFix`). Combined items get one name, checked first: MOBILE A-FRAME, CRAWL, CHAIN HOIST / CHAIN BLOCK; MOBILE A-FRAME, CRAWL; A-FRAME, CRAWL, CHAIN HOIST / CHAIN BLOCK; A-FRAME, CRAWL; LOAD BEAM, CRAWL, CHAIN HOIST / CHAIN BLOCK (only when the description starts with the beam or crawl, so gantries are not caught); MOBILE A-FRAME. A chain hoist and a chain block are different items: CHAIN HOIST is its own standard name (Hoists); CHAIN BLOCK stays CHAIN BLOCK. Test: tests/browser/tidy-desc.test.js.

## New standard names from all client inventories (rule)
- 18 Dec 2026: 39 standard names the office ticked (Sheet "Equipment descriptions – all client inventories", tab Suggested names) – SHELVING, (MOBILE) STAIRCASE, FIXED / CAT / STEP / EXTENSION LADDER, WORK PLATFORM, MOBI JACK, TRESTLE, AXLE STAND, BOTTLE / GEARBOX / ENGINE / HYDRAULIC / MECHANICAL / TOE JACK, JACK, BUS LIFTER, LIFTING TABLE, TILT TABLE, STACK LIFTER, SNATCH BLOCK, MAGNETIC LIFTER, HAMMERLOCK, LIFTING LUG, CABLE CLAMP, GOODS CAGE, LIFELINE, TRIPOD – plus more words on OVERHEAD CRANE (underslung, single girder …), CHAIN SLING (leg chain, choke chain), PLATE CLAMP (plate grab), MASTER LINK (oblong), MAN CAGE (man lift cage/frame), LEVER HOIST (leaver), SPREADER BEAM (spearder), harnes. New groups: Shelving & racking; Staircases, ladders & platforms; Jacks & stands; Lifting tables; Snatch blocks; Goods cages. GANTRY CRANE is checked before OVERHEAD CRANE. Words are plain (no code) so the office can edit them. Left out on purpose: MOBILE CRANE, DECOILER, LOAD CELL, TAIL LIFT, CAR LIFT. On the 18 Dec backup: 3,282 of 3,354 items known.

## Tidy keeps the details (rule)
- 🧹 Tidy (18 Dec 2026): an M thread size (M16) of an eye bolt / eye nut / shackle / swivel / hook goes to `size` (also saved by Client inventories corrections: `size` is in `BC.REG_EDIT_FIELDS`); FULL BODY HARNESS C/W DOUBLE LANYARD and C/W LANYARD are standard names (Harnesses group); makes ILULA, BOVA, IRONMAN, STARKRAFT, PROSTAR, TEREX, STAX; legs from "2-LEGGED", "4 LEGS", "SINGLE LEG"; "D" SHACKLE / D-SHACKLE / D SHACKLE → SHACKLE DEE. Standard names with signs (C/W, A-FRAME) find their group by key. Checked against the 18 Dec full backup (3,354 items). Test: tests/browser/tidy-desc.test.js.

## Own groups (rule)
- Edit and remove groups (18 Dec 2026): any group can get another name shown (settings/descNames `groupNames[group]`, used by `BC.groupName` – inventories, the inventory list PDF, Group lists). ✕ deletes an own group; a standard group is switched off (`groupOff`): it leaves the lists and `BC.stdGroupOf` / the inventory's automatic grouping pass it over, so its items find their group the normal way; ↺ brings it back.
- Admin → Control room → Descriptions → Groups (18 Dec 2026): the office adds its own groups (settings/descNames `groups`); `BC.groupList(cfg)` = the standard groups + these. Every Group list there ends with + New group…; own groups show in Certificates per group and in an inventory item's Group list. ✕ removes one (names that used it go back to their standard group).

## Move a job – the day picked (rule)
- On the phone a job carried on from an earlier day (`cont`) shows today only when the office did not move it: today in `skip`, or a later day in `add`, means it waits for that day (18 Dec 2026). Test: tests/browser/move-sat-phone.test.js.
- ⇄ Move uses the date picked, also a Saturday, Sunday or public holiday: such a day is kept in `job.add` and `BC.jobDays` counts it as a job day (18 Dec 2026). Next working day still skips weekends and public holidays. Test: tests/browser/move-job.test.js.

## Standard descriptions (rule)
- The whole Standard names table is editable (17 Dec 2026): name, group, words (plain words, comma between them, * = anything in between) and Use (switch a name off); ↺ puts a row back. Saved in settings/descNames `std[NAME] = { name, group, words, off }` with only what differs; old `extra` words are shown in the words box and moved into `words` when the row is edited.
- Every Excel import (new jobs, paper jobs, client inventories) gives each item its standard name (BC.STD_NAMES in shared/app.js, checked top to bottom): "crawl beam", "load beam complete with crawl", "CRAWL BEAM - KITO - LOAD TEST DEFLECTION" → CRAWL BEAM. A known make goes to Manufacturer; an SWL in the description to SWL and a sling's length to Length (only when those are empty); chain and wire rope slings keep their legs (CHAIN SLING 2 LEG). Unknown descriptions stay as typed. The import preview shows "was: …".
- Each standard name has a fixed group (BC.STD_GROUP: CRAWL BEAM → Crawl beams, SCISSOR LIFT / CHERRY PICKER → MEWPs …); the office's own names have the group the office picks.
- The office's list is settings/descNames: { custom:[{ name, also, group }], extra:{ NAME:[words] }, learned:{ 'OLD TEXT':'NAME' } } – checked in the order learned, own names, extra words, standard list. Edited in Admin → 🎛️ Control room → Descriptions. Technicians may read it (firestore.rules) for the groups.
- Learning: a description corrected by hand in Admin (✎ on a client's inventory) is remembered – the same old text gets the new name on the next import or tidy. ✕ in Settings forgets it.
- 🧹 Tidy descriptions: see “Tidy – its own page” (29 Dec 2026); no longer on a client's inventory or a paper job.

## One logo, one picture per machine (rule)
- 2 Jan 2027: every report page and report PDF uses the dark blue wide logo, the same as icons/logo-wide.jpg (inventory, equipment for quote, time card). In the report pages it is built in (const LOGO) at 900 × 464, so the text beside it keeps its place.
- 2 Jan 2027: one round logo, icons/logo.png (a white circle, clear corners), on every screen; PDFs get it from BC.roundLogo() in shared/app.js. No page keeps its own copy. The phone's app icons are made from it with tools/build-logos.py.
- Each machine (crane / hoist, forklift, man cage, pallet truck, hydraulic tipper, manual stacker) has one drawing: the one on its home screen tile. The job page (ICON in timesheet) and the inventory (FL and MI in equipment) use the same drawing. ⚙ is only for Settings.

## App icons (rule)
- 2 Jan 2027: one icon set for the whole app, BCO Icon Concept R2 (ChatGPT's designs, accepted by the owner). The drawings are in icons/r2, one SVG each. Christmas stays as it is (see "Christmas look"); logos are not part of the set.
- The signs in the app's text (✓ ✎ 📍 🧹 …) stay ordinary characters in the code. The small font icons/bco-icons.woff2 (family BcoIcons, loaded by shared/app.js) draws them in the colour of the words around them. Every font list on a screen starts with BcoIcons; emails and PDFs never use it. If the font is missing, the phone shows its own signs.
- New or changed sign: put the SVG in icons/r2, add it to MAP in tools/build-icon-font.py, run that script, and copy the characters to unicode-range in shared/app.js. tests/browser/app-icons.test.js checks it.
- Drawn icons (home tiles, bottom menu, machines, save badge) use the same drawings, written in the page.
- ✓, ✕, ＋ and the fold arrows have a thicker line, so they are easy to see on site. Machines in the inventory are 22 px.

## What's new (rule)
- Admin shows a 🆕 What's new box the first time it opens on a computer after an update: the changes since that computer last looked (only the latest on a computer that never looked). "Got it" remembers the version; 🆕 at the top opens it again.
- The technician's phone shows the same box once after an update (time sheet page, bco-news-seen-tech), with only the versions that have technician changes.
- Every release adds an entry at the top of shared/news.js: v = the "App version" text, office = the changes the office will notice, tech = the changes technicians will notice (left out when none), in short plain words.

## Standby callout (rule)
- A callout has its own sheet on the technician's phone (📞 Standby callout on the start screen and under + Unplanned job; no vehicle check or Start day needed): left home (time + odometer at home), the job (customer, job no., site, order nr, contact, what's wrong), arrived on site, left site, work done, home (time + odometer at home).
- No job card number at night or on a holiday: the job no. is the client's name and a number (DISTELL 01, DISTELL 02 …), filled in on arrival when empty.
- The client signs the normal sign-off page on the breakdown job card: no inventory, no File updated / New file needed (STANDBY CALLOUT in that box), work done filled in with "Standby callout.", the problem and the work (no leaving time). No time record on the card: its day says CALLOUT – N HOURS, worked out when the client signs: travel one way × 2 + site time up to signing, each rounded up, 4 hours at least.
- A callout can have an assistant (the same list as the day sheet); it shows under the technician on the callout sheet, in Admin and in the export.
- The client pays 4 hours minimum; more only when travel (one way × 2, rounded up) + site time (rounded up) go over 4. The callout sheet PDF shows this.
- The technician's pay: real times from home and back, at the normal rates (overtime, double time after midnight, Sundays and public holidays); in History, the pay period and the hours report.
- The callout's kilometres stay on the callout sheet; the morning start-up takes its first odometer from the last day sheet.
- Admin → Email: signed callouts are listed with the other signed-off jobs (Waiting / ✓ Emailed); Send now emails the signed job card (subject "Callout job card"); the office's record is settings/coMail (no office job is made). A waiting callout email shows in Needs attention.
- Admin: 📞 Standby callouts box on the Jobs tab (last 14 days) with ⬇ Job card (signed client copy) and ⬇ Callout sheet; a Callouts sheet in the jobs export.

## Admin – needs attention (rule)
- The Jobs tab starts with a Needs attention box for the last 30 days (not unplanned or internal jobs): jobs with reports but no Load test task, finished jobs not signed by the client, emails waiting, finished jobs not printed yet, and a due backup.
- On a phone the job buttons sit under the line's text, wrap their words and never overlap.
- Tapping a job opens it in the list and flashes it; the other lines open the Email, Print run or Export page. With nothing open it shows "✓ Nothing needs attention".

## Admin – search (rule)
- One search box under the tabs finds jobs (job card with or without C and N/Q, customer, order no, site, technician), clients in the client inventories, and items by serial, report no or description. Tapping a result opens it.

## Admin – schedule the next one (rule)
- 📅 Next on finished Load test, Inspection and Service jobs books the next one: Load test 12 months, Inspection 3 months (6 when the job is 6 monthly), Service 6 months; weekends and public holidays move to the next work day.
- It opens the job form filled in (client, site, technician, task, contact), with the job card and order number left empty; Load test / Inspection jobs carry the client's inventory list.

## Remove a day (rule)
- Admin → Jobs (14 Dec 2026): every day row of a job over several days has **✕ Remove day** (not on a day already worked, the day it is busy on, a done job or a one-day job). After a confirm the job gets one day shorter and its other days stay: the first day → the job starts on its next day; the last day → `days` − 1; a day in between → `days` − 1 and the date goes in `job.skip`. `BC.jobDays` leaves out `skip` dates (Admin, the Runs until hint and the phone's schedule). Test: tests/browser/dayfix.test.js.

## Time sheet days on the schedule (rule)
- A day with a filled-in time sheet always shows on the schedule (14 Dec 2026). Admin → Jobs: internal jobs (Workshop, Office …) are read-only rows marked **Internal · time sheet** with ⬇ Time sheet (day), and a sheet without jobs shows **Time sheet – no jobs** (no sign-off line, no time card, not in the customer list or inventory jobs). Phone → Schedule: the sheet's jobs that are not on the schedule (internal ones too) show under that day; tapping opens the day's time sheet. Test: tests/browser/dayfix.test.js.
- They are not jobs: the day's heading in Admin → Jobs counts only real jobs and names the rest apart ("3 jobs · 1 internal · 1 time sheet without jobs"; 22 Dec 2026). Test: tests/browser/day-count.test.js.

## Public holidays (rule)
- South African public holidays (`BC.holidays` / `BC.holidayName` in shared/app.js; a holiday on a Sunday moves to the Monday) show with 🎉 and their name on Admin's schedule day rows and on the phone's Schedule week (14 Dec 2026).
- Runs until: the hint warns when a holiday falls inside the job.
- Saving a job over several days with a public holiday on day 2 or later asks the office: **Move it up – skip the holiday** (`job.skipHol = true`: the job's days skip public holidays, so it finishes later) or **Keep it – work on the holiday** (`skipHol = false`), or Cancel. Asked once; changing the date or the last day asks again. The working days come from `BC.jobDays` (Admin `jobDays`, phone `workDays`). Test: tests/browser/holidays.test.js.

## Signed on paper (rule)
- A job the client signed on a paper job card: on the phone, History → ✍ To sign → **✓ Signed on paper** on that job. It leaves the To sign list; nothing is emailed.
- **No signature needed** (23 Dec 2026) next to it: a short stop or a delivery nobody signs (`paperSigned.none`); same effect, the office sees "No signature needed". The time sheet's hours and km stay.
- It is marked on the technician's time sheet job (synced), so Admin → Jobs shows "✓ Signed on paper" on it. The job's page on the phone shows "Client sign-off: Signed on paper" with **Undo**, which puts it back on To sign.

## Inventory – manufacturer and description in capitals (rule)
- On an inventory item the **Description** and the **Manufacturer** are type boxes: start typing and the matching manufacturers show under it (those starting with the letters first, at most 8); tap one. A new manufacturer: press Enter or "＋ Add". Escape puts back what was saved.
- Manufacturers are one list in capitals: "Prostar" and "PROSTAR" are the same, so there are no copies. Manufacturers and descriptions are saved in capitals as they are typed; older items show their manufacturer in capitals (the PDFs already print capitals).

## Inventory – big lists in pages (rule)
- An open group on the inventory page shows its items 10 at a time, with "Show 10 more · n left in this group" under them, so a client with hundreds of items stays quick on the phone.
- A searched item and an item just added are always shown. PDFs, Excel and certificates still list every item.

## Admin – job form and client page (rule)
- The job form runs 1 · Client (Customer, Site, Contact, Client email, Order nr), 2 · Job (Task, Date, Runs until, Technician, Job card), 3 · What to do.
- Customer suggests every client from earlier jobs and the client inventories. Picking a known client fills an empty Site, Contact and Client email from the client details, else that client's latest job (never over what the office typed).
- A client's page (Client inventories → client): name and last update, then Current certificates and Census Excel; then "Schedule a job with this inventory"; then the Items (search, add, edit); then the client's settings (inventory list layout). Help texts sit behind ⓘ.

## Technician screens – quicker start of day (rule)
- Vehicle check: "✓ All good (A)" rates all five parts A in one tap; any part can still be changed after.
- Today's sheet shows "Sheet for today · Other day ›"; the date box only appears after tapping Other day (or when another day is open, with Back to today), so it is not changed by mistake.
- A job loaded by the office opens as a summary: Start job first, then the Client's inventory button, then a card with the customer, job and order no, task, when, site, contact, What to do and notes. Only the technician's own jobs show as a form.
- Back up / Restore moved from History to Home → My profile ("Back up / restore my time sheets"), which opens the backup screen in the time sheet.

## Christmas look (rule)
- From 1 Dec to 6 Jan every year the app switches to its Christmas look by itself, on the phone and in Admin. The navy and yellow stay. Every top bar gets a Santa hat sitting on the logo itself (wherever the page puts the logo; pages with only a back arrow get no hat), little Christmas trees and snowflakes along the top and a string of coloured lights along the bottom.
- The Home screen also gets a "Season's greetings from Blue Cranes" banner with Christmas trees, and gently falling snow (none when the phone asks for less motion). Taps go through the snow.
- Only the screens change. PDFs, reports, certificates, emails and the print run stay in the normal Blue Cranes colours.
- ?xmas=1 or ?xmas=0 in the address turns it on or off for checking.

## Admin – one time sheet per day, a job card for every job (rule)
- A technician has one time sheet per day. Admin → Jobs shows "⬇ Time sheet (day)" once per technician per day, on their first job of that day.
- Every finished job has "⬇ Report & time card" on its finish day (a Delivery / supply job: "⬇ Delivery note"), signed by the client or not, also jobs with no inventory (breakdown, delivery, service, unplanned).
- Not signed yet: the card is filled in as the sign-off screen would fill it (task, work done, order no, report to, time record from the technician's time sheet: breakdown always, quoted jobs none), without the client's name and signature. The same card goes in All files (zip).

## Inventory list – by site (rule)
- Some clients (e.g. Veolia) want their inventory list by site. Admin → Client inventories → the client → "Inventory list layout": Standard – by type, By item location, or Client's layout – by site. It is saved in settings/layouts ('loc' / 'site'; no entry = by type) and put on the client's jobs that are not done yet (job.layout), and on new jobs and paper jobs for that client.
- The technician can switch one job on its inventory page: "Inventory list: By type / By item location / By site".
- By site: each town under its own heading ("Gansbaai:"), each site centred under it, then the items. The town and site come from the Item location ("Town – Site – area" or "Site – area"); the ITEM LOCATION column shows only the area.
- Inside a site: by type, each type under its own light-blue heading ("EYE BOLTS · 2 ITEMS", as the standard list, 16 Dec 2026), then lowest to highest SWL. Certificate numbers keep the standard order. Excel the same.

## Inventory list – by item location (rule)
- Added 16 Dec 2026 (e.g. ATNS: STAR 1, STAR 2, SITE, WORKSHOP). Each item location gets a solid navy heading "ITEM LOCATION: STAR 1 · 3 ITEMS", in the order the locations are first met on the list; locations differing only in capitals or spaces are one.
- Under it the standard type groups (light-blue headings), lowest to highest SWL. Columns, REPORT column, red unsafe rows and the unsafe / not-found pages stay as the standard list. Certificate numbers keep the standard order.
- PDF and Excel the same (one sheet, the location headings across it). Tested in tests/browser/by-loc.test.js.
- Columns as the standard list, with the REPORT column. A finding (unsafe reason, SEE REPORT …, TO BE REFURBISHED) is in red bold under the description; the row itself stays black.
- The key line under the list reads "RED = UNSAFE FOR USE" (no "FINDING").
- Excel: one tab per town. The unsafe and not-found pages stay the same.

## Inventory (rule)

- Search box above the items (item number, description, make, location, report number).
- Item number in bold, the description underneath.
- Inside To do / Completed the items are grouped by type (man cages, cranes, chain blocks, lever hoists, hoists, shackles, eye bolts, eye nuts, round / web / chain / wire rope slings, harnesses, lanyards …); anything else is grouped by its description. The census PDF and Excel use the same groups, each with a heading.
- Inside each group the items go from the lowest to the highest SWL; items with the same SWL keep the order they were listed in (new items at the bottom of their SWL). Same order in the app, census PDF / Excel and certificate numbers.
- Certificate numbers follow the list: C<job>/<n> where n is the item's line on the inventory (by group, then SWL, then as listed; worked out each time – lineNos / certN in equipment/). The numbers are not printed on the census PDF / Excel. Forklift load test certificates get their line number too (flCertNo). The certificates PDF prints in that order.
- Groups can be renamed per job (l.gnames, shown in the app, search, PDF and Excel) and an item can be moved to another or a new group (r.grp; the automatic group still decides slings / certificates).
- Slings (web, endless round, chain, steel wire rope) have a length in metres: in the app, a LENGTH column on the census and a LENGTH line on the certificate (the description on the certificate leaves the length out).
- Fall arrestors (inertia reels, self-retracting lifelines, rescue devices) have a height of lift in metres: "HOL 10 m" in the app, in the LENGTH column on the census and a HEIGHT OF LIFT line on the certificate. Lanyards and harnesses do not.
- Man cages: W / X items have a For quote box (parts, repair notes); the technician's copy adds the quote page(s) (TECHNICIAN_Man_cage_reports_for_quote in Admin).

## Security (rule)

- New accounts get a "confirm your email" link; until it is opened the app shows the Confirm your email screen (existing accounts get their link once, by themselves). Jobs and Admin need a confirmed email – in the app and in firestore.rules (verified()).
- Signing out empties the phone / tablet (inventories, reports, drafts, photos, time sheet); everything stays in the account. If another account signs in on a device holding someone else's work, that work is cleared first (bco-owner).
- After a device was emptied, the next sign-in brings the person's inventories, saved reports and unfinished reports back from the account by themselves (BC.restoreDevice, flag bco-restore).

## Saving (rule)

- Two devices on one account: when the app comes to the front (or ↻ Sync now in the ☁ icon) every page fetches the latest from the server ('bc-sync' event). Time sheet days are combined field by field (ft) and job by job (jid, t, del) with BC.mergeSheet, on the phone and on the server (Cloud collection set merges sheets before writing).
- Save icon bottom left on every page (BC.saveIcon, Cloud.onSync): Saved / Saving… / No signal (kept on the phone) / Not saved.
- Inventories are combined item by item (BC.mergeList): every row has t (last change), deleted rows are kept in l.del; the newest result per item wins on the phone, between pages and on the server (Cloud.putItem merges equipment lists before writing). Reports only change their own item.
- The phone's small storage is written with BC.lsSet: if it is full, photos move to the photo store (IndexedDB bc-photos) and a red warning shows. Inventory photos live in bc-photos, not in localStorage.
- Opening an inventory puts back results that are in a saved report but missing on the inventory (repairFromReports). Small-equipment groups have "Mark all Safe".

## Client sign-off (rule)

- The sign-off is the Technicians Report and Time Card, like the paper card: customer, job no, site, order no, technician, report to, date, type of work (Inspection / Service / Load test), equipment, work done, materials used, file updated / new file needed, time record (from the time sheet, changeable), customer's certificate with print name and signature, email.
- A job with an order nr from the office (Admin) is a quoted job: the time record starts switched off (the technician can switch it on).
- The PDF (Report_and_time_card_…) is laid out like the paper card; it is in the job zip / whole-job PDF on the phone and in Admin (own button, Job PDF, All files).

## Sign-off – one review page (rule, 29 Dec 2026)
- The sign-off is one page: **Check before the client signs** (customer, then one line per part: Job, Equipment, Work done, Materials used, Client's file, Hours, Email to the client), then the Customer's certificate with the signature. ✎ opens a part to change it; its line changes while typing (`soSum`, `soRow`).
- A part that still needs something is yellow and starts open (work done empty, file questions not answered, hours on without times, no or a wrong email address); the top says "n to look at" or "✓ All filled in". It never stops the sign-off. No email address stays a reminder only – not all clients want emails (user, 29 Dec).
- Equipment is read only: safe / unsafe / not found, and the unsafe items with their reason (first 4, Show all). Not on a breakdown or a delivery. Tests open all parts (`__soOpenAll`); sign-review.test.js checks them shut.

## Client email after sign-off (rule)

- Straight after the client signs (Finish job / Save sign-off with an email address), the phone emails the client: the **inventory list**, the **client's reports** (forklift, crane / hoist, man cage – one PDF per kind, no technician's quote copies) and the **signed report & time card**. No certificates. The emailed reports carry the client's name and signature too (handed over in `BC_SIGNOFFS`: at the sign-off it isn't saved yet – fix 25 Dec), and a job with nothing on its list sends no inventory page. The office gets a hidden copy (Bcc) of every client email at reports.bluecranes@gmail.com (script version 3, `COPY_TO` in `admin/email-script.gs`; not added when the email already goes to that address). Admin → Email shows ⚠ Update the script while version 2 is on. Each copy counts towards Gmail's daily recipient limit.
- Sent from the office's Google account by a small Google Apps Script web app (Admin → **Email** has the script with its secret key and the steps). Setting: `settings/email` = { url, key, fromName, replyTo } – read by every signed-in user, changed only by admins (firestore.rules). `BC.sendMail` posts the PDFs (base64) as text/plain JSON.
- No signal or the script fails: `signoff.mail` stays `waiting` (with `mailErr`), and the inventory page tries again when opened or when the app comes back (`retryMail`: 20 s after the inventory opens, one job per visit; the try is saved before the PDFs are made, so a phone that restarts the page doesn't loop; at most 3 tries, 6 hours apart; a job the office already sent from Admin (`mailSentAt`) is marked sent without making PDFs). Sent: `mail = 'sent'`, `mailAt`. Since 24 Dec the time sheet does the same 25 s after it opens (`sendWaitingMail`, the inventory page hidden), so no inventory has to be opened; a try cut off at the sign-off itself (page closed while sending) is tried again after 5 minutes. The script never sends the same sign-off twice.
- Admin → Email lists the signed-off jobs of the last 30 days (✓ Emailed / ⏳ Waiting / no address) with **Send now / Send again** (Admin builds the same files; marks the job `mailSentAt`, `mailTo`). An unplanned job is not in the office's jobs: its mark is in `settings/coMail` under `so|<sign-off time>`.

## Inspection – sign existing certificates (rule)

- Admin → New job / Change job: an **Inspection** job has **Certificates: Sign the existing certificates (no new ones)** – the default for new jobs (since 7 Dec H) – or **New certificates** (every item gets a new **inspection certificate**, machinery too – since 25 Dec an Inspection job never makes a load test certificate; only a forklift's own load test report does) (`job.sign`, copied to the schedule and the inventory as `l.sign`). The job list shows "Inspection · ✍ sign existing".
- On such a job nothing makes certificates (`noCerts`): no Certificates button, none in Admin's Certificates / All files / Print run, none in the client's email (time card and inventory only).
- Every item shows which line to sign in the client's file, worked out by the app from the item's newest certificate (the technician's own jobs, else the office's shared client list): load test certificates – 6 monthly: THOROUGH INSPECTION; 3 monthly: INSPECTION, THOROUGH INSPECTION, INSPECTION; inspection certificates (lifting tackle, harnesses, man cages, other equipment) – 1ST, 2ND, 3RD INSPECTION. The next unsigned line is used. Marking the item Safe / Unsafe stores it on the row (`r.sign`: certificate list, row, number, line).
- No certificate in the app (load tested on paper before the app): "No certificate in the app – the office must enter its last job (Admin → Paper jobs)". All lines signed: "the next one is the load test" (reminders come later). Condemned certificates have no lines. Forklifts / stackers: see "Forklifts on an inspection".
- The app's copy of the certificate gets the same line filled in: date, technician's name and signature, job number, remarks **SAFE FOR USE** or **UNSAFE FOR USE – reason** (as on paper, `fillLine`). Written in the certificate's own lettering (Times bold, black – the remark UNSAFE in red, NOT FOUND in blue – size 11 – a long remark gets smaller rather than run into the next line), the name as initial + surname (T VAN TONDER), the signature fitted in the SIGNATURE space (never off the page). An item that can't be repaired (the condemned list in "Unsafe items": shackles, eye bolts, eye nuts, round / web / wire rope slings, harnesses, lanyards, fall arrestors) found **unsafe** on such an inspection is condemned: its existing certificate gets the red CONDEMNED / REMOVED FROM SITE watermark (`condemnedLater`), and later inspections show "Certificate … was condemned – no further inspections". An item from the list that is **not found** when the client signs the job uses its line too (jobs finished before this was in the app: Admin gives the not-found items their line when it reads the jobs): remarks **NOT FOUND AT TIME OF INSPECTION** (in red; `r.sign.at = 'NF'`), and Client inventories shows "✍ … signed: not found". On the phone from the technician's own jobs; in Admin from everybody's (Admin gives them to the hidden inventory tool, `BCE.setSigns`), so the Certificates button, All files zip and Print run of the original job show it.
- Client inventories (Admin): each item shows its certificate ("📄 C7001/1 · load test 01 Dec 2026"), the last line signed ("✍ THOROUGH INSPECTION signed 07 Dec 2026 · Tiaan") and "All lines signed – next is the load test". Built with the client inventories (Admin works out each certificate with `BCE.certInfos`); press ↻ Refresh once after the release.
- **New items** on such a job get a **new inspection certificate** (new number C<job>/<n>, today's date, the technician's name and signature – the usual rules), lifting machinery too (an inspection certificate, "CERTIFICATE OF THOROUGH INSPECTION", until it is load tested). New = added by the technician on site (not from the client's list), or an item from the list without a certificate in the app that the technician marks **New item – make a certificate** (`r.newCert`, undone with "Not new"). An item with a certificate of its own always signs that one.
- A new machine is noted **to be load tested**: on the item ("· to be load tested"), on the time card ("To be load tested – Chain blocks: 1 (CB-09).") and in Client inventories ("⚠ To be load tested", `cert.ltNeeded`). Its certificate's 1ST–3RD INSPECTION lines are signed on later inspections like any other.
- Time card: Work done adds "N existing certificates signed in the client's file.", "New items: N new inspection certificates." (or "No new certificates.") and the load test line.

## Forklifts on an inspection (rule, 25 Dec 2026)

- A forklift / stacker on an **Inspection** job (scheduled on "sign existing" or "New certificates", or unplanned) signs the next line of its **load test certificate** as soon as it is marked Safe / Unsafe – same line, date, name, signature, job number and remarks as other items (`flLt`, `stampSigns`, `r.sign.fl`). The certificate comes from its load test report (`certInfoOf` with `fl`) and is drawn with the signed lines everywhere (phone, Admin Certificates, period export, Client inventories' 📄 Cert and Current certificates; `flSigns`).
- No load test certificate and only inspected → an **INSPECTION CERTIFICATE** (`flNew`); from the client's list on a "sign existing" job the technician first taps "New item – make a certificate" (the last certificate can be on paper). It is not noted "to be load tested".
- A load test report on the job → the load test certificate, as always. All lines signed → no new certificate, the next one is the load test.
- **Unplanned Inspection** jobs (＋ Unplanned job) sign the existing certificates too, and new items get inspection certificates – before, machinery that was only inspected got a load test certificate. Jobs already busy keep what they had.
- Test: tests/browser/forklift-insp.test.js.

## Time card work text (rule)

- Work done is filled in for the technician (they can change it): "Inspected 8 items of lifting equipment: 5 safe, 3 unsafe, 3 not found." then one line per kind – "Unsafe – Shackles: 2, Chain blocks: 1." and "Not found – Web slings: 2, Eye bolts: 1." (item types are the inventory groups, `cardWork`). No report numbers. Type N/A leaves it empty.
- **Inspection** and **Load test** have no Materials used: the box is left off the phone form and the PDF (the time record then uses the full width). Every other type of work keeps it.

## Backup (rule)

- Admin shows a reminder bar when there is no backup or the last one is 7+ days old. Export jobs → Weekly backup → Back up now makes one zip of every job since a day before the last backup (first time: from 1 Jan 2026); it counts once the zip is saved. The last backup is kept per admin (users/{uid}/items/backup). Save the zip to Google Drive / OneDrive.
- Long periods are saved in parts (8 jobs per zip on a PC, 4 on a phone; a new part also starts past 120 / 40 MB); each part is saved with a tap and the PDF tools are reloaded between parts, so the page never runs out of memory. Part names are ASCII (`… part 2.zip`): an en dash in a download name makes Chrome call the file "download".
- Daily backup by the office PC: print/bc-backup.ps1 (Task Scheduler "Blue Cranes daily backup", every day 05:45, made by `Switch on daily backup.bat`) opens Admin with `?backup=auto`. Admin saves the jobs from the day after `office/backup-daily.to` (at most 7 days back; first time yesterday) up to yesterday as `BC-BACKUP_<from>_to_<to>[ part N].zip` without taps, then `BC-BACKUP_DONE_<date>.txt` (also when there is nothing new), and records `office/backup-daily` (shared by all admins; counts for the red dot). The program moves the zips to <Google Drive>\My Drive\Blue Cranes backups (fallback C:\BlueCranes\Backups) and the note to C:\BlueCranes\Logs. The files come with the print program zip (Admin → Print run). Test: scratchpad t214 (11 jobs → 2 parts, nothing new, PC off 2 days).
- When the project is on the Blaze plan: also switch on Firestore daily backups and point-in-time recovery.

## Home button (rule)

- Time sheet screens with a back arrow also have a 🏠 Home button top right (to the home screen, `../?home=1`). A finished day (View sheet / send on WhatsApp) also has a **Home** button at the bottom, above Delete this sheet.

## Client inventories – certificates (rule)

- Admin → Client inventories → a client: **📄 Current certificates (N)** gives one PDF with every item's newest certificate (of the items shown – search and site filters count), and **📄 Cert** on an item gives just that item's. Each is made from the job the certificate comes from (technician's job or paper job, same number C<job>/<n>), with every inspection line signed since filled in – the same as that job's Certificates button. (`currentCerts`; Admin keeps the jobs it read for the client inventories, `S.regSrc`.)

## Certificates fit on the A4 page (rule)

- The LME 017 line sits at the same height (282 mm, `CERT_FOOT`) on every certificate of every kind (load test, forklift / stacker, inspection, harness, man cage, shelving). When 3 monthly lines, span / deflection etc. would reach it, the load test page is drawn again closer together (equipment `ltPage`, forklift `buildCert`).
- Forklift / stacker load test certificates (paper jobs, technicians' forklift reports in Admin, and on the technician's phone – there the job's freq comes from its client's inventory or the time sheet's job) follow the job's 3 monthly too: INSPECTION, THOROUGH INSPECTION, INSPECTION, with the signed lines filled in like the other certificates.

## Inventory list – unsafe and not found (rule)

- The inventory page stays clean (list, RED = UNSAFE FOR USE, client's signature). **UNSAFE ITEMS** start on a new page; **NOT FOUND** follows on that same page when it fits (a new page only when there is no room, or when nothing was unsafe). On a sign-existing inspection the NOT FOUND note says their certificate says NOT FOUND AT TIME OF INSPECTION.

## Full backup (rule)

- **Full backup = all the app's data** in one file: `BC-FULL-BACKUP_<date>.zip` with `blue-cranes-data.json` (every document of jobs, office, settings, admins, register, users and each person's items – time sheets, inventories, reports, profiles; Firebase dates as `{ __ts: ms }`, `Cloud.dumpCol`) and `READ ME.txt`. It only reads. Keep it private (client and staff details).
- Admin → Settings → Export → Backup: "✓ Full backup (everything in the app): last …" and **⬇ Full backup now**. A full backup also counts for the backup reminder.
- The office PC's 05:45 run (`?backup=auto`) makes it **every Friday**, or any day when the last one is 6½+ days old (`office/backup-full`). The DONE note says what was made.
- **Office PC also saves yesterday's job PDFs every morning** (on by default; `office/backup-settings.pdfDaily`). Switched off, the 05:45 run only makes the Friday full backup and the DONE note.
- The office PC program (print/bc-backup.ps1) opens Admin minimised (window title "BC Backup …", Chrome started with no background slow-down when it was closed) and closes only that window when done. It moves `BC-BACKUP_*` and `BC-FULL-BACKUP_*` to the Google Drive backup folder. After a change: download the office PC program again (Admin → Print run) and run Install print program.
- **Restore from backup** (Admin → Settings → Export): choose a BC-FULL-BACKUP zip → it shows what is in it → **Check what is missing in the app** → **Put back what is missing** → **Yes – put back N records**. It only ADDS documents that are missing (`Cloud.restoreDoc` checks the server first) – it never changes or deletes anything that is there. Put back: jobs, office records (a deleted paper job stays deleted – the rules block it), settings, people and their saved items. Not put back: admins (only the owner adds admins), the client inventories (Admin rebuilds them), the backup records.
- People's saved items need the Firebase rule `allow create: if isAdmin();` on `users/{userId}` and `users/{userId}/items/{itemId}` (create only – in firestore.rules since 7 Dec; paste the rules in Firebase → Firestore → Rules once). Without it the restore says so.
- In a NEW Firebase project the people's accounts get new IDs: their restored data is under the old IDs and needs linking (not built – only needed if the whole Firebase project is lost).

## Refurbish (rule)

- No Refurbish condition button any more (only Safe / Unsafe); items marked Refurbish before 24 Nov (K) still show it and get no certificate until marked Safe or Unsafe.
- Man cage and crane / hoist reports have "Refurbished by" (Blue Cranes offered) and "Year refurbished" under the manufacturer; printed on the report and, via the inventory row (refurbBy / refurbYear), on the certificate as REFURBISHED BY … (year) – only when filled in.

## Print run (rule)

- Admin → **Print run** lists finished jobs (status done) of the last 7 days that have no `printedAt`. Older jobs are never printed by themselves; "Printed in the last 7 days" has **Print again**.
- For each job it downloads `BC-PRINT_<yyyy-mm-dd_HHMM>_<nn>_<job>_<client>_1-CLIENT.pdf` (client's copies, printed one-sided), `_2-TECH.pdf` (technician's copies: time card, time sheet, quote pages, equipment for quote – printed one-sided too) and `_3-BLUE.pdf` (the certificates, one-sided), then `BC-PRINT_DONE_<stamp>.txt`, and sets `printedAt` / `printedBy` on the job.
- `admin/?printrun=auto` does the same by itself once the page has loaded (opened by the office computer).
- The office print program is in `print/` (downloaded as a zip from the Print run tab): `bc-print.ps1` opens the auto page in Chrome, waits for the DONE file, prints CLIENT and TECH files to `$WhiteTray` (TECH with `$TechSides` = simplex, one side; set duplexlong for both sides) and BLUE files to `$BlueTray` on `$Printer` (default Groot printer) with SumatraPDF (`-print-settings noscale,simplex|duplexlong,bin=<tray>`), and moves them to `C:\BlueCranes\Printed\<date>` (or `Failed`). Logs in `C:\BlueCranes\Logs`.
- `Install print program.bat` copies it to `C:\BlueCranes` and puts "Blue Cranes – Print now" on the desktop (prints what is in Downloads, no Chrome). `Switch on 6am print.bat` adds the Windows task "Blue Cranes 6am print run", weekdays 05:55 – only after a test print.
- Admin reads a technician's profile (name, signature for certificates) with `profOf(uid)`: the item with id `profile` first, then any item of kind `profile`. Older accounts saved their profile without `kind`, and searching by kind alone left the signature off Admin's certificates (Certificates, All files zip, Print run).
- Understudy on load test certificates: the job's own understudy (`l.ut`). If it was saved without a signature or LMI number, the same person's saved understudy (phone: `bc-forklift-understudy`; Admin: cloud item `understudy`, then the latest forklift load test) fills the gap (`utFull` in equipment, `utFor` in Admin). Admin's Certificates button, All files zip and Print run all use `utFor`. Forklift load test certificates too: a forklift report without an understudy gets the job's understudy (`withUt` / `flCertSt` in equipment, `stWithUt` in Admin; the forklift page itself uses the understudy saved on the phone). Change the understudy in **Job details & understudy**: ✎ Edit (fix the name / LMI number / signature) or ⇄ Change understudy (another person: empty form, or pick an understudy used before). The job's understudy always replaces the one on a forklift report, on every load test certificate of the job (phone, forklift page, Admin, print run). The inventory's "Job details & understudy" shows **Understudy to fill in** (red) while a job with load test items has no understudy with a signature.
- Description drop-downs (26 Nov H): the client's inventory has a description list (`data-descpick`) built from descriptions already used (`S.descs`); typing still works. Crane / hoist and man cage: the yellow "For quote" box is folded by default (`qOpen`) with a short summary, each part is a drop-down (`PARTS` plus the technician's own parts in `bc-parts-own`, "Other – type it below" for anything new), and every section ends with "▴ Fold up this section" (`data-secup`).
- Duplicate jobs on the time sheet (fixed 28 Nov): finishing / saving a job rebuilt it without its key (`jid`), and the arrival time lost its seconds, so the job got a new key and the cloud's busy copy came back as a second job. Saving now keeps `jid`, and `BC.mergeSheet` keeps one job per scheduled job (or card + customer + arrival minute) per day – the finished / newest copy – and marks the other deleted, which also clears duplicates already on phones.
- Type of work on the time card has **N/A** for other work (breakdowns, repairs): the work-done text is left for the technician to type, and the card / email leave the type out. Client email takes several addresses with a comma between (`BC.mailList`); `BC.sendMail` sends one email to each, so the Google script is unchanged. Admin's job email fields take several too.
- Client email security (version 2 script, `admin/email-script.gs`): there is no secret key on the phones any more. The app sends the person's Firebase sign-in (`Cloud.idToken()`); the Google script checks it with Google, then checks the person is staff (admin, on the Technicians list, or has a job from the office – read from Firestore *with their own sign-in*, so the rules apply). The script sets the sender name / reply-to itself, allows only PDF / JPEG / PNG (max 12 files, 20 MB), at most 60 emails per person per day, sends the same sign-off to the same address once (`ref`, with states pending → sent / failed / unknown under LockService: a request meeting a pending send is told "still being sent", a definite Gmail failure gives the day count back and may be retried, an unclear one (time-out) is never re-sent automatically – the office checks the log and confirms; "Send again" passes `resend`), and logs every send in the Drive sheet "Blue Cranes – email log". Saving in Admin → Email with the new script removes the old key from `settings/email`. Check: `node tests/email-script-check.js`.
- Staff-only settings (rules): `settings/email` and `settings/technicians` can be read only by admins and by technicians on Admin → Technicians (`settings/technicians.emails`, built by `shared/tech-emails.js`: trimmed, lower case, no blanks or repeats. Every save and the one-off upgrade of an older list are read back from the server (`Cloud.getSettingServer`) and the result is shown at the top of Admin → Technicians: ✓ checked / ✕ could not save or check – do not publish the rules yet. A signed-in technician whom the rules refuse gets a red banner on every page (`BC.checkListed`), and the old copy of the list on the phone is not used). Being on that list does not give Admin. A new technician must be added there before they can send client emails. Rules tests: `tests/rules/rules.test.mjs`, run on GitHub by `.github/workflows/rules-test.yml` (Firebase emulator).
- Eye bolts / eye nuts (description contains "eye bolt" or "eye nut"): a **Size (thread)** list (M6 … M64, or Other – type it) under the description, stored as `r.size`. Printouts add it to the description ("EYE BOLT M24") on the inventory PDF / Excel and the quote list – not twice when the description already says it; the certificate has its own THREAD SIZE line under the description (`noSize`).
- Fall protection & working-at-height equipment (`FP_CATS`, `fpCat`, `isFP` in equipment): FP-01 harnesses & body support, FP-02 lanyards, FP-03 SRLs, FP-04 anchorage, FP-05 lifeline systems, FP-06 ropes & rope access, FP-08 rescue & confined space – recognised from the description (checked before slings, eye bolts, cranes and wire rope, so an anchor sling or a rescue davit arm is fall protection). All follow the safety harness rules (`isHarness = isFP`): inspection certificate "CERTIFICATE OF INSPECTION – FALL PROTECTION & WORKING-AT-HEIGHT EQUIPMENT", no understudy, date of manufacture, unsafe = condemned (replace, no further inspections). Groups FP-01 … FP-08 come last on the inventory; all 56 items are in the description list. Every certificate now ends with "LIFTING MACHINERY ENTITY DEPARTMENT OF LABOUR REGISTRATION NO.: LME 017".
- Inventory PDF / Excel, REPORT column (rule): an item with its own report shows the report number; an unsafe item without a report (lifting tackle, slings, harnesses and other fall protection, other equipment) shows **why it is unsafe** (the reason, in capitals, or "UNSAFE" if none was typed); Refurbish items show "REFURBISH".
- Shared office work (rule): every admin sees the same thing. Jobs, the client's inventories loaded on them, Technicians, Email and Admins were already shared; now paper jobs, the remembered paper understudies (`paper-ut`) and the last backup (`backup`, the red dot) are too – Firestore collection `office/{id}`, admins only (firestore.rules). shared/cloud.js sends these ids there (`isOffice`); a paper job still in one admin's own account is copied in once (the old copy is kept); a paper job deleted by any admin goes on `office/paper-deleted` in the same batch as the delete; before every write the deleted list is read from the server, and the Firebase rules refuse any write to a deleted paper job, so a save still queued on an offline computer can never bring it back. Moving older paper jobs in is confirmed on the server (`Cloud.sharePaper`, `Cloud.paperStatus`: ok / offline / waiting / failed) and shown at the top of Admin → Paper jobs (✓ shared – checked with Firebase, ⚠ no connection, ⏳ on the way, ✕ could not be shared + reason); "shared" is only said once confirmed, and unconfirmed ones are kept on the computer (`bco-paper-unshared`) until they are. Tests: tests/browser/shared-office.test.js and tests/browser/office-sync.test.js (real cloud.js on a fake Firestore that queues offline writes and plays the office rules; two admins on two PCs; deletion race, migration failure / offline, backup red dot through the real backup export) – run on GitHub with the rules emulator tests.

## Job task
- **Installation / repairs (rule, 9 Dec):** the task Repairs is now called **Installation / repairs** (Service, Inspection, Load test, Installation / repairs, Breakdown, Delivery / supply). Jobs saved before as Repairs show and work as Installation / repairs. Like Repairs: no client's inventory, no certificates; the job card says "job card".
- **New job – one form (rule, user 26 Dec 2026).** There is one New job form (`editCard`); the separate "New job from the client's file" page is gone. The client's inventory opens inside it as part 4 (`invBox`: Client inventories or the client's file); nothing already filled in is asked again. Client inventories → ＋ New job with this inventory and Next job open the same form (`newJobWith`).
  - Choosing the client fills site, contact and email (`fillClient`): client details, else the latest job that has a site, else the client's only site in Client inventories. More than one site: a button per site under the box. Choosing another client replaces what the app filled in; what the office typed stays (`autoSet`).
  - Technician lists only people on Admin → Technicians who use the app (`jobTechs`); an admin shows only when they are on that list too.
  - What to do starts with the task (and the file's notes) and follows the task until the office types its own words (`autoTodo`). A text that is only the task's name is left off the job card's work done.
  - The boxes sit in a fixed grid (`.jfg`): 3 columns on a tablet or computer, 2 on a small tablet, 1 on a phone.
- **What to do (rule, 9 Dec):** Admin's job forms (New job, Edit, New job from client's file) have a **What to do** box. The technician sees it read-only: the first line under the job in Today's jobs / Coming up, and the whole text in a yellow WHAT TO DO box on the job. Saved as `todo` on the office job and copied to the time sheet job.
- Jobs whose task has no client's inventory (Service, Installation / repairs, Breakdown, Delivery / supply) show no Client's inventory button on the phone's scheduled job either.
- Admin's New job / Change job has **Task** (required, instead of Time): Service, Inspection, Load test, Repairs, Breakdown, Delivery / supply. Stored as `task` on the job; the phone copies it to the schedule (`x.task`), the sheet's job and – when the inventory is saved – the list (`l.task`), so the office makes the same files.
- **Inspection** and **Load test** make certificates exactly as before (all the certificate rules; machinery stays on load test certificates, tackle / fall protection / man cages get inspection certificates).
- **Service, Repairs, Breakdown, Delivery / supply make no certificates** (certificates for supplied equipment: Admin → Supply equipment, see "Supply equipment") (`noCerts(l)` in equipment: `certItemOf` is false, no understudy needed); these jobs have nothing to do with an inventory: no Client's inventory on the job page or the History day, no ⬆ Inventory in Admin; the job card and client signature work as normal. The client sign-off's Type of work starts on the task.
- **Client email after sign-off:** a **Breakdown** sends only the signed time card (and any reports done on the job) – never the inventory list; a **Delivery / supply** sends only the delivery note. This goes by the type of work picked on the sign-off or the office's task, so a job started on the phone counts too. Inspection, Load test, Service and Repairs send the inventory list when the job has items. The same in Admin → Email → Send now. Repairs and Breakdown emails say "job card"; Delivery / supply emails say "delivery note". The same in Admin → Email → Send now. Inspection and Load test emails are unchanged (inventory list + reports + card).
- **Work done doesn't repeat the inventory (rule, user 26 Dec 2026):** on Inspection, Load test and Service cards Work done is the office's words, the task's heading and "See the inventory for the equipment and results." – no equipment list, counts, unsafe or not found lines (this replaces those lines in the rule below). The certificate lines of an inspection stay. Repairs and breakdowns (no inventory goes along) still say what was done.
- **Job details from the office (rule, user 26 Dec 2026).** On a job made in Admin the technician can't change what the office filled in: customer, job no, site, order no, contact (Report to), client email and type of work (`offSet` in equipment, `BC.officeJob` / `BC.lockReport` on the reports). A box the office left empty can be filled in on the phone. Unplanned jobs, callouts and paper jobs are not locked.
- **Safe needs SWL, length and size (rule, user 26 Dec 2026).** On the technician's inventory an item can't be marked Safe without its SWL, a sling's length, a fall arrestor's height of lift and an eye bolt's / nut's size (`needRow`); also with Mark all Safe and Select items (those items are left out). Taken out again: not Safe any more. No SWL asked on fall protection, ladders, staircases and pole straps. Unsafe can always be marked. A report marked Safe can't be submitted without an SWL. Not checked on the office's own pages (paper jobs, supply, ✎ Edit list).
- **Load beams (rule, user 27 Dec 2026).** On a job with Load test an item with beam, gantry, monorail, runway, girder, overhead crane or jib in its name (not spreader / lifting beams, clamps, trolleys, BEAM CRAWL) needs span and measured deflection before it can be Safe (`BC.needsDefl`, `needDefl`); the deflection boxes are open by themselves. The crane report needs the measured deflection (item F) for these too on a Safe load test. A load beam itself, also with a crawl, has no crane / hoist report (`BC.beamOnly`); with a hoist, chain block or winch it does. Reports made before stay.
- **One reports file (rule, user 27 Dec 2026).** All reports of a job are one PDF: Admin → ⬇ Reports (n), All files, period export and the client's email (`BC.oneReports`). The technician's copies for a quote are one file of their own, never in the client's.
- **Client details on the phone (rule, user 27 Dec 2026).** Admin keeps `register/~clients` ({n name, s sites, l latest site, c contact, p number, e email}) up to date (`shareClients`: after the jobs load and after ✎ Client details; written only when something changed). + Unplanned job and standby callouts search it while typing; choosing a client fills contact, number, email and site (`wireCust`); more than one site: a button each. What the technician typed stays. The copy on the phone works offline.
- **Unplanned jobs – 3 or 6 monthly (rule, user 27 Dec 2026).** Service, Inspection and Load test (also combined) ask 3 or 6 monthly on the phone; the certificates follow it like on a job from the office.
- **Understudy (rule, user 26 Dec 2026).** A technician without an LMI number chooses the understudy from the technicians on Admin → Technicians who have one (`lmiTechs`): name, LMI number and signature come from there, nothing is typed. One without a signature can't be chosen. The last choice is filled in on the next job. Typing only when the list has nobody with an LMI number.
- **Description search (rule, user 26 Dec 2026).** The list has every name of the office (`BC.descNames`: standard, renamed, own and corrected names, 1–4 LEG, with a hoist), then what the phone used before. `BC.descSearch` finds a name by any of its words in any order and by its other words from Settings → Descriptions.
- **Report layout (rule, user 26 Dec 2026).** On every inspection report the SANS line, dates, remarks box, technician and key are at the same height and size (`BC.REP_BOTTOM`, `BC.REP_REM`); the checklist's rows are sized to end above them (`BC.repFit`). Due dates are written JUN 2027. The screens match too: Report type, Job details in the same order (location before site, doc no last), the checklist in groups that fold, Safe / Unsafe, the three dates in one row (previous, next inspection, next load test – always all three), remarks, Technician. The forklift's groups (`GRP`) are for the screen only; item numbers and the print stay as on its paper form.
- **Look at a report (rule, user 26 Dec 2026).** Tapping an attachment in the email preview opens its pages inside the app (`BC.viewPdf`, pdf.js, also offline); nothing is downloaded.
- **Job card – task and work done (rule):** on Inspection, Load test and Service cards the EQUIPMENT box is replaced by **TASK** (the task's name), and there is no Equipment box on the sign-off screen. Work done starts with the task's heading – Load test: "Annual load testing"; Inspection: "3 monthly inspection of all lifting equipment"; Service: "6 monthly thorough inspection of lifting equipment" – then, on an inspection with lifting machinery (forklifts and stackers included), "Lifting machinery: 6 (or 3) monthly inspection – <types>" (cranes, hoists, chain blocks, forklifts, stackers …) from the job’s 6 / 3 monthly choice (tackle, harnesses, spreaders etc. are always 3 monthly), then "Equipment: <n items by type>" from the inventory, then the safe / unsafe / not found lines. Service jobs have no inventory, so the technician types the equipment under the heading. Other tasks keep the EQUIPMENT box.
- **Hours report (rule):** History → Pay period card → **⬇ Hours report (PDF)**: pick From / To (starts on the pay period's first day, up to today). The PDF lists every day – Date, Clockings (IN / OUT), Normal, OT 1.5, OT 2 – with totals, laid out like HR's clock report so the two can be compared. Days without a time sheet are blank.
- **Pay rules (rule, 9 Dec):** normal 07:30–15:30 on weekdays; **OT 1.5** from 15:30 until midnight and all of Saturday (from 07:00); **double 2×** from midnight until 07:00 on any day, and all of Sundays and public holidays. A shift past midnight counts the next day's rules (Saturday night into Sunday = double). 07:00–07:30 on a weekday counts as normal. No lunch taken off. Used for History's pay period card, the day's hours and the Hours report.
- **Weekday public holiday (rule, 17 Dec):** not worked (no clockings that day) → **8 h normal** (a 🎉 row in History, in the month and pay period totals, PAID HOLIDAY on the hours report), counted once the day has come; worked → only the worked hours, at double 2×. Weekend holidays: nothing extra. A callout on that day is paid on top at its own rates.
- **Waiting for the client's signature (rule):** History has a **✍ To sign (n)** button next to Time sheets / Jobs: every finished job the client hasn't signed – any task (breakdown, inspection, service, load test, delivery …), last 60 days, every month. Tap one → its sign-off opens with the job's details filled in → the client signs → check the email → send; you come back to the list. Internal jobs and the earlier days of a multi-day job are left out – internal also means our own work typed in as a normal job: Safety meeting / talk, Toolbox talk, Office, Admin, Office / admin, Workshop, Training, Vehicle (service), Parts run, Blue Cranes (workshop / office), Meeting (the same on Admin's unplanned jobs).
- **Admin tidy-up (10 Dec):** Jobs list – **＋ New job** first (one entry: the client's file / Client inventories are reached from the New job form with **⬆ Add the client's inventory**, carrying over what was filled in), filters beside it (side by side on a phone), ↻ refresh; help text behind **ⓘ How this list works**. Rows show the technician's name from the Technicians list; a multi-day job shows its progress bar on the first day only; **Remove** is inside **Edit** (🗑 Remove this job) – only finished jobs keep Remove on the row. The job forms have no **Notes** box any more – instructions go in **What to do** (a gate pin from the client's file goes there too); an older job that already has notes still shows them in Edit. ⚙ Settings shows **Backup due** (and opens Export) when a backup is due. The Saved badge is a small round ☁✓ at the bottom right, above any bottom bar; words only when saving, no signal or not saved.
- **Admin – unplanned jobs (rule):** jobs a technician starts on the phone (+ Unplanned job) show on Admin → Jobs from their time sheets (last 60 days), marked **Unplanned** – "Started on the phone". They are read-only for the office: no Edit, Import or Remove, never written into the office's jobs; the time sheet, job downloads, signature status and Email → Send now work as for any job. Internal jobs (workshop, office …) are left out, and they are not in the print run.
- **Client email – check before sending (rule):** after Sign & finish the phone shows the email first – To, Subject, the message and every attachment (tap to open). Nothing is saved or sent until **✉ Send email**; **← Back – change something** returns to the sign-off with everything still filled in. Admin → Email → Send now shows the same check (Send email / Don't send).
- **Sign-off draft (rule):** the client's name, email, signature and everything typed on the sign-off are kept on the phone itself (localStorage `bco-so-draft:<id>`), so Android closing the minimised app loses nothing; cleared once signed or skipped.
- **Time record on the card (quoted or not):** Breakdown – always on (billed hours), even with an order number. Delivery / supply – a **DELIVERY NOTE** (`Delivery_note_….pdf`): items delivered / supplied, the client confirms they were received in good order; no time record, no materials, no file boxes. Inspection, Load test, Service, Repairs – **quoted** (no time record) when the job has an order number (from the office or typed on the sign-off) or its job number ends in **Q** (e.g. 7304Q); otherwise not quoted and the billed hours are added. The technician can still flip the switch; after that the app leaves it. With no inventory items the Equipment and Work done boxes start empty for the technician to type.
- Jobs without a task (older ones) behave as before. Old jobs keep their time; it is no longer asked.

## Lifting machinery list
- Load test certificate (MACHINE in equipment): cranes (overhead, gantry, jib, mobile, truck-mounted, engine crane), gantries / mobile gantries, hoists, chain blocks, lever hoists, winches, Tirfors, monorails / runways, load beams, A-frames / mobile A-frames, pallet jacks / pallet trucks / lift trucks, 2-post / 4-post car lifts, MEWPs (scissor lifts, cherry pickers, boom lifts), engine lifters, tail lifts, drum lifters / drum handlers.
- "Lift truck" on its own is a pallet lift truck (machinery); "fork lift (truck)", reach trucks, stackers, order pickers, telehandlers stay forklifts with their own reports. A MEWP / elevating work platform is machinery, not a man cage (MEWPRX).

## 3 monthly
- Admin's New job / Change job / Schedule it: **Inspections – 6 monthly (default) / 3 monthly** when the task is Inspection or Load test (job `freq` 6 / 3; copied to the phone's schedule and stamped on the list as `l.freq`; Admin takes it from the job for older lists, `stampJob`).
- 3 monthly: the lifting machinery load test certificate keeps the 6 monthly thorough inspection date and gets three DATE / NAME / SIGNATURE + JOB NO / REMARKS blocks: INSPECTION, THOROUGH INSPECTION, INSPECTION (no extra dates printed). 6 monthly: unchanged (one thorough inspection).
- Paper jobs: with Lifting machinery = Load test, New paper job and the paper job's own page have **Inspections – 6 monthly / 3 monthly** (`l.freq` on the paper list); the load test certificates follow the same 3 monthly rule.

## Not found (rule)
- On an inventory job, once any item has a result, an item **without Safe / Unsafe was not found**. It stays in the app's list in its place, but it is left off the client's list (inventory PDF / census Excel) and gets no certificate number – the numbers close up (`clientRows`, `lineNos`). The inventory PDF gets a **NOT FOUND** page after the UNSAFE ITEMS. Finishing asks "n items not found?" (Go back and mark / They were not found – save).
- Client inventories register: a finished job (client signed, or a paper job) that lists an item without a result sets `nf` (date), keeping its last result; a later result clears it. Admin shows "Not found <date>"; `nf` goes onto the job's items (`job.inv` / paper rows), and the phone shows such an item in **blue**: "Not found on <date> – look for it". Found → Safe / Unsafe as normal; not found again → on the NOT FOUND list again.
- Everywhere: the census Excel gets a NOT FOUND block after the list; Admin Jobs shows "Inventory n checked · n not found" on done jobs; Paper jobs show "· n not found"; the register's Census Excel puts not-found items last with "NOT FOUND <date>"; the phone's Finish job asks "n items not found?".
- Fall protection groups are shown without the FP-0n codes (`plainG`; the keys keep them for the order).

## Hold to select (rule)
- In the client's inventory (technician, paper jobs): **hold an item** (about half a second) to start selecting; while selecting, a tap selects or deselects an item (the checkboxes work too). The bar shows "n selected", **Select all shown / Deselect all**, **✕ Done**, and the actions **✓ Safe** (machinery, forklifts and man cages are left – they need a report), **📍 Location** and **🗑 Remove** (asks first). "Select items" under Locations still works.

## Shelving (rule)
- An item whose description has "shelf / shelving / racking / pallet racking" (subtitle Racking for racking) gets the **TEST CERTIFICATE – Shelving** (from the office's Word certificate C124513/82): Construction Regulations 11(2); certificate no, customer, site address, item location, item no, description, SWL "<kg>KG/SHELF", overload applied 10%, manufacturer (UNKNOWN when unknown), remarks SAFE / UNSAFE FOR USE AT TIME OF TEST + the item's note (and the unsafe reason), TESTED BY name + signature (LMI if any, no understudy), test date, previous / next test date, 6 monthly thorough inspection date and the signing blocks by the job's 6 / 3 monthly setting (6 monthly: THOROUGH INSPECTION; 3 monthly: INSPECTION, THOROUGH INSPECTION, INSPECTION) – the same rules as the lifting machinery load test; LME 017 line. Numbered like the other certificates.

## Home – Today card (rule)
- The Home screen (where admins land; technicians go straight to the time sheet) starts with a 📅 Today card read from the time sheet on the phone: not started → jobs planned + Start day; a job not done → Busy with + Continue job (+ Client's inventory when it is the active job); the rest done → Next job; all done → End day; sheet submitted → Day ended (18 Dec 2026). Test: tests/browser/easy-start.test.js.

- "Jobs planned" uses the same rule as the time sheet (BC.onDay): a job's own date, its planned working days that are not past its last worked day, or a job continued to today. Finished jobs and multi-day jobs whose days are over never count.

- The card never names a planned or next job (user, 20 Dec): before the day starts it shows only Start day ›, later Open jobs ›. Only the job you are busy with is named (Busy with … / Continue job).
- Pages that use a new shared helper must still open when the phone has the older shared/app.js for a few minutes after an update (check the helper exists and fall back).

## Start of day – vehicle and odometer (rule)
- With no vehicles saved there is only the box to type a registration (the list is hidden). The first odometer reading is filled in from the last earlier sheet of the same vehicle (its closing reading, else its highest job reading), else the last sheet's; picking another vehicle fills in its reading unless one was typed (18 Dec 2026).

## Inventory – progress and Next item (rule)
- Above the search: "N of M done" with a bar, and ▶ Next: the first item still to do in group order; it opens that item (folds the To do folder and its group open). Hidden while searching or selecting (18 Dec 2026).

## Breakdown job card (rule)
- A job card with Breakdown in its task has no File box (file updated / new file needed) on the sign-off page or the PDF; the PDF shows BREAKDOWN in that space (17 Dec 2026). Test: tests/browser/bill-hours.test.js.

- The office's "What to do" goes first in Work done: a breakdown's as "Problem: …", other jobs as "Job: …" (then the inventory lines, if any). Changing the type keeps it.

## Admin redraw (rule)
- A redraw of Admin keeps the cursor (and selection) in the input or text box being typed in, so letters typed during a redraw aren't lost (17 Dec 2026). Test: tests/browser/paper-search.test.js.

## Two technicians (paper jobs and phone jobs)
- On a paper job each group (category) has a 👷 technician picker at its top (from Admin → Technicians). Default: the paper job's technician. A group given to another technician (`l.gtech[group] = tech id`, snapshot in `l.techsx`) gets that technician's name, signature and LMI on its certificates (understudy line when they have no LMI). The yellow paper card lists the other technicians.
- Phone jobs too (17 Dec 2026): each open group on the technician's phone has the same 👷 picker (the phone's own technician is the default and is not in the list). Admin → Jobs → **👷 Who did which groups** sets it per group for a phone job, also after sign-off; kept in `office/job-gtech` (`lists[listId] = { gtech, techsx }`), not on the technician's list, and put on the list by `stampJob`, so the Certificates button, All files, Job PDF, the Print run and Client inventories' 📄 Cert agree. The understudy rule stays the same: a picked technician with an LMI number has no understudy; without one, the job's understudy. Test: tests/browser/two-tech-job.test.js.
- Admin's 👷 box (17 Dec 2026): only groups with items marked Safe / Unsafe are shown (`BCE.groupsOf`); tick several (or All), pick a technician and **Set ticked groups**, then Save. Groups not shown keep their earlier choice.


## Unplanned jobs on the phone (rule)
- + Unplanned job → Client job asks for the Kind of work (Breakdown first, then the other tasks and combinations), What is wrong? (What to do for other work) and the client's email (optional). They are saved on the time-sheet job (task, todo, email) and carried to the sign-off (bco-active-job): the card opens as that type, Work done starts with "Problem: …" (breakdown) / "Job: …", and the email is filled in.
- No job card number on a client job: the client's first word and a number, like a callout (PACK 01, PACK 02 …), so the card, the hours and Admin find the job. Its certificates are numbered PACK01/1 (no C in front).

## Client email – check before sending (rule)
- 👁 Preview the email and reports (on the sign-off, above Sign & finish): the same email and attachments as they would go now, before the client signs – nothing is saved or sent; Close goes back to the sign-off.


### Jobs finished on paper (rule, 21 Dec 2026)
- A job saved with "continue tomorrow" stays busy until it is finished. If it was finished and signed on a paper job card:
  - phone: open the job → **✓ Finished – signed on paper** (no hours on today's sheet; the last day's job gets Signed on paper);
  - Admin: Jobs → **✓ Close – done on paper** on a busy job (status done, cont false, paperSigned; nothing deleted). The phone drops "Continue" at its next load.
- Needs attention: **⏳ busy for more than 3 days** – busy jobs whose last worked day is older than 3 days.
- Home: the Today card is no longer on the home screen; the time sheet tile is called **Technicians** (its Jobs tab shows ▶ Next).


### Descriptions – the simple page (rule, 21 Dec 2026)
- Settings → Descriptions shows everyone **🔎 Find a description** (what a wording becomes; Change → pick a name → saved as a learned wording, the matching items on every client change). The wordings no name knows are under 🧹 Tidy, for the owner only (29 Dec; see “Tidy – its own page”). There **✕** (27 Dec) asks: remove the item(s) from the client's inventory (a correction with del – past jobs stay, Put back on the client's list), or only take it off this list (descNames.keep).
- The full set-up (called ⚙ Advanced settings until 1 Jan 2027) is in 🎛️ Control room → Descriptions, for the owner only; its lists are open straight away. Settings → Descriptions is the same page for every admin.

### Descriptions – Advanced (rule, 22 Dec 2026)
- Three lists, one at a time: **📁 Groups** (called Names until 27 Dec; own + standard names together under their group; ✎ beside a heading changes the group's name only), **📄 Certificates** (called Groups & certificates until 27 Dec; heading + which certificate, one row), **🏭 Manufacturers**. Tap a row → a small box. This replaces the older boxes (Your own names, Groups, Certificates per group, Learned, Standard names table) described earlier.
- Every change saves at once (advSave): it reads the latest settings/descNames, changes only that part and writes the whole document back – never rebuild the document from a fixed list of fields (that lost `keep` in 21 Dec (L)).
- Groups sit under **Load test certificate / Inspection certificate / App decides**; names under their group's heading (22 Dec (B)). The Groups list shows no certificate labels – those belong only under Certificates (22 Dec (C)). Headings fold (remembered on that computer: bco-desc-fold2), a search opens what it finds; a changed group or certificate moves the row and the message says where to.
- A name whose group was removed shows under **No group**; saving it without picking one gives it no group (never the first in the list).
- **🧹 Remove all** (27 Dec) under Groups no name uses takes out every group that no name uses, after checking the client inventories: a group with items under it stays and shows which (its certificate choice must not get lost).
- **🔍 Find copies** (27 Dec, owner only, since 2 Jan 2027 at the top of Control room → Descriptions; `shared/copies.js` finds, `copyDo` changes). It runs live over names, groups, makes and every item on the client inventories: the same words under two names, a name remembered as another (CHAIN HOIST → GANTRY, CHAIN HOIST), double names, double groups, a name alone in its own group, double makes, the same item written differently, and groups no name uses. It never changes anything by itself: one tap per line; **Not a copy** (`descNames.notCopy`) hides a line. A joined make is kept in `descNames.makeSame` (typed later, it becomes the one that stays).
- **Harness with a lanyard (rule, user 27 Dec 2026):** FULL BODY HARNESS, DOUBLE LANYARD and FULL BODY HARNESS, SINGLE LANYARD – a comma, no C/W.
- **Already written as a name = that name** (27 Dec): a description that is exactly a name on the list, or one the office gave a wording, is never changed into another (`BC.stdHit`).
- **Descriptions – fast** (rule, 28 Dec 2026): Tidy (both lists) and Find copies are worked out once and kept (`descOnce`) until the clients' items or the set-up change – so any change must give `S.reg.clients` / `S.descCfg` a new object, never change them in place. `BC.tidyDesc` remembers each wording per list. Typing under Find a description redraws only its answer (`#dcResBox`), not the page. Test: desc-fast.test.js.
- Folded at the bottom: Removed (↺ brings back; a name that was switched off counts as removed), Remembered wordings (learned + keep), Groups no name uses.
- An own name without a chosen group is its own group: renaming it moves that group's certificate and heading along.

### Typing – never rebuild the box (rule, 28 Dec 2026)
- A phone keyboard holds the word that is being typed. A box that is rebuilt, or gets a new value or cursor position from code, in the middle of a word receives the whole word again on every letter (Waterkloof became Waterrkrklrklorkloorkloof).
- Pages redraw with `BC.setHtml(root, html)`, never `root.innerHTML = html`: while a word is being typed, the box itself stays and only the rest is redrawn. After a redraw, only focus a box / set its cursor when it is not already the active one. Capitals while typing: show them with CSS and change the value when the box is left (`BC.composing(el)`). Test: typing.test.js.

### Calm pages (rule, 22 Dec 2026)
- A page never reloads by itself and is not redrawn when nothing on it changed. Data that comes in by itself uses `soft()` (Admin, equipment), `softRender()` (time sheet) or `soft()` (home): same HTML = leave the screen alone, otherwise redraw and keep the scroll position. Use plain `render()` only for something the person did.
- Admin: tabs open at once with what is known; jobs are read again only when the last look is over a minute old (↻ always reads). The start-up reads and the per-technician reads run together. The last jobs list and Needs attention are kept on the computer (`bco-admin-cache`, emptied at sign-out) so Admin opens with them.
- Needs attention judges a job only after its signature was really looked up (`S.chk`). Before that: "Checking…" or last time's list. A failed read says "could not be read", never "not signed".
- Needs attention → **✓ Clear these…**: a finished job without a signature → Signed on paper, or No signature needed (`job.paperSigned { at, by, none }`); nothing deleted; the phone drops it from To sign.
- Phone: home and the pages open with the profile kept on the phone; the account is checked behind it.
- `sw.js`: app files come from the phone's copy first; each VERSION is fetched fresh as one set (never a mix of old and new files). A new version shows **✨ New version ready – tap to load it**. The office PC's automatic runs (?printrun / ?backup) always use the internet copy. Every app file must be in SHELL and VERSION must change with every release, or phones keep the old file.
- Tests: tests/browser/calm.test.js, tests/browser/new-version.test.js.

### Deleting a job, changing its client (rule, 23 Dec 2026)
- An unplanned job's inventory carries the job's own key (`list.jid`), so a changed number or client keeps the same inventory (never a second, empty one).
- The client corrected on the job (not once the client signed): the inventory, its saved reports and an open report take the new name (`list.jcust` = the job's client last seen); a number made from the old name (ROOIBERG 01) becomes the new one unless a report already carries it.
- **Delete this job** on an unplanned job takes its inventory and reports away too (the question says so); a signed one stays. A scheduled job keeps its inventory – it can be started again.
- Taken away = off the phone, and the document in the account stays with `kind:'deleted'`, `was`, `goneAt`: nothing reads that kind, other phones drop their old copy instead of sending it back (`BC.goneIds`), and it can be put back by restoring its kind.
- **🗂 Left over from a deleted job** (Jobs / Vehicle tab): unsigned inventories of the last 60 days whose job was deleted – Remove or Keep, never by itself.
- Customer boxes have the phone's autofill off, so the phone can't fill in an earlier client.
- Certificates of a job without a card number have no C in front, forklifts too (DUVON01/1).
- Test: tests/browser/job-clean.test.js.

## Admin fits a small phone (rule, 30 Dec 2026)
- Nothing in Admin is wider than a 360 px phone: the top bar gets smaller buttons, and the labels and buttons on an item card go to a second line when they do not fit. Test: tests/browser/fit-phone.test.js.
