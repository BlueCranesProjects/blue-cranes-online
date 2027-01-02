// What's new – shown once in Admin after an update (rule: README "What's new").
// Newest first. Add an entry with every release: v = the "App version" text, office = what the office will notice, tech = what the technicians will notice (short, plain words; leave out when nothing changes for them).
window.BC_NEWS = [
  { v:'2 Jan (D)', tech:[
    '🖼 One round Blue Cranes logo everywhere: every screen, the time sheet, callout sheet and hours report PDFs, and the app\'s own icon. It is also sharper.' ], office:[
    '🖼 One round Blue Cranes logo everywhere: every screen, the time sheet, callout sheet and hours report PDFs, and the app\'s own icon. It is also sharper.' ] },
  { v:'2 Jan (C)', tech:[
    '✨ New icons in the whole app: one matching set in Blue Cranes colours. Every button stays in the same place and does the same.' ], office:[
    '✨ New icons in the whole app: one matching set in Blue Cranes colours. Every button stays in the same place and does the same. PDFs and certificates did not change.' ] },
  { v:'2 Jan (B)', tech:[
    '🖼 One dark blue Blue Cranes logo on all reports, and the same picture for each machine on every page.' ], office:[
    '🖼 One dark blue Blue Cranes logo on all reports, the same as on the inventory and the time card.' ] },
  { v:'2 Jan (A)', tech:[], office:[
    '🎛️ Control room (owner only): Groups, Certificates, Manufacturers and Find copies moved there, under Descriptions. Find a description stays in Settings for everyone.' ] },
  { v:'1 Jan (A)', tech:[], office:[
    '🎛️ New for the owner: the Control room, next to Settings. Tidy and Admins moved there. Settings now opens on Technicians; the rest of Settings is the same.' ] },
  { v:'30 Dec (B)', tech:[], office:[
    '📱 Admin now fits small phones: the buttons on an item and at the top are no longer cut off.' ] },
  { v:'30 Dec (A)', tech:[], office:[
    '🧹 Tidy (owner only): giving one description a name no longer touches other items. Commas in a description are fine.' ] },
  { v:'29 Dec (C)', tech:[], office:[
    '📌 Tidy (owner only): Keep as is leaves a custom item\'s description the way it is written, also in new imports.' ] },
  { v:'29 Dec (B)', tech:[], office:[
    '🧹 Tidy is off the client inventories, Edit list and paper jobs. It is now one page in Settings, for the owner only.',
    '❓ Descriptions the app does not know (To check) are on that page too. The owner gives them a name and a group.' ] },
  { v:'29 Dec (A)', tech:[
    '✍ Finish job: one page to check before the client signs. Yellow = still to look at, ✎ = change it.',
    '✕ The unsafe items and their reasons are on that page, so the client sees them before signing.' ], office:[
    '✍ Technicians now check everything on one page before the client signs, with the unsafe items listed.' ] },
  { v:'28 Dec (B)', tech:[], office:[
    '⚡ Settings → Descriptions is much faster, also while you type.' ] },
  { v:'28 Dec (A)', tech:[
    '⌨ Typing fixed: letters no longer come twice when you search or fill in an item.' ], office:[
    '⌨ Typing fixed: letters no longer come twice in the search boxes.' ] },
  { v:'27 Dec (F)', tech:[
    '🦺 Harness names: FULL BODY HARNESS, DOUBLE LANYARD and FULL BODY HARNESS, SINGLE LANYARD.' ], office:[
    '🔍 Descriptions (owner only): Find copies shows names, groups, makes and items that are there twice. One tap fixes a line.',
    '🦺 Harness names: FULL BODY HARNESS, DOUBLE LANYARD and FULL BODY HARNESS, SINGLE LANYARD.',
    '🏗 An overhead crane with a crawl and hoist stays an overhead crane when you tidy.' ] },
  { v:'27 Dec (E)', tech:[], office:[
    '🧹 Descriptions → Certificates (owner only): Remove all takes out the extra groups no name uses. A group with items under it stays.' ] },
  { v:'27 Dec (D)', tech:[], office:[
    '✕ Descriptions → To check: remove a line that is not an item from the client\'s inventory, or only take it off the list.' ] },
  { v:'27 Dec (C)', tech:[], office:[
    '📁 Descriptions → Advanced settings (owner only): Names is now Groups. Tap ✎ beside a group to change its name.',
    '📄 Groups & certificates is now called Certificates.' ] },
  { v:'27 Dec (B)', tech:[
    '🔧 Repair and replacement certificates say Safe – an old Unsafe line no longer carries over.' ], office:[
    '🔧 Repair and replacement certificates say Safe – no old Unsafe line or Condemned stamp on them.',
    '🕘 History is a timeline: tap any certificate to open it, with Save.',
    '✎ Office corrections no longer show in the history.' ] },
  { v:'27 Dec (A)', tech:[
    '🔎 + Unplanned job: type part of the client\'s name and choose it – contact, number, email and site fill in.',
    '📅 Unplanned Service, Inspection or Load test: choose 3 or 6 monthly. The certificates follow it.',
    '📏 Load test on a crane, load beam, gantry, monorail or runway: fill in the span and deflection before Safe.',
    'A load beam on its own, or with a crawl, has no crane report any more.' ], office:[
    '⬇ Reports: all the reports of a job are one PDF – in Files, in the zip and in the client\'s email.',
    '📞 Fill in the phone number under Client inventories → ✎ Client details: the technicians get it on unplanned jobs.' ] },
  { v:'26 Dec (D)', tech:[
    '✓ Safe needs the SWL first – and a sling\'s length, an eye bolt\'s size or a fall arrestor\'s height of lift.',
    '👷 No LMI number? Choose your understudy from the list – nothing to type.',
    '👁 Email preview: tap a report to see its pages, nothing downloads.',
    '📋 All reports have the same format. The forklift checklist folds up in groups.' ], office:[
    '🔒 What you fill in on a job is fixed on the technician\'s phone. Another client email? Change it in Admin.',
    '📄 Dates, remarks and technician are in the same place on every report.',
    '📝 Work done no longer repeats what was inspected or load tested – the inventory shows it.' ] },
  { v:'26 Dec (C)', office:[
    '＋ New job is one form now: the client\'s inventory opens inside it, so nothing is filled in twice.',
    '📍 Choose the client and the site fills in too. More than one site: tap the right one under the box.',
    '👷 The Technician list shows only technicians. The task you pick goes into What to do by itself.' ] },
  { v:'26 Dec (B)', office:[
    '✎ Client inventories → a client → Client details: change the name, contact person, phone, email, address, a note and the site names. Give two sites the same name to join them.',
    '📅 Planned jobs that are not started follow the change, and new jobs start with these details. Past jobs and certificates stay as they were.' ] },
  { v:'26 Dec (A)', tech:[
    '📄 Forklifts on an inspection: mark it Safe or Unsafe and the inspection line on its load test certificate fills in by itself. No certificate yet? It gets an inspection certificate.',
    '＋ Unplanned inspections sign the existing certificates too.',
    '✍ Reports emailed to the client carry the client\'s signature. Service and repairs no longer send an empty inventory page.' ], office:[
    '📄 An Inspection job no longer makes new load test certificates: machinery that was only inspected gets an inspection certificate. A forklift\'s own load test report still gives one.',
    '📄 Forklift certificates now show under Client inventories, with the inspections filled in.' ] },
  { v:'24 Dec (B)', office:[
    '⚙ Settings has a new order: Admins, Technicians, Email, Descriptions, Backup. Backup is the old Export page – everything is still there.',
    '🖨 Print run is hidden until the office computer prints by itself. The search bar is no longer on the Settings pages.' ] },
  { v:'24 Dec (A)', tech:[
    '✉ A client email that did not go at the sign-off (no signal, app closed) is sent by itself when you open Technicians.' ], office:[
    '✉ Settings → Email shows who signed each job, and separately if the email went.',
    '✓ Send now on an unplanned job stays Emailed. Needs attention also counts emails of unplanned jobs that did not go yet.' ] },
  { v:'23 Dec (C)', office:[
    '🔧 Client inventories → After repairs: Repaired by lists everyone on the Technicians list, also people without the app. The repair certificate gets their name, signature and LMI number.',
    '🔢 Repair certificates on one job get their own numbers: C125500N/1, /2, /3 …' ] },
  { v:'23 Dec (B)', tech:[
    '✍ History → To sign has a new button: No signature needed – for a short stop or a delivery nobody has to sign.' ], office:[
    '📅 Jobs shows one week at a time, Monday to Sunday. Tap ‹ or › for another week. Older jobs: Show → All jobs, also older.',
    '⏳ Planned jobs of last week that are not finished: a yellow button above the days shows them.',
    '✍ A job a technician marked No signature needed says so in the list.' ] },
  { v:'23 Dec (A)', tech:[
    '✏️ Correct the client on an unplanned job and its inventory and reports change with it (until the client signed).',
    '🗑 Delete job now takes the job\'s inventory and reports away too – a signed job\'s stay. Left over from a job you deleted before? The Jobs screen asks: Remove or Keep.' ], office:[
    '🗑 A job a technician deletes on the phone no longer leaves its inventory and certificate behind.',
    '📄 Forklift certificates of a job without a card number have no C in front any more (DUVON01/1).' ] },
  { v:'22 Dec (E)', tech:[
    '⚡ Pages open straight away from your phone, also on a weak signal, and no longer redraw by themselves.',
    '✨ After an update a yellow bar says “New version ready – tap to load it”. Tap it when it suits you.' ], office:[
    '✍ Needs attention no longer shows signed jobs as not signed while the page is still loading.',
    '✓ Clear these… – finished jobs without a signature: choose Signed on paper or No signature needed. Nothing is deleted.',
    '⚡ Admin and its tabs open faster. After an update a yellow bar says “New version ready – tap to load it”.' ] },
  { v:'22 Dec (D)', office:[
    '📅 Jobs list: the count next to each day shows only real jobs. Internal work and time sheets without jobs are counted apart.' ] },
  { v:'22 Dec (C)', office:[
    '🏷 Descriptions → Advanced settings (owner only): the Names list shows only the groups and their names. Certificates are under Groups & certificates.' ] },
  { v:'22 Dec (B)', office:[
    '📁 Descriptions → Advanced settings (owner only): groups are sorted under Load test and Inspection certificate, and names under their group. Tap a heading to fold it; change a group and it moves by itself.' ] },
  { v:'22 Dec (A)', office:[
    '⚙ Descriptions → Advanced settings (owner only) is now three lists: Names, Groups & certificates, Manufacturers. Tap one to change it – it saves at once.',
    '✍ Fixed: “Keep it as it is” choices in To check are no longer lost when Advanced settings are saved.' ] },
  { v:'21 Dec (L)', office:[
    '✍ Settings → Descriptions is simpler: 🔎 Find a description, and a To check list of descriptions the app does not know – pick a name and tap ✓. The app remembers it for next time.',
    '⚙ The full set-up (groups, certificates per group, manufacturers, standard names) is under Advanced settings, for the owner only.' ] },
  { v:'21 Dec (K)', tech:[
    '👷 The Daily Time Sheet tile is now called Technicians – your next job shows there after the vehicle check.',
    '✓ A job that carries on but was finished on paper: open it and tap ✓ Finished – signed on paper. Nothing goes on today\'s time sheet.' ], office:[
    '✓ Close – done on paper: a busy job that was finished on a paper job card can be closed from the Jobs list. Nothing is deleted.',
    '⏳ Needs attention now lists jobs busy for more than 3 days.' ] },
  { v:'21 Dec (J)', office:[
    '✍ Fixed: older finished jobs the client signed no longer show under Needs attention as not signed.' ] },
  { v:'21 Dec (I)', office:[
    '🔢 Client inventories: the same item number on different items (001 a shackle, 001 an A-frame) now stays two items – press ↻ Refresh once.' ] },
  { v:'21 Dec (H)', tech:[
    '👁 Sign-off: Preview the email and reports before the client signs – nothing is saved or sent.' ], office:[
    '👁 Technicians can preview the email and reports on the sign-off before the client signs.' ] },
  { v:'21 Dec (G)', tech:[
    '➕ Unplanned job: pick the Kind of work (Breakdown first), say what is wrong and add the client\'s email – the job card opens ready.',
    '🔢 No job card number? Leave it empty – the client\'s name and a number is used (e.g. PACK 01).',
    '🛠 A breakdown\'s fault from the office goes on the job card as "Problem: …".' ], office:[
    '✍ Admin shows the clients\' signatures, progress and downloads straight away when it opens.',
    '📄 Current certificates give the new SAFE certificates for repaired and replaced items.',
    '🛠 The fault you type in "What to do" goes on the breakdown\'s job card as "Problem: …".' ] },
  { v:'21 Dec (F)', office:[
    '⚡ Admin opens lighter: it fetches only the reports of the jobs on screen (about half the data).' ] },
  { v:'21 Dec (E)', office:[
    '⚡ Client inventories open much faster (about 11 s → 4 s on the office PC).' ] },
  { v:'21 Dec (D)', office:[
    '🧹 Tidy all clients (Admin → Client inventories): one preview of every client\'s descriptions that can get the standard name, grouped by wording – untick any to leave, then Change.' ] },
  { v:'21 Dec (C)', office:[
    '🖨 Inventory PDF on each client is now really there (it was missed in 21 Dec B).',
    '🕘 History shows repairs as their own dated line – 🖨 Updated inventory and the repair certificates right there.' ] },
  { v:'21 Dec (B)', office:[
    '🖨 Inventory PDF on each client (Admin → Client inventories): the list as it is now – repairs, replacements and corrections in – ready to print.',
    '🧹 Tidy uses your names from the descriptions sheet (112 wordings, 231 items) – they win over the app\'s own rules.' ] },
  { v:'21 Dec (A)', tech:[
    '↕ Time sheet: a screen you go back to opens where you left it.' ], office:[
    '⚡ Client inventories save much faster: only the client you changed is shared again, not every client.',
    '↕ Admin keeps your place on every tab – switch tabs and come back without scrolling again.' ] },
  { v:'20 Dec (H)', tech:[ '📅 Today card on the home screen: just the Start day / Open jobs button – no planned or next job named. The home screen and time sheet also open straight after an update.' ], office:[ '📅 Today card on the home screen: just the Start day / Open jobs button – no planned or next job named. The home screen and time sheet also open straight after an update.' ] },
  { v:'20 Dec (G)', tech:[
    '📅 Today card on the home screen: only counts the jobs that are really on today – finished jobs that ran over several days no longer show as planned.' ], office:[
    '📅 Today card on the home screen: only counts the jobs that are really on today – finished jobs that ran over several days no longer show as planned.' ] },
  { v:'20 Dec (F)', office:[
    '📱 Needs attention on the phone: each job button sits on its own row and grows with its text – no more overlapping.',
    '🏭 Manufacturers: A–Z under letter headings, neat rows, a Find a make… box and the number of makes.' ] },
  { v:'20 Dec (E)', office:[
    '🧹 Tidy: the main item is what comes before C/W (a chain sling C/W shackle stays a CHAIN SLING), curly quotes count (“D” SHACKLE), and a more exact name wins (MOBILE A-FRAME, CRAWL).',
    'Correcting an item that already has a standard name now only changes that item – no more rules for all. The three overhead crane rules were taken out of Learned; your corrected cranes keep what you wrote.' ] },
  { v:'20 Dec (D)', office:[
    'Behind the scenes clean-up. Job card numbers now match the same way everywhere (C 125110N = 125110N), so reports always link to their job.' ] },
  { v:'20 Dec (C)', office:[
    'Client inventories: 📋 Current reports – all the items\' reports in one PDF.',
    '🕘 History: per item (every job\'s result, report, certificate and the office\'s changes) and per client (every job with its counts and its files to download again).' ] },
  { v:'20 Dec (B)', office:[
    'Client inventories: going back to the list keeps your place – the client you came from is marked in yellow.' ] },
  { v:'20 Dec (A)', office:[
    'Client inventories ✎ Edit works like the job: Manufacturer (with the makes list), CAPITALS, standard names, and Length only for slings – Height of lift for fall arrestors, Size (thread) for eye bolts and eye nuts.' ] },
  { v:'19 Dec (C)', office:[
    'Client inventories: shackles, eye bolts, eye nuts, slings, harnesses, lanyards and fall arrestors (condemned rule) say 🔁 After replacement – Replaced on, Replacement job no, Replaced by, 📄 Replacement cert – with New item no and New manufacturer boxes. The list keeps the old item no and make (e.g. Replaced 477858 … (was CROSBY)).' ] },
  { v:'19 Dec (B)', office:[
    'Jobs: one ⬇ Files button per job holds all its downloads. The Time column only shows when a job has a time. One magnifier in the search box.' ], tech:[
    'Home: the six report tiles are now one Reports tile – tap it to see them.',
    'Bigger buttons for gloves: ✓ / W / X / N/A on the reports, Safe / Unsafe on the inventory and A / W / X on the vehicle check.' ] },
  { v:'19 Dec (A)', office:[
    'Client inventories → ✎ Edit list: the client\'s list opens in the same page as an inspection job (groups, search, + Add item, Tidy, standard names). Safe / Unsafe there uses the after-repairs rules (repair date, job no, who repaired it). Nothing changes until you press 💾 Save changes.',
    '🧹 Tidy on a paper job: tick or untick each item, with Tick all / Untick all.' ] },
  { v:'18 Dec (L)', office:[
    '🧹 Tidy now takes the manufacturer out of the description (WEB SLING - VITALIFT - 2 METERS → WEB SLING, make VITALIFT, length 2). It fills Make, Length and Size when they are empty or "Unknown". Makes known: the standard ones, every make already typed on a client inventory, and your own – see ⚙ Settings → Descriptions → Manufacturers (✕ to remove, + to add).' ] },
  { v:'18 Dec (K)', office:[
    'A crane keeps the hoist that is on it, with a comma (no C/W): OVERHEAD CRANE, CHAIN HOIST · JIB CRANE, CHAIN HOIST · GANTRY CRANE, CHAIN BLOCK · MONORAIL, CHAIN HOIST. Two hoists: OVERHEAD CRANE, ROPE HOIST, CHAIN BLOCK. Press 🧹 Tidy on a client to update.' ] },
  { v:'18 Dec (J)', office:[
    'CRAWL BEAM is now LOAD BEAM, CRAWL; with a hoist or block: LOAD BEAM, CRAWL, CHAIN HOIST / CHAIN BLOCK. A-frames the same way (A-FRAME, CRAWL …, MOBILE A-FRAME …). A chain hoist stays a CHAIN HOIST (Hoists) – it is not a chain block.' ] },
  { v:'18 Dec (I)', office:[
    '39 new standard names from all client inventories – shelving, staircases, ladders, trestles, jacks, lifting tables, snatch blocks and more – with 6 new groups. 98% of all items now get a standard name; change any of them in Settings → Descriptions.' ] },
  { v:'18 Dec (H)', office:[
    '🧹 Tidy keeps the details now: an eye bolt\'s M16 goes to its size box, harnesses keep C/W (DOUBLE) LANYARD, makes like ILULA and BOVA go to Manufacturer, 2-LEGGED chain slings keep 2 LEG, and every D shackle becomes SHACKLE DEE.' ] },
  { v:'18 Dec (G)', office:[
    'Every inspection certificate (harnesses, man cages, other equipment) is now titled INSPECTION CERTIFICATE.',
    'Client inventories: each client shows ✓ Tidy, or 🧹 N to tidy when 🧹 Tidy descriptions would still change some items.' ] },
  { v:'18 Dec (F)', office:[
    'A started job moved to a later day (e.g. a Saturday) now shows only on that day on the technician\'s phone – no longer also under today.' ],
    tech:[ 'A job the office moved to another day (also a Saturday) shows only on that day – not under today any more.' ] },
  { v:'18 Dec (E)', office:[
    'Settings → Descriptions: Your own names, Groups and Certificates per group under each other; tap any heading to fold a box up (remembered on this computer).',
    'Your own names now pull through: they show at the top of Standard names (marked own), and a name on its own group gets that group in Groups and Certificates per group.' ] },
  { v:'18 Dec (D)', office:[
    'Settings → Descriptions → Groups: change any group\'s name (it shows that way on the inventories and lists), ✕ removes a group, ↺ brings a removed standard group back.' ] },
  { v:'18 Dec (C)', office:[
    'Settings → Descriptions: ✕ removes a standard name (it is no longer used to tidy descriptions); removed names are listed under the table – tap one to bring it back.' ] },
  { v:'18 Dec (B)', office:[
    '⇄ Move: the day you pick on the calendar is used – also a Saturday, Sunday or public holiday.',
    'Settings → Descriptions: add your own groups (Groups box, or + New group… in any Group list); they can be picked for names, on inventories and in Certificates per group.' ] },
  { v:'18 Dec (A)', office:[
    'Home: a 📅 Today card on top – Start day, Continue job (with the client\'s inventory), the next job, or Day ended.' ],
    tech:[ 'Start of day: the odometer is filled in from the same vehicle\'s last closing reading; with no vehicles saved yet there is just one box to type the registration.',
      'Client\'s inventory: a progress bar (e.g. 12 of 40 done) and a ▶ Next button that opens the next item to do.' ] },
  { v:'17 Dec (I)', office:[
    '👷 Who did which groups: tick several groups (or All), pick the technician and press Set ticked groups. Only groups with items marked Safe or Unsafe are shown.',
    'Breakdown job cards no longer have the File box (file updated / new file needed).',
    'Typing fast in a search box no longer loses letters.' ],
    tech:[ 'Breakdown job cards no longer have the File box (file updated / new file needed).' ] },
  { v:'17 Dec (H)', office:[
    'Settings → Descriptions: every standard name can now be changed – name, group and words (* means anything in between), or switched off with Use; ↺ puts a row back.',
    'Settings → Descriptions → Certificates per group: pick Load test or Inspection certificate for a group when certificates are made. Forklifts & stackers included (Inspection certificate replaces the one from the forklift report).' ] },
  { v:'17 Dec (G)', office:[
    'Jobs → 👷 Who did which groups: when two technicians worked on one job, pick who did each group – also after sign-off. Those certificates go in that technician\'s name, signature and LMI number.' ],
    tech:[ 'Two technicians on one job? Each group on the client\'s inventory has a 👷 picker – pick who did that group, and its certificates go in their name.' ] },
  { v:'17 Dec (F)', office:[
    'Supply equipment → ⬇ Inventory list (PDF and Excel) now shows the client\'s whole inventory, with the supplied items added and marked NEW ITEM.' ] },
  { v:'17 Dec (E)', office:[
    'Client inventories → ✎ Edit → 🔧 After repairs: set Safe or Unsafe after a repair, with the repair date, job no and who repaired it. The inventory shows "🔧 Repaired …".',
    '📄 Repair cert makes the repaired item\'s certificate (dated the repair date, in the repairer\'s name). 📄 Cert still gives the certificate from the last job.' ] },
  { v:'17 Dec (D)', office:[
    'Standard descriptions: Excel imports give each item its standard name (crawl beam, load beam complete with crawl … → CRAWL BEAM); the make, SWL and a sling\'s length go to their own boxes. The preview shows what it was.',
    '🧹 Tidy descriptions on a client\'s inventory and 🧹 Tidy descriptions & groups on paper jobs – before → after, you tick what to change.',
    '⚙ Settings → Descriptions: try a description, add your own names with their group, extra words, and what the app learned from your ✎ fixes.' ],
    tech:[ 'Inventory groups are tidier: each standard item name has its own group (e.g. CRAWL BEAM → Crawl beams).' ] },
  { v:'17 Dec (C)', office:[
    'Callouts are in the Email tab: their signed job card can be emailed to the client with Send now, like a breakdown. Waiting callout emails show in Needs attention.' ],
    tech:[ 'New: this What\'s new box. It shows once after an update.' ] },
  { v:'17 Dec (B)', office:[
    'Pay: a public holiday on a weekday that was not worked now counts 8 h normal in the technician\'s pay period and hours report (PAID HOLIDAY). Worked: only the worked hours, at double.' ], tech:[ 'A public holiday on a weekday that you did not work now counts 8 h normal in History, your pay period and the hours report. Worked: the hours you worked, at double.' ] },
  { v:'17 Dec (A)', office:[
    'New: this What\'s new box. It shows once after every update; the 🆕 button at the top opens it again.' ] },
  { v:'16 Dec (C)', office:[
    'Client inventories: the inventory list can be grouped by item location, with the equipment type headings inside each site.' ] },
  { v:'16 Dec (B)', office:[
    'Callouts: the job card shows the hours when the client signs – travel there and back plus site time, rounded up, 4 hours at least.',
    'Callouts can have an assistant; it shows on the callout sheet, in the 📞 Standby callouts box and in the export.' ], tech:[ 'Callouts: the job card works out the hours when the client signs – travel there and back plus site time, rounded up, 4 hours at least.', 'You can add an assistant to a callout.' ] },
  { v:'16 Dec (A)', office:[
    'New: 📞 Standby callouts box on the Jobs tab. Each callout has ⬇ Job card (the signed client copy) and ⬇ Callout sheet (times and km from home and back).',
    'Callouts without a job card number use the client\'s name and a number, e.g. DISTELL 01.',
    'The jobs export has a Callouts sheet.' ], tech:[ 'New: 📞 Standby callout on the start screen and under + Unplanned job – times and km from home to site and back, and the client signs the normal job card.', 'No job card number? Leave it empty – it becomes the client\'s name and a number, e.g. DISTELL 01.' ] },
  { v:'15 Dec (E)', office:[
    'Needs attention box at the top of Jobs: unsigned jobs, emails waiting, jobs not printed, a missing load test, a due backup.',
    'One search box under the tabs finds jobs, clients and inventory items.',
    '📅 Next on finished Load test, Inspection and Service jobs books the next one, filled in.' ] },
  { v:'15 Dec (D)', office:[ 'Client inventories: ⬇ Report downloads an item\'s report.' ] },
  { v:'15 Dec (C)', office:[ '⇄ Move a job to another day or technician.', 'Supply equipment: 🔢 Auto no. for serial numbers.' ] },
];

// the What's new box (Admin: 'office', bco-news-seen; the phone: 'tech', bco-news-seen-tech). all = open it from the 🆕 button
window.BC_showNews = function(field, key, all){
  const list = (window.BC_NEWS || []).filter(n => n[field] && n[field].length); const latest = (window.BC_NEWS || [])[0];
  if (!list.length || !latest || (window.__noNews && !all) || document.getElementById('newsBox')) return;
  let seen = null; try { seen = localStorage.getItem(key); } catch(e){}
  const vs = (window.BC_NEWS || []).map(n => n.v), si = vs.indexOf(seen);
  const items = all ? list.slice(0, 8) : !seen ? list.slice(0, 1) : si < 0 ? list.slice(0, 5) : list.filter(n => vs.indexOf(n.v) < si);
  if (!items.length){ try { localStorage.setItem(key, latest.v); } catch(e){} return; }
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const ov = document.createElement('div'); ov.id = 'newsBox'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', "What's new");
  ov.style.cssText = 'position:fixed;inset:0;z-index:320;background:rgba(11,53,117,.45);display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML = '<div style="background:#fff;border-radius:16px;max-width:560px;width:100%;max-height:85vh;overflow:auto;padding:20px;display:flex;flex-direction:column;gap:12px;box-shadow:0 10px 40px rgba(0,0,0,.25);font-family:inherit;color:#13224F">'
    + '<div style="display:flex;align-items:center;gap:10px"><span style="font-size:26px">🆕</span><div><div style="font-weight:800;font-size:19px;color:#0B3575">What\'s new</div><div style="font-size:13px;color:#5B6B8C">The app was updated – App version ' + esc(latest.v) + '</div></div></div>'
    + items.map(n => '<div style="border-top:1px solid #DDE3EE;padding-top:10px"><div style="font-weight:800;color:#0B3575;margin-bottom:4px">' + esc(n.v) + '</div><ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px;line-height:1.4">'
      + n[field].map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></div>').join('')
    + '<button type="button" id="newsOk" style="background:#FBD220;color:#13224F;border:2px solid #13224F;border-radius:12px;font-weight:800;font-size:17px;font-family:inherit;padding:14px;cursor:pointer">Got it</button></div>';
  document.body.appendChild(ov);
  const close = () => { try { localStorage.setItem(key, latest.v); } catch(e){} ov.remove(); };
  ov.querySelector('#newsOk').onclick = close; ov.onclick = e => { if (e.target === ov) close(); }; ov.querySelector('#newsOk').focus();
};
