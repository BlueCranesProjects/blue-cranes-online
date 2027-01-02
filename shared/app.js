// Shared helpers for every Blue Cranes Online tool.
// Load after firebase-config.js and cloud.js:  <script src="../shared/app.js"></script>
(function(){
  'use strict';
  // the app's own icons (rule: README "App icons"): a small font that draws the signs (✓ ✎ 📍 …) as Blue Cranes line icons, in the colour of the words around them.
  // Every font list starts with BcoIcons; if the file is missing, the phone shows its own signs, as before.
  { const st = document.createElement('style'), u = new URL('../icons/bco-icons.woff2', document.currentScript.src).href; st.id = 'bc-icon-css';
    st.textContent = '@font-face{font-family:BcoIcons;src:url("' + u + '") format("woff2");font-weight:100 900;font-display:block;unicode-range:U+2039-203A,U+21A9,U+21BA-21BB,U+21C4,U+2302,U+23F3,U+24D8,U+25B4,U+25B6,U+25B8,U+25BE,U+2610-2611,U+267B,U+2699,U+26A0,U+2709,U+270D-270F,U+2713-2715,U+2728,U+2753,U+2B06-2B07,U+FE0F,U+FF0B,U+1F195,U+1F389,U+1F39B,U+1F3E0,U+1F3ED,U+1F441,U+1F44D,U+1F464,U+1F477,U+1F4BE,U+1F4C1-1F4C2,U+1F4C4-1F4C5,U+1F4CB-1F4CD,U+1F4CF,U+1F4DD-1F4DE,U+1F4E4-1F4E6,U+1F4F7,U+1F501,U+1F50D-1F50E,U+1F512,U+1F522,U+1F527,U+1F553,U+1F558,U+1F5A8,U+1F5BC,U+1F5C2,U+1F5D1,U+1F69A,U+1F9F9,U+1F9FE}:where(button,input,select,textarea){font-family:BcoIcons,Arial,sans-serif}';
    document.head.appendChild(st); if (document.fonts && document.fonts.load) document.fonts.load('16px BcoIcons', '✓').catch(() => 0); }
  // one look for every search box in the app (input type=search, and the inventory's .isrch box): the same height, border and
  // corners as the other fields, with a magnifier – added after the page's own styles
  const searchCss = () => { if (document.getElementById('bc-search-css')) return; const st = document.createElement('style'); st.id = 'bc-search-css';
    st.textContent = 'html body input[type=search],html body .isrch{box-sizing:border-box;height:46px;border:1.5px solid #AEB8C7;border-radius:10px;background:#fff url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'20\' height=\'20\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23566070\' stroke-width=\'2.2\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'11\' cy=\'11\' r=\'7\'/%3E%3Cpath d=\'m20 20-3.6-3.6\'/%3E%3C/svg%3E") no-repeat 12px center;background-size:20px;font:inherit;font-size:16px;color:#2B2C30;width:100%;min-width:0;-webkit-appearance:none;appearance:none;margin-left:0;margin-right:0}html body input[type=search]{padding:0 12px 0 42px}html body input[type=search]::placeholder,html body .isrch input::placeholder{color:#7A8392}html body input[type=search]:focus,html body .isrch:focus-within{outline:3px solid #F5B826;outline-offset:1px;border-color:#21457F}html body input[type=search]::-webkit-search-cancel-button{cursor:pointer}html body .isrch{display:flex;align-items:center;gap:6px;padding:0 4px 0 42px}html body .isrch input{flex:1;height:100%;border:0;outline:0;background:none;padding:0;font:inherit;font-size:16px;min-width:0}html body .isrch button{border:0;background:none;font-size:16px;color:#566070;cursor:pointer;width:36px;height:36px;border-radius:8px}html body .isrch button:hover{background:#EEF2F7}'; document.head.appendChild(st); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', searchCss); else searchCss();
  const PKEY = 'bco-profile';
  const BC = window.BC = {};
  // the one round logo for PDFs, on white (rule: README "One logo, one picture per machine"); screens show icons/logo.png itself
  { const url = new URL('../icons/logo.png', document.currentScript.src).href; let got = null;
    BC.roundLogo = async () => { if (got) return got; try { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); got = c.toDataURL('image/jpeg', .93); } catch(e){} return got; }; }
  // Christmas look (rule: README "Christmas look"): 1 Dec – 6 Jan every year, on every page (phone and Admin). Only the screen
  // changes – a Santa hat, trees, snowflakes and lights on the top bar, a greetings banner and snow on Home (navy and yellow stay); PDFs, reports and certificates never change.
  // ?xmas=1 / ?xmas=0 in the address forces it on / off (for checking).
  // job card number: C + number + N (not quoted) or Q (quoted) (rule: README "Job card number"). BC.cardBox(input) turns any job number box
  // into that box: the original input stays (hidden) and keeps the whole value, so the page's own code (reading, filling, saving) works as before
  BC.cardParts = v => { const m = /^\s*C?\s*(.*?)\s*([NQ])?\s*$/i.exec(String(v || '')) || []; return { no:String(m[1] || '').toUpperCase().replace(/\s+/g, ''), q:String(m[2] || 'N').toUpperCase() }; };
  BC.cardOf = (no, q) => { no = String(no || '').toUpperCase().replace(/^C/, '').replace(/[NQ]$/, '').replace(/\s+/g, ''); return no ? 'C' + no + (q === 'Q' ? 'Q' : 'N') : ''; };
  BC.cardBox = inp => { if (!inp || inp.dataset.cardbox) return; inp.dataset.cardbox = '1';
    if (!document.getElementById('bcCardCss')){ const st = document.createElement('style'); st.id = 'bcCardCss'; st.textContent = `.bcjc{display:flex;align-items:stretch;border:1.5px solid #D9E0EA;border-radius:12px;background:#fff;overflow:hidden;min-width:0}.bcjc:focus-within{border-color:#FBD220;box-shadow:0 0 0 3px rgba(251,210,32,.35)}
      .bcjc .pre{display:flex;align-items:center;padding:0 4px 0 12px;font-weight:800;font-size:17px;color:#0B3575}.bcjc input{flex:1;min-width:8ch;border:0 !important;box-shadow:none !important;outline:0;padding:10px 2px;font:inherit;font-weight:700;letter-spacing:.02em;background:transparent;height:auto}
      .bcjc .jq{display:flex;gap:4px;padding:5px}.bcjc .jq button{min-width:40px;border:1.5px solid #D9E0EA;border-radius:9px;background:#fff;font:inherit;font-weight:800;color:#566070;cursor:pointer}.bcjc .jq button[aria-pressed="true"]{background:#0B3575;border-color:#0B3575;color:#fff}.bcjc .jq button:disabled{opacity:.5;cursor:default}`; document.head.appendChild(st); }
    const id = (inp.id || 'job') + 'No', box = document.createElement('div'); box.className = 'bcjc';
    box.innerHTML = `<span class="pre" aria-hidden="true">C</span><input id="${id}" inputmode="numeric" autocomplete="off" aria-label="Job card number after the C" placeholder="125260"><div class="jq" role="group" aria-label="Quoted?"><button type="button" data-q="N" title="Not quoted – hours are billed">N</button><button type="button" data-q="Q" title="Quoted – no hours billed">Q</button></div>`;
    inp.parentNode.insertBefore(box, inp); inp.style.display = 'none';
    const lab = inp.id && document.querySelector('label[for="' + inp.id + '"]'); if (lab) lab.htmlFor = id;
    const num = box.querySelector('input'), bs = [...box.querySelectorAll('[data-q]')]; let q = 'N';
    const push = () => { const v = BC.cardOf(num.value, q); if (inp.value !== v){ inp.value = v; inp.dispatchEvent(new Event('input', { bubbles:true })); inp.dispatchEvent(new Event('change', { bubbles:true })); } };
    const show = () => { const c = BC.cardParts(inp.value); if (document.activeElement !== num && num.value !== c.no) num.value = c.no; if (inp.value) q = c.q;
      bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.q === q))); const ro = inp.readOnly || inp.disabled; num.readOnly = ro; bs.forEach(b => b.disabled = ro); };
    num.oninput = () => { if (/^c/i.test(num.value)) num.value = num.value.replace(/^c\s*/i, ''); push(); };
    bs.forEach(b => b.onclick = () => { q = b.dataset.q; bs.forEach(x => x.setAttribute('aria-pressed', String(x === b))); push(); });
    show(); const iv = setInterval(() => { if (!document.body.contains(box)){ clearInterval(iv); return; } show(); }, 600); };
  // a job's task can be a combination, e.g. "Installation / repairs + Load test" (rule: README "Combined tasks"): the parts, and whether any part
  // has the client's inventory and certificates (Inspection or Load test)
  BC.taskParts = t => String(t || '').split(' + ').map(x => x.trim()).filter(Boolean);
  // load beams (rule: README "Load beams"): a deflection is needed before it can be Safe on a load test; the beam itself, also with a crawl, has no crane / hoist report – a beam with a hoist, block or winch does
  const NOBEAM = /clamp|trolley|spreader|lifting\s*beam|beam\s*crawl/i;
  BC.needsDefl = d => /beam|gantry|monorail|runway|girder|overhead[^,]*crane|\bjib\b/i.test(d || '') && !NOBEAM.test(d || '');
  BC.beamOnly = d => /beam/i.test(d || '') && !/hoist|block|winch|crane|gantry|monorail|runway/i.test(d || '');
  // all of a job's reports in one PDF (rule: README "One reports file"): [files] with the reports per kind → one Reports file, the technician's copies for a quote in one of their own
  const REPS = /^(Forklift|Crane_hoist|Man_cage|Pallet_truck|Hydraulic_tipper|Manual_stacker)_reports_/, TREPS = /^TECHNICIAN_(Crane_hoist|Man_cage|Pallet_truck|Hydraulic_tipper|Manual_stacker)_reports_for_quote/;
  BC.oneReports = async (files, onePdf) => { const out = []; for (const [re, to] of [[REPS, 'Reports_'], [TREPS, 'TECHNICIAN_Reports_for_quote']]){ const l = files.filter(f => re.test(f.name)); if (l.length) out.push([l[0], await onePdf(l, l[0].name.replace(re, to))]); }
    return files.filter(f => (!REPS.test(f.name) && !TREPS.test(f.name)) || out.some(o => o[0] === f)).map(f => { const o = out.find(x => x[0] === f); return o ? o[1] : f; }); };
  BC.taskHasInv = t => BC.taskParts(t).some(x => x === 'Inspection' || x === 'Load test');
  BC.taskAllIn = (t, list) => { const p = BC.taskParts(t); return !!p.length && p.every(x => list.includes(x)); };
  // South African public holidays (a holiday on a Sunday moves to the Monday) – used by the schedule (rule: README "Public holidays")
  const _hol = {}; const _p2 = n => String(n).padStart(2, '0');
  BC.holidays = y => { if (_hol[y]) return _hol[y];
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const em = Math.floor((h + l - 7 * m + 114) / 31), ed = ((h + l - 7 * m + 114) % 31) + 1;
    const key = dt => dt.getFullYear() + '-' + _p2(dt.getMonth() + 1) + '-' + _p2(dt.getDate());
    const out = {}; const add = (dt, n) => { out[key(dt)] = n; if (dt.getDay() === 0){ const mo = new Date(dt); mo.setDate(mo.getDate() + 1); out[key(mo)] = n + ' (observed)'; } };
    [[1,1,"New Year's Day"],[3,21,'Human Rights Day'],[4,27,'Freedom Day'],[5,1,"Workers' Day"],[6,16,'Youth Day'],[8,9,"National Women's Day"],[9,24,'Heritage Day'],[12,16,'Day of Reconciliation'],[12,25,'Christmas Day'],[12,26,'Day of Goodwill']].forEach(([mo, dd, n]) => add(new Date(y, mo - 1, dd), n));
    const es = new Date(y, em - 1, ed); const gf = new Date(es); gf.setDate(es.getDate() - 2); const fd = new Date(es); fd.setDate(es.getDate() + 1);
    out[key(gf)] = 'Good Friday'; out[key(fd)] = 'Family Day';
    return _hol[y] = out; };
  BC.holidayName = k => (k && BC.holidays(Number(String(k).slice(0, 4)))[k]) || '';
  // the working days of a job: the first day always counts, then Mon–Fri; public holidays are skipped only when the office said so (j.skipHol);
  // days the office removed from the job (j.skip, rule: README "Remove a day") are left out
  // the days of a job: Mon–Fri from its date; j.add = weekend or holiday days the office picked on purpose (e.g. moved to a Saturday)
  BC.jobDays = (j, max) => { const n = Math.min(max || 30, Math.max(1, Number(j && j.days) || 1)); const out = [j.date]; const d = new Date(j.date + 'T12:00:00'), sk = new Set(j.skip || []), ad = new Set(j.add || []);
    for (let i = 0; out.length < n && i < 400; i++){ d.setDate(d.getDate() + 1); const k = d.getFullYear() + '-' + _p2(d.getMonth() + 1) + '-' + _p2(d.getDate()), wd = d.getDay();
      if (sk.has(k)) continue; if (ad.has(k) || (wd !== 0 && wd !== 6 && !(j.skipHol && BC.holidayName(k)))) out.push(k); } return out; };
  // is a planned job on this day? (rule: README "Multi-day jobs") – used by the time sheet and the home Today card
  BC.onDay = (x, key, today) => { if (!x || !x.date) return false; if (x.done) return x.date === key || (x.parts || []).includes(key);
    const parts = x.parts || [], last = parts[parts.length - 1] || '';
    if (parts.includes(key) || (last && key <= last)) return false;
    // a job already started: a past day it was not worked on is not one of its days (rule: README "Schedule – day numbers")
    if (parts.length && key < today) return false;
    // a job carried on from an earlier day shows today – unless the office moved its next day (today left out, or a later day picked)
    if (x.cont && key === today && !(x.skip || []).includes(key) && !(x.add || []).some(d => d > key)) return true;
    return x.date === key || ((Number(x.days) || 1) > 1 && BC.jobDays(x, 30).includes(key)); };
  BC.season = (d) => { const q = /[?&]xmas=([01])/.exec(location.search); if (q) return q[1] === '1'; d = d || new Date(); const m = d.getMonth(), day = d.getDate(); return m === 11 || (m === 0 && day <= 6); };
  const SVG = b => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" ' + b + '</svg>');
  const TREE = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><rect x="8" y="22" width="4" height="5" fill="#7A4A21"/><path d="M10 2 L19 23 H1 Z" fill="#1E7A46"/><path d="M10 2 L16 15 H4 Z" fill="#2E9B5A"/>'
    + '<circle cx="7" cy="17" r="1.4" fill="#E63946"/><circle cx="13" cy="19" r="1.4" fill="#FBD220"/><circle cx="11" cy="11" r="1.2" fill="#E63946"/><path d="M10 -1 l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#FBD220"/></g>';
  const FLAKE = (x, y, r, o) => '<g transform="translate(' + x + ' ' + y + ')" stroke="#fff" stroke-opacity="' + o + '" stroke-width="1.3" stroke-linecap="round"><path d="M0 -' + r + 'V' + r + 'M-' + (r * .87).toFixed(1) + ' -' + (r / 2) + 'L' + (r * .87).toFixed(1) + ' ' + (r / 2) + 'M-' + (r * .87).toFixed(1) + ' ' + (r / 2) + 'L' + (r * .87).toFixed(1) + ' -' + (r / 2) + '"/></g>';
  BC.seasonBanner = () => BC.season() ? '<div class="bc-xmas-banner" role="note"><div class="bc-xt"></div><div><b>Season\'s greetings from Blue Cranes</b><div>Safe travels and happy holidays to the whole team.</div></div></div>' : '';
  BC.snow = () => { if (!BC.season() || document.getElementById('bc-snow') || !document.body) return; const box = document.createElement('div'); box.id = 'bc-snow'; box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++){ const f = document.createElement('span'); f.textContent = i % 3 ? '❄' : '❅'; f.style.cssText = 'left:' + ((i * 37) % 100) + '%;font-size:' + (9 + (i % 4) * 3) + 'px;animation-duration:' + (11 + (i % 7) * 2) + 's;animation-delay:-' + ((i * 1.7) % 14).toFixed(1) + 's'; box.appendChild(f); }
    document.body.appendChild(box); };
  (function xmas(){ if (!BC.season()) return;
    // Santa hat: red with a shine, drooping tip, fluffy white brim and pom-pom
    const hat = SVG('viewBox="0 0 64 54"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F04A4A"/><stop offset="1" stop-color="#B3121F"/></linearGradient></defs>'
      + '<path d="M8 40 C12 18 26 4 44 6 C54 7 60 14 58 24 C56 30 52 30 50 26 C48 20 44 18 42 22 C40 28 44 34 46 40 Z" fill="url(#r)"/><path d="M16 36 C20 22 30 12 42 10" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '<g fill="#fff"><circle cx="8" cy="42" r="6"/><circle cx="17" cy="44" r="6.5"/><circle cx="27" cy="44" r="6.5"/><circle cx="37" cy="43" r="6.5"/><circle cx="46" cy="41" r="6"/></g><g fill="#E6ECF3"><circle cx="12" cy="46" r="2.5"/><circle cx="32" cy="47" r="2.5"/></g>'
      + '<circle cx="53" cy="29" r="6.5" fill="#fff"/><circle cx="51" cy="27" r="2" fill="#E6ECF3"/>');
    // the top bar: little trees and snowflakes along the top, a string of lights along the bottom
    const strip = SVG('width="120" height="22" viewBox="0 0 120 22">' + FLAKE(8, 9, 4, .7) + TREE(22, 1, .72) + FLAKE(46, 6, 3, .5) + FLAKE(62, 13, 4.5, .75) + FLAKE(80, 6, 2.5, .45) + TREE(90, 2, .62) + FLAKE(112, 11, 3.5, .6));
    const lights = SVG('width="64" height="14" viewBox="0 0 64 14"><path d="M0 3 Q16 9 32 3 T64 3" stroke="#0A2147" stroke-width="1.4" fill="none"/>'
      + ['#E63946', '#FBD220', '#2EC27E', '#4CC9F0'].map((c, i) => { const x = 8 + i * 16, y = i % 2 ? 4 : 6.5; return '<rect x="' + (x - 1.3) + '" y="' + (y - 1) + '" width="2.6" height="2" fill="#0A2147"/><ellipse cx="' + x + '" cy="' + (y + 3.2) + '" rx="2.4" ry="3.3" fill="' + c + '"/><ellipse cx="' + (x - .7) + '" cy="' + (y + 2.2) + '" rx=".7" ry="1.1" fill="#fff" fill-opacity=".6"/>'; }).join(''));
    const trees = SVG('width="86" height="58" viewBox="0 0 86 58">' + TREE(0, 14, 1.55) + TREE(36, 4, 2) + FLAKE(80, 8, 4, .9) + FLAKE(6, 6, 3, .8));
    const st = document.createElement('style'); st.id = 'bc-xmas-css';
    st.textContent = 'html body header{background-image:url("' + strip + '"),url("' + lights + '") !important;background-repeat:repeat-x,repeat-x !important;background-position:84px calc(env(safe-area-inset-top) + 1px),0 calc(100% + 2px) !important;background-size:120px 22px,64px 14px !important}'
      + 'html body header:not([data-hat])::before{display:none}html body header::before{content:"";position:absolute;left:var(--hatx,0px);top:var(--haty,0px);width:var(--hatw,46px);height:calc(var(--hatw,46px) * .85);background:url("' + hat + '") no-repeat center/contain;transform:rotate(-16deg);pointer-events:none;z-index:3;filter:drop-shadow(0 1px 1px rgba(0,0,0,.3))}'
      + '.bc-xmas-banner{grid-column:1/-1;position:relative;overflow:hidden;display:flex;gap:12px;align-items:center;margin:0 0 14px;padding:28px 16px 14px 12px;border-radius:14px;background:linear-gradient(135deg,#0B3575,#16508F);border:2px solid #FBD220;color:#fff;font-size:13px;box-shadow:0 4px 14px rgba(11,53,117,.25)}'
      + '.bc-xmas-banner .bc-xt{flex:0 0 86px;height:58px;background:url("' + trees + '") no-repeat center/contain}.bc-xmas-banner b{display:block;font-size:16px;margin-bottom:2px;color:#FBD220}'
      + '.bc-xmas-banner::after{content:"";position:absolute;inset:0;pointer-events:none;background:url("' + strip + '") repeat-x 0 2px/120px 22px;opacity:.55}'
      + '#bc-snow{position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden}#bc-snow span{position:absolute;top:-20px;color:rgba(140,170,210,.6);animation:bc-fall linear infinite}'
      + '@keyframes bc-fall{to{transform:translateY(calc(100vh + 40px)) translateX(30px)}}@media (prefers-reduced-motion:reduce){#bc-snow{display:none}}';
    (document.head || document.documentElement).appendChild(st);
    // the hat and flakes need the header to be positioned; a sticky header already is
    // the hat sits on the logo itself, wherever the page puts it (Admin's logo is not at the left edge); no logo, no hat
    const fix = () => document.querySelectorAll('header').forEach(h => { if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
      const img = [...h.querySelectorAll('img')].find(i => /logo/i.test(i.className + ' ' + i.getAttribute('src'))); if (!img || !img.offsetWidth){ h.removeAttribute('data-hat'); return; }
      const hr = h.getBoundingClientRect(), ir = img.getBoundingClientRect(), w = Math.round(ir.width * 1.05);
      const x = Math.round(ir.left - hr.left - h.clientLeft - w * .34) + 'px', y = Math.round(ir.top - hr.top - h.clientTop - w * .5) + 'px';
      if (h.style.getPropertyValue('--hatx') !== x) h.style.setProperty('--hatx', x); if (h.style.getPropertyValue('--haty') !== y) h.style.setProperty('--haty', y);
      if (h.style.getPropertyValue('--hatw') !== w + 'px') h.style.setProperty('--hatw', w + 'px'); if (!h.hasAttribute('data-hat')) h.setAttribute('data-hat', ''); });
    let t = 0; const later = () => { clearTimeout(t); t = setTimeout(fix, 60); };
    const go = () => { fix(); new MutationObserver(later).observe(document.body, { childList:true, subtree:true }); addEventListener('resize', later); addEventListener('load', fix); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); })();

  // Where the home screen is, from any tool folder
  BC.home = (function(){ const s = document.currentScript && document.currentScript.src; return s ? new URL('../', s).href : '../'; })();

  // The signed-in person's profile, kept on the phone so tools open instantly (and offline)
  BC.cachedProfile = () => { try { const p = JSON.parse(localStorage.getItem(PKEY) || 'null'); return p && p.name ? p : null; } catch(e){ return null; } };
  // the office's technician list (Admin → Technicians): name, email, own LMI number, signature – kept on the device for offline use
  // A technician with an LMI number tests on their own: their LMI goes under their name and there is no understudy on the load test certificates.
  BC.techs = () => { try { return JSON.parse(localStorage.getItem('bco-techs') || '[]') || []; } catch(e){ return []; } };
  // BC.techsStatus says where the list came from: 'server', 'cache' (no signal – the copy on this phone) or 'refused'
  // (the rules said no: this person is not on Admin → Technicians). Refused is shown on the home screen, never hidden.
  BC.techsStatus = { from:'none' };
  BC.loadTechs = async () => { try { if (!window.Cloud || !window.Cloud.getSetting) { BC.techsStatus = { from:'cache' }; return BC.techs(); }
      const d = await window.Cloud.getSetting('technicians'); const st = (window.Cloud.settingStatus || {}).technicians || { ok:true };
      if (!st.ok){ BC.techsStatus = { from: st.code === 'permission-denied' ? 'refused' : 'cache', code:st.code };
        if (st.code === 'permission-denied'){ try { localStorage.removeItem('bco-techs'); } catch(e){} return []; }   // not allowed: the old copy is not used either
        return BC.techs(); }
      const list = (d && Array.isArray(d.list)) ? d.list : [];
      BC.techsStatus = { from:'server' };
      try { localStorage.setItem('bco-techs', JSON.stringify(list)); } catch(e){} return list; } catch(e){ BC.techsStatus = { from:'cache', code:'error' }; return BC.techs(); } };
  // a signed-in technician whom the rules refuse (not on Admin → Technicians) sees it straight away, on any page – not a silent fallback
  BC.checkListed = async () => { try {
      if (!window.Cloud || !(await window.Cloud.ready)) return;
      const u = await new Promise(r => window.Cloud.onAuth(r)); if (!u || !u.verified) return;
      if (window.Cloud.isAdmin && await window.Cloud.isAdmin()) return;
      await BC.loadTechs(); if (BC.techsStatus.from !== 'refused' || document.getElementById('bcNotListed')) return;
      const b = document.createElement('div'); b.id = 'bcNotListed'; b.setAttribute('role', 'alert');
      b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;background:#9b1c1c;color:#fff;border-radius:12px;padding:12px 44px 12px 14px;font:600 14px/1.4 BcoIcons,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)';
      b.innerHTML = '🔒 You are not on the office\'s Technicians list yet (' + String(u.email || '').replace(/[<>&"]/g, '') + '). Ask the office to add you in Admin → Technicians. Until then client emails can\'t be sent and the technicians\' details are not shown.<button aria-label="Close" style="position:absolute;right:8px;top:8px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer">×</button>';
      b.querySelector('button').onclick = () => b.remove(); document.body.appendChild(b);
    } catch(e){} };
  if (!/\/admin\//.test(location.pathname)) (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', () => BC.checkListed()) : BC.checkListed());
  BC.techOf = email => { const e = String(email || '').trim().toLowerCase(); return e ? (BC.techs().find(t => String(t.email || '').trim().toLowerCase() === e) || null) : null; };
  BC.myLmi = () => { try { const t = BC.techOf(window.Cloud && window.Cloud.email && window.Cloud.email()); return (t && String(t.lmi || '').trim()) || ''; } catch(e){ return ''; } };
  BC.cacheProfile = p => { try { if (p) localStorage.setItem(PKEY, JSON.stringify(p)); else localStorage.removeItem(PKEY); } catch(e){} };
  BC.goHome = q => { location.href = BC.home + (q || ''); };

  // For tool pages: make sure someone is signed in with a profile, otherwise send them to the home screen.
  // Resolves with { user, profile } once confirmed (or straight away from the phone's copy when offline).
  BC.requireUser = () => new Promise(async resolve => {
    const cached = BC.cachedProfile();
    if (!window.Cloud && document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once:true }));
    const on = window.Cloud ? await window.Cloud.ready : false;
    if (!on){ resolve({ user:null, profile: cached || { name:'' } }); return; }   // cloud not set up: work on the phone
    let done = false;
    window.Cloud.onAuth(async u => {
      if (!u && done){   // already signed in on this page: a short sign-in hiccup (e.g. another frame starting up) is not a sign-out
        await new Promise(r => setTimeout(r, 3000)); if (window.Cloud.user && window.Cloud.user()) return; }
      if (!u){ BC.cacheProfile(null); const f = location.href.startsWith(BC.home) ? location.href.slice(BC.home.length).split(/[?#]/)[0].replace(/index\.html$/, '') : '';
        // the office PC's automatic runs (?printrun=auto, ?backup=auto) keep their setting through the sign-in page
        const q = /^\?(printrun|backup)=auto$/.test(location.search) ? '&q=' + location.search.slice(1).replace('=', '-') : '';
        BC.goHome(/^[a-z]+\/$/.test(f) ? '?next=' + f.slice(0, -1) + q : ''); return; }   // come back here after signing in
      if (done) return; done = true;
      if (u.verified === false && window.Cloud.checkVerified){ BC.goHome(); return; }
      // the profile saved on this phone is used straight away; the account's copy is looked up behind it for next time (rule: README "Calm pages")
      let p = null; if (cached && cached.uid === u.uid && cached.signature){ p = cached; window.Cloud.getItem('profile').then(n => { if (n && n.name){ n.uid = u.uid; BC.cacheProfile(n); } }).catch(() => {}); }
      else try { p = await window.Cloud.getItem('profile'); } catch(e){}
      if (p && p.name){ p.uid = u.uid; BC.cacheProfile(p); }
      else if (cached && cached.uid === u.uid) p = cached;
      else { BC.goHome('?profile=1'); return; }
      // admins use the technician tools too (paper jobs, their own jobs) – no longer sent to Admin from these pages
      try { if (window.Cloud.saveUser) window.Cloud.saveUser({ email:String(u.email || '').toLowerCase(), name:(p && p.name) || '', seen:new Date().toISOString() }); } catch(e){}
      BC.loadTechs().then(() => window.dispatchEvent(new Event('bc-techs'))).catch(() => {});
      resolve({ user:u, profile:p });
    });
  });

  // ---------- a job's inventory and reports (rule: README "Deleting a job, changing its client") ----------
  // the inventory of a job on the phone: by its number, its job on the time sheet (jid), or its scheduled job
  const REP_ID = { forklift:'fl-', crane:'cr-', mancage:'cr-', pallettruck:'pt-', tipper:'tp-', mstacker:'ms-' }, sid = x => String(x).replace(/\//g, '_');
  BC.eqLists = () => { try { return JSON.parse(localStorage.getItem('bco-equipment') || '{}') || {}; } catch(e){ return {}; } };
  BC.listOfJob = (date, j, all) => { all = all || BC.eqLists(); const id = (date + '_' + (j.card || j.customer || j.desc || 'job')).replace(/[^\w\-]+/g, '_');
    return all[id] || Object.values(all).find(v => v && (v.also || []).includes(id)) || (j.sched ? Object.values(all).find(v => v && v.sched === j.sched) : j.jid && Object.values(all).find(v => v && v.jid === j.jid)) || null; };
  const repDb = kind => new Promise((res, rej) => { const q = indexedDB.open('bc-' + kind, 1); q.onupgradeneeded = () => q.result.createObjectStore('reports', { keyPath:'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const repTx = async (kind, mode, fn) => { const db = await repDb(kind); return new Promise((res, rej) => { const t = db.transaction('reports', mode), out = fn(t.objectStore('reports')); t.oncomplete = () => { db.close(); res(out && out.result); }; t.onerror = t.onabort = () => { db.close(); rej(t.error); }; }); };
  // the saved reports that belong to one inventory: linked on an item, or the same day, client and job number
  BC.reportsOfList = async l => { const nos = new Set((l.rows || []).map(r => r.report && r.report.no).filter(Boolean)), ids = new Set(); (l.rows || []).forEach(r => ['fl', 'cr', 'mc', 'pt', 'tp', 'ms'].forEach(k => { if (r[k]) ids.add(String(r[k])); }));
    const out = []; for (const kind of Object.keys(REP_ID)){ let all = []; try { all = await repTx(kind, 'readonly', st => st.getAll()) || []; } catch(e){}
      all.forEach(r => { const f = (r.state && r.state.f) || {}; const sameJob = (f.date || r.date) === l.date && [l.job].concat(l.jobsWas || []).some(x => BC.cardCore(x) === BC.cardCore(f.jobno)) && BC.custKey(f.customer) === BC.custKey(l.customer);
        if (sameJob || ((ids.has(String(r.id)) || nos.has(f.docno)) && BC.custKey(f.customer) === BC.custKey(l.customer))) out.push({ kind, r }); }); }
    return out; };
  // take an inventory and its reports away: off the phone, and in the account the same document stays, marked "deleted" (nothing reads that kind; it can be put back)
  const markGone = async (docId, was, local) => { const C = window.Cloud; if (!C || !C.putItem || !(C.user && C.user())) return; let d = null; try { d = await C.getItem(docId); } catch(e){}
    d = Object.assign({}, d || local || {}); if (d.kind === 'deleted') return; delete d.kind; await C.putItem(docId, Object.assign(d, { kind:'deleted', was, goneAt:Date.now() })); };
  BC.dropList = async l => { const reps = await BC.reportsOfList(l);
    for (const { kind, r } of reps){ try { await repTx(kind, 'readwrite', st => { st.delete(r.id); }); } catch(e){} await markGone(REP_ID[kind] + sid(r.id), kind, r); }
    const all = BC.eqLists(); delete all[l.id]; BC.lsSet('bco-equipment', JSON.stringify(all)); await markGone('eq-' + sid(l.id), 'equipment', l); return reps.length; };
  // what was deleted in the account (on this or another phone / tablet), so an older copy here is not sent back: document id → when
  BC.goneIds = async () => { const m = new Map(); try { (await window.Cloud.listKind('deleted')).forEach(d => m.set(d.id, (d.data && d.data.goneAt) || 0)); } catch(e){} return m; };
  // the client's name was corrected on the job: its reports that say the old name follow
  BC.renameReports = async (l, from, to) => { let n = 0; for (const { kind, r } of await BC.reportsOfList(Object.assign({}, l, { customer:from }))){ r.state.f.customer = to; r.savedAt = Date.now();
      try { await repTx(kind, 'readwrite', st => { st.put(r); }); n++; } catch(e){ continue; }
      const id = REP_ID[kind] + sid(r.id); try { const d = await window.Cloud.getItem(id); if (d && d.state && d.state.f){ d.state.f.customer = to; d.savedAt = r.savedAt; await window.Cloud.putItem(id, d); } } catch(e){} }
    return n; };
  // After the phone / tablet was emptied (sign-out, or another person signed in): put the person's inventories,
  // saved reports and unfinished reports back on it from the account, so the job pages show them straight away.
  // Only fills in what is missing or older; returns how many things came back.
  BC.restoreDevice = async () => {
    let flag = null; try { flag = localStorage.getItem('bco-restore'); } catch(e){}
    if (!flag || !window.Cloud || !window.Cloud.listKind || !(window.Cloud.user && window.Cloud.user())) return 0;
    if (BC._restoring) return BC._restoring;
    BC._restoring = (async () => { let n = 0;
      const newer = (a, b) => !b || (a.savedAt || 0) > (b.savedAt || 0);
      // inventories
      const eq = await window.Cloud.listKind('equipment'); let lists = {}; try { lists = JSON.parse(localStorage.getItem('bco-equipment') || '{}') || {}; } catch(e){}
      eq.forEach(d => { const r = d.data; if (!r || !r.id) return; delete r.kind; const was = JSON.stringify(lists[r.id] || null); lists[r.id] = BC.mergeList(lists[r.id], r); if (JSON.stringify(lists[r.id]) !== was) n++; });
      BC.lsSet('bco-equipment', JSON.stringify(lists));
      // unfinished reports
      for (const [kind, key] of [['crane-draft', 'bc-crane-drafts'], ['forklift-draft', 'bc-forklift-drafts'], ['mancage-draft', 'bc-mancage-drafts'], ['pallettruck-draft', 'bc-pallettruck-drafts'], ['tipper-draft', 'bc-tipper-drafts'], ['mstacker-draft', 'bc-mstacker-drafts']]){
        const rem = await window.Cloud.listKind(kind); let d = {}; try { d = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch(e){}
        let ch = false; rem.forEach(x => { const r = x.data; if (r && r.id && r.state && newer(r, d[r.id])){ delete r.kind; d[r.id] = r; ch = true; n++; } });
        if (ch) try { localStorage.setItem(key, JSON.stringify(d)); } catch(e){}
      }
      // saved reports (same store the report pages use)
      for (const kind of ['crane', 'forklift', 'mancage', 'pallettruck', 'tipper', 'mstacker']){
        const rem = await window.Cloud.listKind(kind); if (!rem.length) continue;
        const db = await new Promise((res, rej) => { const q = indexedDB.open('bc-' + kind, 1); q.onupgradeneeded = () => q.result.createObjectStore('reports', { keyPath:'id' }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
        const have = await new Promise(res => { const out = {}; const c = db.transaction('reports').objectStore('reports').openCursor(); c.onsuccess = () => { const k = c.result; if (k){ out[k.value.id] = k.value; k.continue(); } else res(out); }; c.onerror = () => res(out); });
        await new Promise(res => { const t = db.transaction('reports', 'readwrite'), st = t.objectStore('reports');
          rem.forEach(x => { const r = x.data; if (r && r.id && newer(r, have[r.id])){ delete r.kind; st.put(r); n++; } }); t.oncomplete = t.onerror = t.onabort = () => res(); });
        db.close();
      }
      try { localStorage.removeItem('bco-restore'); } catch(e){}
      return n; })();
    try { return await BC._restoring; } catch(e){ console.error('Restore failed', e); return 0; } finally { BC._restoring = null; }
  };

  // Phones: share sheet (WhatsApp, Files, email…). Elsewhere: normal download. Several files go in one share.
  // a phone or tablet (touch screen) – a PC with Windows' share window gets a normal download instead
  BC.isPhone = () => { try { if (!(navigator.share && navigator.canShare)) return false; const ua = navigator.userAgent || '';
      return /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); } catch(e){ return false; } };   // iPads say "Macintosh" but have touch
  BC.saveFiles = async (files, title) => {
    const list = files.map(f => new File([f.blob], f.name, { type: f.type || f.blob.type || 'application/octet-stream' }));
    BC._dlAt = Date.now();
    // phone / tablet: ask – Download (into the phone's Downloads) or Share (WhatsApp, email, Drive…)
    if (BC.isPhone() && navigator.canShare && navigator.share && navigator.canShare({ files:list })){
      const pick = await BC.askSaveOrShare(list);
      if (!pick) return null;
      if (pick === 'share'){
        try { await navigator.share({ files:list, title: title || list[0].name }); return 'shared'; }
        catch(e){ if (e && e.name === 'AbortError') return null; }
      }
    }
    list.forEach((f, i) => setTimeout(() => {
      const url = URL.createObjectURL(f); const a = document.createElement('a');
      a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, i * 400));
    return 'downloaded';
  };
  // ---------- client emails: sent from the office's Google account by a small Google script (Admin → Email has the setup) ----------
  // cfg = { url, key } (settings/email); mail = { to, subject, text, html, files:[{ blob, name, type }] } → { ok, error }
  const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  // several addresses ("a@x.co.za, b@y.co.za" – comma, semicolon or space): one email to each, so the Google script stays the same
  BC.mailList = v => String(v || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  BC.sendMail = async (cfg, mail) => {
    const tos = BC.mailList(mail && mail.to);
    if (tos.length > 1){ for (const t of tos){ const r = await BC.sendMail(cfg, Object.assign({}, mail, { to:t })); if (!r.ok) return r; } return { ok:true }; }
    if (!cfg || !cfg.url) return { ok:false, error:'Email is not set up yet (Admin → Email), or you are not on Admin → Technicians – ask the office' };
    // the script checks this sign-in with Google (who is sending, are they staff); no secret key lives on the phones any more
    const idToken = window.Cloud && window.Cloud.idToken ? await window.Cloud.idToken() : null;
    if (!idToken && !cfg.key) return { ok:false, error:'no connection' };
    // no navigator.onLine check: some browsers (VPN, private mode) say offline while the internet works – just try
    try {
      const files = []; for (const f of (mail.files || [])) files.push({ name:f.name, type:f.type || f.blob.type || 'application/pdf', data:await b64(f.blob) });
      // ref: the same sign-off to the same address is sent only once (resend: the office's "Send again"); key: only for an old script until it is replaced
      const body = JSON.stringify(Object.assign({ idToken, to:mail.to, subject:mail.subject, text:mail.text, html:mail.html || '', files, test:!!mail.test,
        ref:mail.ref || '', resend:mail.resend === 'unsure' ? 'unsure' : !!mail.resend, job:mail.job || '', jobId:mail.jobId || '' }, cfg.key ? { key:cfg.key, fromName:cfg.fromName || 'Blue Cranes', replyTo:cfg.replyTo || '' } : {}));
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 90000);
      // text/plain keeps it a "simple" request, which a Google script answers without extra checks
      const r = await fetch(cfg.url, { method:'POST', body, headers:{ 'Content-Type':'text/plain;charset=utf-8' }, redirect:'follow', signal:ctl.signal }); clearTimeout(tm);
      const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch(e){}
      // pending (another request is sending it), unsure (it may have gone – check the log) and busy are never "sent"
      return j && j.ok ? { ok:true, dup:!!j.dup } : { ok:false, error:(j && j.error) || ('The email service answered ' + r.status), pending:!!(j && j.pending), unsure:!!(j && j.unsure), busy:!!(j && j.busy) };
    } catch(e){ return { ok:false, error:e && e.name === 'AbortError' ? 'timeout' : 'no connection' }; }
  };
  // the little "Download or Share?" sheet on phones; resolves 'download', 'share' or null (closed)
  BC.askSaveOrShare = list => new Promise(res => {
    const n = list.length, what = n === 1 ? list[0].name : n + ' files';
    const bg = document.createElement('div'); bg.id = 'bcSaveAsk';
    bg.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(10,20,40,.45);display:flex;align-items:flex-end;justify-content:center';
    bg.innerHTML = `<div role="dialog" aria-label="Save or share" style="background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));font-family:inherit;box-shadow:0 -6px 24px rgba(0,0,0,.25)">
      <div style="font-weight:800;font-size:17px;color:#0b2a5b;margin-bottom:2px">Save or share?</div>
      <div style="font-size:13px;color:#5b6577;margin-bottom:12px;word-break:break-all">${String(what).replace(/[<>&]/g, '')}</div>
      <button type="button" data-p="download" style="display:block;width:100%;height:54px;border:0;border-radius:12px;background:#0b2a5b;color:#fff;font:inherit;font-weight:800;font-size:16px;margin-bottom:8px;cursor:pointer">⬇ Download to this phone</button>
      <button type="button" data-p="share" style="display:block;width:100%;height:54px;border:2px solid #0b2a5b;border-radius:12px;background:#fff;color:#0b2a5b;font:inherit;font-weight:800;font-size:16px;margin-bottom:8px;cursor:pointer">📤 Share – WhatsApp, email, Drive…</button>
      <button type="button" data-p="" style="display:block;width:100%;height:44px;border:0;background:none;color:#5b6577;font:inherit;font-weight:700;font-size:15px;cursor:pointer">Cancel</button></div>`;
    const done = v => { bg.remove(); res(v || null); };
    bg.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) done(b.dataset.p); else if (e.target === bg) done(null); });
    document.body.appendChild(bg);
  });
  BC.saveFile = (blob, name, type, title) => BC.saveFiles([{ blob, name, type }], title);

  // Short names inside zip folders: Windows can't unzip paths longer than 260 characters, and the folder already says
  // which job it is, so files are just "Inventory.pdf", "Certificates.pdf", "Crane reports.pdf", "Load test certificate C7101-5.pdf" …
  BC.zipFile = n => { n = String(n || 'file'); const ext = (/\.[a-z0-9]{2,4}$/i.exec(n) || [''])[0], b = n.slice(0, n.length - ext.length);
    const map = [[/^Job_/i, 'Job PDF (print)'], [/^TECHNICIAN_Reports/i, 'Reports for quote - technician'], [/^Reports_/i, 'Reports'], [/^TECHNICIAN_Crane/i, 'Crane reports - technician'], [/^TECHNICIAN_Man_cage/i, 'Man cage reports - technician'], [/^TECHNICIAN_Pallet_truck/i, 'Pallet truck reports - technician'], [/^TECHNICIAN_Hydraulic_tipper/i, 'Tipper reports - technician'], [/^TECHNICIAN_Manual_stacker/i, 'Manual stacker reports - technician'], [/^TECHNICIAN_Equipment_for_quote/i, 'Equipment for quote - technician'], [/^Report_and_time_card/i, 'Report and time card'], [/^Delivery_note/i, 'Delivery note'], [/^Crane_hoist_reports/i, 'Crane reports'], [/^Man_cage_reports/i, 'Man cage reports'], [/^Man_Cage_Inspection/i, 'Man cage report'], [/^Pallet_truck_reports/i, 'Pallet truck reports'], [/^Pallet_Truck_(Inspection|Load_Test)/i, 'Pallet truck report'], [/^Hydraulic_tipper_reports/i, 'Tipper reports'], [/^Manual_stacker_reports/i, 'Manual stacker reports'], [/^Hydraulic_Tipper_(Inspection|Load_Test)/i, 'Tipper report'], [/^Manual_Stacker_(Inspection|Load_Test)/i, 'Manual stacker report'], [/^Forklift_reports/i, 'Forklift reports'],
      [/^Certificates/i, 'Certificates'], [/^Inventory/i, 'Inventory'], [/^Time.?sheet/i, 'Time sheet']];
    for (const [re, t] of map) if (re.test(b)) return t + ext;
    const m = /^(.+?)_((?:CR|C|F)\d[\w.-]*?)(?=_|$)/.exec(b);
    if (m) return (m[1].replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^./, c => c.toUpperCase()) + ' ' + m[2]).slice(0, 60) + ext;
    return b.replace(/_/g, ' ').slice(0, 50).trim() + ext; };
  // In-page screens (time sheet views, Admin tabs and job forms, inventory screens, report lists) get their own steps in the browser history,
  // so the phone's back button and the on-screen ‹ go to the previous screen instead of leaving the page.
  // BC.viewHistory({ snap:() => {…where am I…}, restore:s => {…go there…}, render }) → { note(), canBack(), back(fallback) }; call note() after every render.
  BC.viewHistory = ({ snap, restore, render }) => {
    let restoring = false; const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const api = {
      start(){ try { const h = history.state; if (h && h.bcv){ restoring = true; try { restore(h.bcv); } finally { restoring = false; } } else history.replaceState({ bcv:snap(), d:0, y:0 }, ''); } catch(e){} },
      note(){ if (restoring) return; let s; try { s = snap(); } catch(e){ return; } const h = history.state; if (h && h.bcv && same(h.bcv, s)) return;
        try { if (h && h.bcv) history.replaceState(Object.assign({}, h, { y:window.scrollY }), ''); history.pushState({ bcv:s, d:((h && h.d) || 0) + 1, y:0 }, ''); } catch(e){} },
      canBack: () => !!(history.state && history.state.bcv && history.state.d > 0),
      back(fallback){ if (api.canBack()) history.back(); else if (fallback) fallback(); }
    };
    window.addEventListener('popstate', e => { const h = e.state; if (!h || !h.bcv) return; restoring = true; try { restore(h.bcv); render(); } catch(err){ console.error(err); } finally { restoring = false; }
      const y = h.y || 0; setTimeout(() => window.scrollTo(0, y), 30); });
    return api;
  };

  // a job's folder: "C124699 PERDEBERG CELLARS" (+ the date in front for exports of many jobs)
  BC.zipDir = (job, customer, date) => [date || '', String(job || 'no nr').replace(/\s+/g, ''), String(customer || '').trim().slice(0, 24).trim()]
    .filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, '-');

  // Report "Job details" that fold up into a short summary – used by every report (forklift, crane, future ones).
  // BC.foldDetails({ head, body, sum, badge, missing:() => ['customer', …], lines:() => ['line 1', 'line 2'] })
  // → { render(), reset() }: opens by itself when something is missing when a report loads, otherwise folded;
  //   after that only a tap on the header or summary opens / closes it. Page CSS: .sech/.sc/.chev and .jdsum.
  BC.foldDetails = o => {
    const E = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
    let open = null;
    const render = () => {
      if (!o.head) return; const miss = o.missing(); if (open === null) open = miss.length > 0;
      o.head.classList.toggle('open', open); o.head.setAttribute('aria-expanded', open); o.body.style.display = open ? '' : 'none';
      o.badge.textContent = miss.length ? miss.length + ' to fill in' : '✓ Done'; o.badge.classList.toggle('full', !miss.length);
      o.sum.style.display = open ? 'none' : '';
      o.sum.innerHTML = open ? '' : o.lines().filter(Boolean).map(E).join('<br>') + (miss.length ? '<br><span class="miss">Still to fill in: ' + E(miss.join(', ')) + '</span>' : '');
    };
    const tog = () => { open = !open; render(); };
    if (o.head){ o.head.onclick = tog; o.sum.onclick = tog; }
    // a "Fold up" button at the bottom of the details (data-jdclose), so it can be closed without scrolling back up
    if (o.body) o.body.querySelectorAll('[data-jdclose]').forEach(b => b.onclick = () => { open = false; render(); const t = o.head.getBoundingClientRect().top; if (t < 80) window.scrollTo({ top:Math.max(0, window.scrollY + t - 100) }); });
    return { render, reset(){ open = null; render(); } };
  };

  // Turn a photo/scan of a signature into a trimmed PNG with a see-through background
  BC.fileToSig = async file => {
    if (file.type && !/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp|gif|bmp)$/i.test(file.name)) throw new Error('type');
    const im = await new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = () => rej(new Error('read')); fr.onload = () => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = fr.result; }; fr.readAsDataURL(file); });
    const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height; if (!W0 || !H0) throw new Error('decode');
    const sc = Math.min(1, 1000 / Math.max(W0, H0)), w = Math.max(1, Math.round(W0 * sc)), h = Math.max(1, Math.round(H0 * sc));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), p = d.data, n = w * h, lum = new Uint8Array(n);
    for (let k = 0; k < n; k++) lum[k] = (p[k*4]*0.3 + p[k*4+1]*0.59 + p[k*4+2]*0.11) | 0;
    const hist = new Uint32Array(256); for (let k = 0; k < n; k++) hist[lum[k]]++; let acc = 0, paper = 255; for (let v = 0; v < 256; v++){ acc += hist[v]; if (acc >= n * 0.8){ paper = v; break; } }
    const cut = Math.max(40, paper - Math.max(35, paper * 0.22));
    let minX = w, minY = h, maxX = -1, maxY = -1, ink = 0;
    for (let k = 0; k < n; k++){ const i = k*4; if (lum[k] > cut){ p[i+3] = 0; } else { ink++; const a = Math.min(255, Math.round((cut - lum[k]) / Math.max(1, cut) * 255 * 2.2)); p[i] = 19; p[i+1] = 34; p[i+2] = 79; p[i+3] = Math.max(90, a); const X = k % w, Y = (k - X) / w; if (X < minX) minX = X; if (X > maxX) maxX = X; if (Y < minY) minY = Y; if (Y > maxY) maxY = Y; } }
    if (maxX < 0 || ink < 20) return c.toDataURL('image/png');
    x.putImageData(d, 0, 0); const pad = 8; minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad); maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
    const o = document.createElement('canvas'); o.width = maxX - minX + 1; o.height = maxY - minY + 1; o.getContext('2d').drawImage(c, minX, minY, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  };

  // Back buttons marked data-back go back in the phone's history when the previous page was the one they lead to,
  // so the time sheet / inventory opens where you were instead of adding another page to go back through.
  // data-back="auto": back to whatever app page opened this one; data-back="match": only when that page is the link's target
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[data-back]'); if (!a) return;
    let ref = null; try { ref = document.referrer ? new URL(document.referrer) : null; } catch(_){}
    if (!ref || ref.origin !== location.origin || ref.pathname === location.pathname || history.length < 2 || /[?&]embed=1/.test(ref.search)) return;
    if (!ref.pathname.startsWith(new URL(BC.home).pathname)) return;
    const clean = p => p.replace(/index\.html$/, '');
    if (a.dataset.back === 'match' && clean(ref.pathname) !== clean(new URL(a.href, location.href).pathname)) return;
    e.preventDefault(); history.back();
  });

  // Spell check on every page: words are checked (red underline, tap for the right spelling) and the phone's keyboard
  // corrects typing in notes, descriptions, locations and remarks. Numbers, codes, serial / job / cert numbers, emails and
  // registrations are left alone; names (customer, contact, technician, manufacturer) are underlined but never changed automatically.
  // A field can opt out with data-nospell.
  const SKIP_TYPE = /^(email|password|number|tel|url|date|time|datetime-local|month|week|color|range|file|checkbox|radio|hidden|button|submit|reset|image|search)$/i;
  const CODE = /serial|card|job|docno|doc|cert|reg|odo|swl|wll|lmi|ton|kg|mass|load|year|dom|phone|cell|tel|email|mail|pass|code|vin|plate|qty|count|hrs|hour|km|no$|nr|num|item|ref|search|model|^q$/i;
  const NAME = /name|cust|contact|client|tech|assist|company|who|sign|witness|eng|under|make|manuf/i;
  function tuneField(el){
    if (!el || el.dataset.spell || el.hasAttribute('data-nospell')) return;
    el.dataset.spell = '1';
    if (el.tagName === 'INPUT' && SKIP_TYPE.test(el.type || 'text')) return;
    const im = el.getAttribute('inputmode'); if (im && im !== 'text') return;
    if (el.classList.contains('num') || el.readOnly) return;
    const key = [el.id, el.name, el.dataset.f, el.dataset.k, el.getAttribute('autocomplete')].filter(Boolean).join(' ');
    if (el.tagName === 'INPUT' && CODE.test(key) && !/desc|note|remark|reason|loc|comment/i.test(key)) { el.spellcheck = false; el.setAttribute('autocorrect', 'off'); return; }
    el.spellcheck = true;
    if (el.tagName === 'INPUT' && NAME.test(key)) { el.setAttribute('autocorrect', 'off'); if (!el.hasAttribute('autocapitalize')) el.setAttribute('autocapitalize', 'words'); return; }
    if (!el.hasAttribute('autocorrect')) el.setAttribute('autocorrect', 'on');
    if (!el.hasAttribute('autocapitalize')) el.setAttribute('autocapitalize', 'sentences');
  }
  const tuneAll = root => { (root.querySelectorAll ? root.querySelectorAll('input, textarea') : []).forEach(tuneField); if (root.matches && root.matches('input, textarea')) tuneField(root); };
  function startSpell(){
    if (!document.documentElement.lang || document.documentElement.lang === 'en') document.documentElement.lang = 'en-ZA';   // South African English spelling (colour, metre…)
    tuneAll(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) tuneAll(n); }))).observe(document.documentElement, { childList:true, subtree:true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startSpell, { once:true }); else startSpell();

  // ---------- inventories: never let an older copy undo newer work ----------
  // Every item (row) carries t = when it was last changed. Two copies of the same inventory are combined item by item:
  // the newer item wins, items only in one copy are kept, items deleted (l.del[id] = time) stay deleted.
  BC.mergeList = (a, b) => {
    if (!a || !a.rows) return b; if (!b || !b.rows) return a;
    const [nw, od] = (b.savedAt || 0) >= (a.savedAt || 0) ? [b, a] : [a, b];
    const out = Object.assign({}, od, nw);
    const del = Object.assign({}, od.del || {}); Object.entries(nw.del || {}).forEach(([k, v]) => { if (!del[k] || v > del[k]) del[k] = v; });
    const byO = new Map((od.rows || []).filter(r => r && r.id).map(r => [r.id, r])), inN = new Set();
    const rows = [];
    (nw.rows || []).forEach(r => { if (!r) return; if (!r.id){ rows.push(r); return; } inN.add(r.id); const o = byO.get(r.id); rows.push(o && (o.t || 0) > (r.t || 0) ? o : r); });
    (od.rows || []).forEach(r => { if (r && r.id && !inN.has(r.id)) rows.push(r); });
    out.rows = rows.filter(r => !(r.id && del[r.id] && del[r.id] >= (r.t || 0)));
    if (Object.keys(del).length) out.del = del;
    ['locs', 'pre', 'also'].forEach(k => { const u = [...new Set([...(od[k] || []), ...(nw[k] || [])])]; if (u.length) out[k] = u; });
    out.savedAt = Math.max(a.savedAt || 0, b.savedAt || 0);
    return out;
  };

  // ---------- client inventories register (rule: README "Client inventories register") ----------
  // One master list per client, built from every inventory the technicians saved, the paper jobs and the items the
  // office loaded on jobs. Newest result per item wins; a newer job that has the item but no result yet keeps the last result.
  // Admin builds it and shares a copy (Firestore register/…) that technicians can read; nothing in the jobs is changed.
  const RFP = [/harness|positioning\s*belt|work[\s-]*belt|suspension\s*trauma|trauma\s*(relief\s*)?straps?/i, /lanyard/i,
    /self[\s-]*retract|\bsrls?\b|retractable|inertia|retrieval\s*srl|confined[\s-]*space\s*retrieval\s*winch|fall[\s-]*arrest(?!er|\s*system)/i,
    /life\s*-?\s*line|rigid\s*rail|guided[\s-]*type|fall[\s-]*arrester|rope\s*grab|travel+ing\s*(cable|beam)?\s*anchor/i,
    /rescue|evacuation|retrieval|stretcher|casualty|confined[\s-]*space/i,
    /static\s*rope|dynamic\s*rope|kernmantle|rope\s*protector|descender|ascender|back[\s-]*up\s*device|rope\s*clamp|pulley\s*system|rope[\s-]*adjust|rope[\s-]*access|rope\s*bag/i, /anchor/i];
  const RNOREPAIR = /shackle|\bbow\b|eye\s*-?\s*bolt|eye\s*-?\s*nut|round\s*sling|endless|web\s*-?\s*sling|webbing|flat\s*sling|wire\s*rope\s*sling|^(?!.*chain).*\bslings?\b|harness|lanyard|fall\s*arrest|inertia|retract|\bsrl\b|lifeline|rescue\s*(device|winch)/i;
  const rUp = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');
  // a renamed client (Admin → Client inventories → ✎ Client details; rule: README "Client details"): the new name leads to the same client as the old one, in Admin and on
  // the phones. { <key of the new name>: <the client's own key> }, kept on the device so it works from the first moment and without signal
  let custAlias = {}; try { custAlias = JSON.parse(localStorage.getItem('bco-cust-alias') || '{}') || {}; } catch(e){}
  BC.setCustAliases = clients => { const m = {}; (clients || []).forEach(c => (c.aka || []).forEach(k => { if (k && k !== c.key) m[k] = c.key; })); (clients || []).forEach(c => { delete m[c.key]; }); custAlias = m; try { localStorage.setItem('bco-cust-alias', JSON.stringify(m)); } catch(e){} };
  BC.custKey = s => { const k = custKey0(s); return Object.prototype.hasOwnProperty.call(custAlias, k) ? custAlias[k] : k; };
  const custKey0 = BC.custKeyPlain = s => rUp(s).replace(/[.,'’]/g, '').replace(/\s*\((PTY|EDMS)\)\s*/g, ' ').replace(/\b(PTY|LTD|EDMS|BPK|CC)\b/g, '').replace(/\s+/g, ' ').trim();
  BC.regItemKey = r => { const s = rUp(r.serial); return s ? 'S:' + s : 'D:' + [rUp(r.desc), rUp(r.loc), rUp(r.make), rUp(r.swl)].join('|'); };
  // same rule as the certificates: unsafe lifting tackle and fall protection can't be repaired → condemned
  BC.isCondemnedRow = r => !!r && r.status === 'UNSAFE' && (RFP.some(x => x.test(String(r.desc || ''))) || RNOREPAIR.test(String(r.desc || '')));
  // items under the condemned rule can't be repaired: after an unsafe result they are REPLACED, so the office's words say replace, not repair (rule: README "Client inventories – after repairs")
  // which boxes an item has (rule: README "Item boxes") – one rule for the job and for Admin's edit box: Length for slings, Height of lift for fall arrestors, Size (thread) for eye bolts / eye nuts
  BC.SLING_GROUPS = ['Endless round slings', 'Web slings', 'Chain slings', 'Wire rope slings'];
  BC.FALL_RX = /fall\s*arrest|inertia|retract|\bsrl\b|lifeline|rescue\s*(device|winch)/i;
  BC.EYE_RX = /eye\s*-?\s*(bolt|nut)/i;
  BC.isFPDesc = d => RFP.some(x => x.test(String(d || '')));
  BC.itemKind = (desc, group) => { const d = String(desc || ''), fp = BC.isFPDesc(d), sling = !fp && (/sling/i.test(d) || BC.SLING_GROUPS.includes(group));
    return { fp, sling, fall:!sling && BC.FALL_RX.test(d), eye:!fp && BC.EYE_RX.test(d) }; };
  // eye bolt / eye nut thread sizes
  BC.EB_SIZES = ['M6', 'M8', 'M10', 'M12', 'M14', 'M16', 'M18', 'M20', 'M22', 'M24', 'M27', 'M30', 'M33', 'M36', 'M42', 'M48', 'M56', 'M64'];
  // one job card number for matching (rule: README "Job card numbers"): "C 125110N", "c125110n" and "125110N" are the same job
  BC.cardCore = c => String(c || '').trim().toUpperCase().replace(/\s+/g, '').replace(/^C(?=\d)/, '');
  // the bottom section of every inspection report (rule: README "Report layout"): SANS line at REP_BOTTOM mm, then the dates, the remarks box of REP_REM mm, the technician and the key
  BC.REP_BOTTOM = 219; BC.REP_REM = 24;
  // the checklist's rows are made smaller or bigger until it ends just above that section
  BC.repFit = draw => { const a = draw(4), b = draw(5), per = b.chk - a.chk; const ih = per > 0 ? Math.max(3.6, Math.min(7, 4 + (BC.REP_BOTTOM - a.chk) / per)) : 5; return draw(ih); };
  // a job made by the office (rule: README "Job details from the office"): its details are changed in Admin only
  BC.officeJob = card => { try { const c = BC.cardCore(card), ts = JSON.parse(localStorage.getItem('dts-v1') || 'null'); if (!c || !ts) return null; return Object.values(ts.schedule || {}).filter(x => x && x.assigned && BC.cardCore(x.card) === c).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null; } catch(e){ return null; } };
  // on a report opened from such a job: customer, job no and site can not be changed
  BC.lockReport = () => { const g = id => document.getElementById(id), jn = g('jobno'); if (!jn || !g('docno') || /[?&]embed=1/.test(location.search)) return; const go = () => { const x = BC.officeJob(jn.value); [['customer', 'customer'], ['jobno', 'card'], ['site', 'site']].forEach(([id, k]) => { const e = g(id); if (!e) return; const on = !!(x && String(x[k] || '').trim() && e.value.trim()); if (e.readOnly !== on){ e.readOnly = on; e.classList.toggle('auto', on); e.title = on ? 'Set by the office' : ''; } }); };
    document.addEventListener('focusin', go, true); [600, 1500, 3000, 6000].forEach(t => setTimeout(go, t)); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => BC.lockReport()); else BC.lockReport();
  // look at a PDF inside the app, page by page – nothing is downloaded (rule: README "Look at a report")
  let pdfJsP = null; const appRoot = (() => { const c = document.currentScript && document.currentScript.src; return c ? new URL('../', c).href : new URL('../', location.href).href; })();
  BC.pdfJs = () => pdfJsP || (pdfJsP = import(appRoot + 'vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = appRoot + 'vendor/pdfjs/pdf.worker.min.mjs'; return m; }).catch(e => { pdfJsP = null; throw e; }));
  BC.viewPdf = async (blob, name, opts) => { const o = document.createElement('div'); o.id = 'bcPdf'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', name || 'Report'); o.style.cssText = 'position:fixed;inset:0;z-index:400;background:#525A6B;display:flex;flex-direction:column';
    o.innerHTML = '<div style="background:#0B3575;color:#fff;display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px"><b style="flex:1;min-width:0;font:700 14px/1.3 BcoIcons,system-ui,sans-serif;overflow-wrap:anywhere" id="bcPdfN"></b>' + (opts && opts.save ? '<button type="button" id="bcPdfS" style="height:44px;padding:0 14px;border:1.5px solid rgba(255,255,255,.7);border-radius:10px;background:transparent;color:#fff;font:700 15px BcoIcons,system-ui,sans-serif">⬇ Save</button>' : '') + '<button type="button" id="bcPdfX" style="height:44px;padding:0 16px;border:0;border-radius:10px;background:#FBD220;color:#0B3575;font:800 15px BcoIcons,system-ui,sans-serif">✕ Close</button></div><div id="bcPdfP" style="flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:10px;text-align:center;touch-action:pan-x pan-y pinch-zoom"><div style="color:#fff;font:600 15px BcoIcons,system-ui,sans-serif;padding:30px" id="bcPdfW">Opening the pages…</div></div>';
    document.body.appendChild(o); o.querySelector('#bcPdfN').textContent = name || ''; let shut = false, doc = null, cw = null; const close = () => { if (shut) return; shut = true; window.removeEventListener('keydown', key); o.remove(); try { if (cw) cw.destroy(); } catch(e){} try { if (doc) doc.destroy(); } catch(e){} }; const key = e => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', key); o.querySelector('#bcPdfX').onclick = close; { const sv = o.querySelector('#bcPdfS'); if (sv) sv.onclick = opts.save === true ? () => BC.saveFile(blob, name, 'application/pdf', name) : opts.save; } try { if (window.CloseWatcher){ cw = new window.CloseWatcher(); cw.onclose = close; } } catch(e){}   // the phone's back button closes the pages, not the screen underneath
    const box = o.querySelector('#bcPdfP');
    try { const lib = await BC.pdfJs(); doc = await lib.getDocument({ data:new Uint8Array(await blob.arrayBuffer()) }).promise; const w = Math.min(box.clientWidth - 20, 900), dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
      for (let n = 1; n <= doc.numPages && !shut; n++){ const pg = await doc.getPage(n), v0 = pg.getViewport({ scale:1 }), vp = pg.getViewport({ scale:w / v0.width * dpr }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.cssText = 'display:block;margin:0 auto 12px;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.4);width:' + Math.round(w) + 'px'; c.setAttribute('aria-label', 'Page ' + n + ' of ' + doc.numPages);
        await pg.render({ canvasContext:c.getContext('2d'), viewport:vp }).promise; if (n === 1) o.querySelector('#bcPdfW').remove(); box.appendChild(c); pg.cleanup(); } }
    catch(e){ console.error(e); if (!shut){ close(); BC.saveFile(blob, name, 'application/pdf', name); } } };   // the viewer can't open: the old way
  BC.isNoRepair = d => RFP.some(x => x.test(String(d || ''))) || RNOREPAIR.test(String(d || ''));
  BC.rpWords = d => BC.isNoRepair(d)
    ? { title:'🔁 After replacement', did:'Replaced', on:'Replaced on', job:'Replacement job no', by:'Replaced by', cert:'Replacement cert', date:'the date it was replaced', file:'replaced', after:'after replacement',
        hint:"This item falls under the condemned rule: it can't be repaired, it is replaced. Set Safe for the new one with the date it was replaced, the job no and who replaced it. The inventory shows it from that date, and 📄 Replacement cert makes its certificate." }
    : { title:'🔧 After repairs', did:'Repaired', on:'Repaired on', job:'Repair job no', by:'Repaired by', cert:'Repair cert', date:'the date of the repair', file:'repaired', after:'after repairs',
        hint:'Set the condition after the item was repaired. The inventory shows it from the repair date, and 📄 Repair cert makes its certificate.' };
  BC.regDocId = key => { let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'c-' + (key.replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x') + '-' + (h >>> 0).toString(36); };
  // sources: [{ list, tech, src:'tech'|'paper'|'office' }] – list = { customer, location, date, savedAt, job, rows }
  // Supply equipment: the next free item number for a client: the most used pattern (e.g. BC-041 → BC-042, 57 → 58)
  BC.supNext = function(nos){ const by = {}; (nos || []).forEach(x => { const m = String(x || '').trim().toUpperCase().match(/^(.*?)(\d+)$/); if (!m) return;
      const b = by[m[1]] || (by[m[1]] = { n:0, max:0, w:0 }); b.n++; const v = Number(m[2]); if (v >= b.max){ b.max = v; b.w = Math.max(b.w, m[2].length); } });
    const best = Object.entries(by).sort((a, b) => b[1].n - a[1].n || b[1].max - a[1].max)[0]; if (!best) return '';
    return best[0] + String(best[1].max + 1).padStart(best[1].w, '0'); };
  BC.buildRegister = sources => {
    const by = new Map(); const FIELDS = ['serial', 'desc', 'make', 'swl', 'loc', 'len', 'hol', 'size'];
    const order = s => (s.src === 'office' ? '0' : '1') + String(s.list.date || '') + String(s.list.savedAt || 0).padStart(15, '0');
    const srcs = sources.filter(s => s && s.list && (s.list.rows || []).length).sort((a, b) => order(a).localeCompare(order(b)));
    // one item number on different items (rule: README "Client inventories register"): when one job lists the same number on items of different kinds
    // (001 a bow shackle and 001 an A-frame), they stay separate items. In that job the kinds are ranked from the last one up: the last keeps the plain key
    // (so earlier corrections stay on it), the one before S:<no>~2, then ~3 … – the jobs of a client list them in the same order, so each keeps its place.
    // The same number on the same kind of item is one item, as before. Kind = the standard group, else the first word of the description.
    const famCfg = BC.descCached ? BC.descCached() : {}; let famL = null; const fam = r => { const d = String(r.desc || '').trim(); if (!d) return ''; let g = ''; try { g = BC.stdGroupOf(d, famCfg) || BC.stdGroupOf(BC.tidyDesc(d, '', famL || (famL = BC.stdList(famCfg))).desc, famCfg); } catch(e){} return String(g || BC.descKey(d).split(' ')[0] || '').toUpperCase(); };
    const rowKey = new Map();   // row → key, for the numbers that are on different kinds of item in its own job
    srcs.forEach(s => { const by = new Map(); (s.list.rows || []).forEach(r => { const sn = rUp(r && r.serial), f = r && fam(r); if (!sn || !f) return; if (!by.has(sn)) by.set(sn, []); by.get(sn).push([r, f]); });
      by.forEach((rs, sn) => { const fams = []; rs.slice().reverse().forEach(([, f]) => { if (!fams.includes(f)) fams.push(f); }); if (fams.length < 2) return;
        rs.forEach(([r, f]) => { const n = fams.indexOf(f); rowKey.set(r, 'S:' + sn + (n ? '~' + (n + 1) : '')); }); }); });
    const keyOf = (ck, r) => rowKey.get(r) || BC.regItemKey(r);
    srcs.forEach(s => {
      const l = s.list, name = String(l.customer || '').trim(), ck = BC.custKey(name); if (!ck) return;
      const c = by.get(ck) || { key:ck, name, last:'', sites:new Set(), jobs:new Set(), items:new Map() }; by.set(ck, c);
      // the name as last written, but a properly written one ("Spier Wines") beats one typed in capitals ("SPIER WINES")
      const mixed = x => /[a-z]/.test(x) && /[A-Z]/.test(x);
      if (name && (!c.name || ((s.src !== 'office' || !c.name) && (mixed(name) || !mixed(c.name))))) c.name = name;
      const site = String(l.location || l.site || '').trim(); if (site) c.sites.add(site);
      if (s.src !== 'office'){ if (String(l.date || '') > c.last) c.last = String(l.date || ''); if (l.job) c.jobs.add(String(l.job)); }
      (l.rows || []).forEach(r => { if (!r || (!String(r.serial || '').trim() && !String(r.desc || '').trim())) return;
        let k = keyOf(ck, r);
        // a job with only one of them (e.g. one site): the number goes to the item of the same kind
        if (!rowKey.has(r) && /^S:/.test(k) && c.items.has(k + '~2')){ const f = fam(r); const same = [...c.items.keys()].filter(x => x === k || x.startsWith(k + '~')).find(x => fam(c.items.get(x)) === f); if (same) k = same; }
        const prev = c.items.get(k);
        if (prev && s.src === 'office') return;   // the office's imported lists only add items nobody has listed yet
        const it = Object.assign({ k }, prev || {});
        FIELDS.forEach(f => { const v = r[f] == null ? '' : String(r[f]).trim(); if (v) it[f] = v; else if (it[f] == null) it[f] = ''; });
        if (site) it.site = site; else if (it.site == null) it.site = '';
        if (s.src !== 'office'){ it.job = String(l.job || ''); it.date = String(l.date || ''); it.tech = String(s.tech || l.tech || ''); it.src = s.src; }
        else if (!prev){ it.job = ''; it.date = ''; it.tech = ''; it.src = 'office'; }
        // not found (rule: README "Not found"): a finished job (client signed, or a paper job) that lists the item without a result
        if (s.src !== 'office' && !r.status && (s.src === 'paper' || (l.signoff && l.signoff.at))) it.nf = String(l.date || '');
        // a not-found item on a finished sign-existing inspection used its certificate line too ("NOT FOUND AT TIME OF INSPECTION")
        if (s.src !== 'office' && !r.status && l.sign && r.sign && r.sign.at === 'NF' && l.signoff && l.signoff.at){
          it.insp = { date:String(l.date || ''), label:String(r.sign.label || ''), no:String(r.sign.no || ''), tech:String(s.tech || l.tech || ''), job:String(l.job || ''), nf:true };
          if (it.cert && it.cert.list === r.sign.list && it.cert.row === r.sign.row) it.signs = (it.signs || []).filter(x => x.from !== l.id).concat([{ list:r.sign.list, row:r.sign.row, line:r.sign.line, date:String(l.date || ''), from:l.id }]); }
        else if (s.src !== 'office' && r.status) it.nf = '';
        // the item's certificate and the lines signed on it since (rule: README "Inspection – sign existing certificates")
        if (s.src !== 'office' && r.status){
          if (s.certs && s.certs.get(r.id)){ it.cert = s.certs.get(r.id); it.signs = []; delete it.insp; }
          else if (l.sign && r.sign){ it.insp = { date:String(l.date || ''), label:String(r.sign.label || ''), no:String(r.sign.no || ''), tech:String(s.tech || l.tech || ''), job:String(l.job || '') };
            if (it.cert && it.cert.list === r.sign.list && it.cert.row === r.sign.row) it.signs = (it.signs || []).filter(x => x.from !== l.id).concat([{ list:r.sign.list, row:r.sign.row, line:r.sign.line, date:String(l.date || ''), from:l.id, status:r.status }]); }
          }
        if (s.src !== 'office' && r.status){ it.status = r.status; it.reason = r.status === 'UNSAFE' ? String(r.reason || '') : '';
          it.report = String((r.report && r.report.no) || ''); it.condemned = BC.isCondemnedRow(r); it.resDate = String(l.date || ''); }
        else if (it.status == null){ it.status = ''; it.reason = ''; it.report = ''; it.condemned = false; it.resDate = ''; }
        c.items.set(k, it); });
    });
    return [...by.values()].filter(c => c.items.size).map(c => ({ key:c.key, name:c.name, last:c.last, sites:[...c.sites].sort(), jobs:c.jobs.size, items:[...c.items.values()] }))
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  // ---------- admins' corrections to Client inventories (rule: README "Client inventories – admin corrections") ----------
  // One document per client (office/reg-edit-…): items = { <item key>: { set:{ serial, desc, make, swl, loc, len, hol, site },
  // del, add, why, at, by, name } }. They are put on top of the list built from the jobs every time, so a rebuild keeps them.
  // A technician's job on a later day than the correction wins for that item (newest wins, like the results).
  // Results (Safe / Unsafe / condemned / report) come from the jobs – except after repairs: the office can set Safe / Unsafe with the repair date
  // (e.repair = { status, reason, date, job, by, byName }; rule: README "Client inventories – after repairs"). Past jobs and their certificates never change.
  BC.regEditDocId = key => 'reg-edit-' + BC.regDocId(key);
  BC.dayOf = at => { const d = new Date(at || 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  BC.REG_EDIT_FIELDS = ['serial', 'desc', 'make', 'swl', 'loc', 'len', 'hol', 'site', 'size'];
  BC.applyRegEdits = (clients, docs) => {
    const by = new Map(clients.map(c => [c.key, c]));
    (docs || []).forEach(doc => { const ck = (doc && (doc.key || BC.custKey(doc.customer))) || ''; const ents = Object.entries((doc && doc.items) || {}), info = (doc && doc.client) || null; if (!ck || (!ents.length && !(info && by.get(ck)))) return;
      let c = by.get(ck); if (!c){ c = { key:ck, name:doc.customer || ck, last:'', sites:[], jobs:0, items:[] }; by.set(ck, c); clients.push(c); }
      c.removed = c.removed || [];
      if (info){ if (info.name) c.name = info.name; c.info = info; c.aka = info.aka || []; }
      ents.sort((a, b) => (a[1].at || 0) - (b[1].at || 0)).forEach(([k, e]) => {
        let i = c.items.findIndex(it => it.k === k), it = i >= 0 ? c.items[i] : null;
        if (it && String(it.date || '') > BC.dayOf(e.at)) return;   // a technician's job on a later day wins
        if (!it){ if (!e.add || e.del) return;
          it = { k, serial:'', desc:'', make:'', swl:'', loc:'', len:'', hol:'', size:'', site:'', status:'', reason:'', report:'', condemned:false, resDate:'', job:'', date:'', tech:'', src:'admin', nf:'' };
          c.items.push(it); i = c.items.length - 1; }
        BC.REG_EDIT_FIELDS.forEach(f => { if (e.set && e.set[f] != null) it[f] = String(e.set[f]).trim(); });
        if (e.repair && e.repair.status){ const rp = e.repair; it.status = rp.status === 'UNSAFE' ? 'UNSAFE' : 'SAFE'; it.reason = it.status === 'UNSAFE' ? String(rp.reason || it.reason || '') : '';
          if (it.status === 'SAFE'){ it.condemned = false; if (it.cert && it.cert.kind === 'insp' && !(it.cert.lines || []).length) it.cert = Object.assign({}, it.cert, { lines:['1ST INSPECTION', '2ND INSPECTION', '3RD INSPECTION'] }); }   // replaced: its certificate can be signed again
          it.repair = Object.assign({}, rp); if (rp.date) it.resDate = rp.date; }
        it.edit = { at:e.at || 0, name:e.name || e.by || '', add:!!e.add && it.src === 'admin' };
        if (e.del){ c.items.splice(i, 1); c.removed.push(Object.assign({}, it, { removedAt:e.at || 0, removedBy:e.name || e.by || '', why:e.why || '' })); } });
      // an item number the office changed and a technician has since used: one item – the newest
      const best = new Map(), sk = it => String(it.serial || '').trim() ? 'S:' + rUp(it.serial) : '';
      c.items.forEach(it => { const s = sk(it); if (!s) return; const o = best.get(s);
        if (!o || String(it.date || '') > String(o.date || '') || (String(it.date || '') === String(o.date || '') && ((it.edit && it.edit.at) || 0) > ((o.edit && o.edit.at) || 0))) best.set(s, it); });
      c.items = c.items.filter(it => !sk(it) || best.get(sk(it)) === it);
      if (c.info && c.info.sites){ const now = s => c.info.sites[s] || s; c.items.concat(c.removed || []).forEach(it => { if (it.site) it.site = now(it.site); }); c.rawSites = c.sites || []; c.sites = c.rawSites.map(now); }   // renamed / joined sites
      c.sites = [...new Set([...(c.sites || []), ...c.items.map(it => it.site).filter(Boolean)])].sort(); });
    return clients.filter(c => c.items.length || (c.removed || []).length).sort((a, b) => a.name.localeCompare(b.name));
  };

  // ---------- time sheet days: two devices can't undo each other ----------
  // A day keeps when each of its fields last changed (ft) and each job carries t; jobs are matched by jid.
  // Combining two copies of the same day takes the newest value per field and per job; deleted jobs (del) stay deleted.
  BC.jobKey = (j, i) => j.jid || ('j_' + (j.startedAt || j.sched || ((j.card || '') + '_' + i)));
  BC.mergeSheet = (a, b) => {
    if (!a || typeof a !== 'object') return b; if (!b || typeof b !== 'object') return a;
    const [nw, od] = (b.savedAt || 0) >= (a.savedAt || 0) ? [b, a] : [a, b];
    const out = {}, fa = nw.ft || {}, fb = od.ft || {};
    new Set([...Object.keys(od), ...Object.keys(nw)]).forEach(k => { if (k === 'jobs' || k === 'del' || k === 'ft') return;
      out[k] = !(k in nw) ? od[k] : !(k in od) ? nw[k] : ((fb[k] || 0) > (fa[k] || 0) ? od[k] : nw[k]); });
    const ft = {}; new Set([...Object.keys(fa), ...Object.keys(fb)]).forEach(k => { ft[k] = Math.max(fa[k] || 0, fb[k] || 0); }); if (Object.keys(ft).length) out.ft = ft;
    const del = Object.assign({}, od.del || {}); Object.entries(nw.del || {}).forEach(([k, v]) => { if (!del[k] || v > del[k]) del[k] = v; });
    const jn = (nw.jobs || []).map((j, i) => [BC.jobKey(j, i), j]), jo = (od.jobs || []).map((j, i) => [BC.jobKey(j, i), j]);
    const mo = new Map(jo), seen = new Set(), jobs = [];
    jn.forEach(([k, j]) => { seen.add(k); const o = mo.get(k); jobs.push(Object.assign({}, o && (o.t || 0) > (j.t || 0) ? o : j, { jid:k })); });
    jo.forEach(([k, j]) => { if (!seen.has(k)) jobs.push(Object.assign({}, j, { jid:k })); });
    const live = jobs.filter(j => !(del[j.jid] && del[j.jid] >= (j.t || 0)));
    // one job, two copies: finishing a job used to give it a new key (the arrival time lost its seconds), so the other copy came back
    // as a second, still busy job. Same scheduled job (or same card + customer + arrival minute) on one day = one job: keep the finished / newest.
    { const dk = j => j.sched ? 's_' + j.sched : (j.card || j.customer) && j.startedAt ? 'c_' + (j.card || '') + '|' + (j.customer || '') + '|' + String(j.startedAt).slice(0, 16) : null;
      const best = new Map(); live.forEach(j => { const k = dk(j); if (!k) return; const b = best.get(k);
        if (!b || (!!j.done !== !!b.done ? j.done : (j.t || 0) > (b.t || 0))) best.set(k, j); });
      for (let i = live.length - 1; i >= 0; i--){ const j = live[i], k = dk(j); if (k && best.get(k) !== j){ del[j.jid] = Math.max(del[j.jid] || 0, j.t || 0, 1); live.splice(i, 1); } } }
    // keep the day in the order the jobs were started
    live.forEach((j, i) => j._o = i); live.sort((x, y) => (x.startedAt && y.startedAt ? String(x.startedAt).localeCompare(String(y.startedAt)) : 0) || x._o - y._o); live.forEach(j => delete j._o);
    out.jobs = live; if (Object.keys(del).length) out.del = del;
    out.savedAt = Math.max(a.savedAt || 0, b.savedAt || 0);
    return out;
  };
  // "Sync now" (tap the ☁ icon) and coming back to the app: pages listen for 'bc-sync' and fetch the latest from the server
  BC.lastSync = 0;
  BC.syncDone = () => { BC.lastSync = Date.now(); window.dispatchEvent(new Event('bc-synced')); };
  // just after a download or share (PDF viewer, share sheet, Downloads): coming back must not redraw the page – it stays exactly as it was
  BC._dlAt = 0; document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[download]'); if (a) BC._dlAt = Date.now(); }, true);
  BC.justDownloaded = () => Date.now() - (BC._dlAt || 0) < 120000;
  { let last = 0; const fire = force => { if (/[?&]embed=1/.test(location.search)) return; if (!force && BC.justDownloaded()) return; if (!force && Date.now() - last < 15000) return; last = Date.now(); window.dispatchEvent(new Event('bc-sync')); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') fire(false); });
    window.addEventListener('pageshow', e => { if (e.persisted) fire(false); });
    BC.syncNow = () => fire(true); }
  // pages that fetch something set BC._syncHandled; on other pages "Sync now" is done straight away
  window.addEventListener('bc-sync', () => { if (!BC._syncHandled) setTimeout(BC.syncDone, 300); });
  // a page is busy when the person is typing or a box is open: then new data waits instead of redrawing under their fingers
  BC.busyTyping = () => { const a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) || !!document.querySelector('.modal-bg, #modal.show, .mbg'); };
  BC.toastSync = () => { const t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = '✓ Up to date with the server';
    t.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9002;background:#15703D;color:#fff;border-radius:999px;padding:9px 16px;font:700 14px BcoIcons,Inter,Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2)';
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200); };

  // ---------- typing on a phone keyboard ----------
  // (rule: README "Typing – never rebuild the box") a phone keyboard holds the word that is being typed; a box that is rebuilt in the middle of a word
  // gets the whole word again on every letter (Waterkloof → Waterrkrklrkl…). BC.setHtml redraws everything around that box and leaves the box itself alone.
  let compEl = null; document.addEventListener('compositionstart', e => { compEl = e.target; }, true); document.addEventListener('compositionend', () => { compEl = null; }, true); document.addEventListener('focusout', () => { compEl = null; }, true);
  BC.composing = el => !!compEl && compEl.isConnected && (!el || el === compEl);
  BC.setHtml = (root, html) => { const n = compEl; if (!n || !n.id || !/^(INPUT|TEXTAREA)$/.test(n.tagName) || n !== document.activeElement || !root.contains(n)){ root.innerHTML = html; return; }
    const t = document.createElement('div'); t.innerHTML = html; const m = t.querySelector('#' + CSS.escape(n.id)), up = (x, top) => { const l = []; for (; x && x !== top; x = x.parentNode) l.unshift(x); return l; }, A = up(n, root), Z = m ? up(m, t) : [];
    if (!m || A.length !== Z.length || A.some((x, i) => x.tagName !== Z[i].tagName) || n.type !== m.type || (n.value && !m.value)){ root.innerHTML = html; return; }
    A.forEach((a, i) => { const p = a.parentNode, z = Z[i], q = z.parentNode; [...p.childNodes].forEach(c => { if (c !== a) c.remove(); }); while (q.firstChild !== z) p.insertBefore(q.firstChild, a); while (z.nextSibling) p.appendChild(z.nextSibling); });
    A.forEach((a, i) => { const z = Z[i]; [...a.attributes].forEach(x => { if (!z.hasAttribute(x.name)) a.removeAttribute(x.name); }); [...z.attributes].forEach(x => { if (a !== n || x.name !== 'value'){ if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); } }); }); };

  // ---------- the phone's own storage: never fail without saying so ----------
  // Photos live in the large photo store (IndexedDB), not in the small 5 MB storage the inventories and time sheets use.
  const PDB = () => BC._pdb || (BC._pdb = new Promise((res, rej) => { const q = indexedDB.open('bc-photos', 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
  BC.photoStore = {
    get: async k => { try { const db = await PDB(); return await new Promise(r => { const g = db.transaction('p').objectStore('p').get(k); g.onsuccess = () => r(g.result || null); g.onerror = () => r(null); }); } catch(e){ return null; } },
    put: async (k, v) => { try { const db = await PDB(); await new Promise(r => { const t = db.transaction('p', 'readwrite'); t.objectStore('p').put(v, k); t.oncomplete = t.onerror = t.onabort = () => r(); }); return true; } catch(e){ return false; } },
    del: async k => { try { const db = await PDB(); await new Promise(r => { const t = db.transaction('p', 'readwrite'); t.objectStore('p').delete(k); t.oncomplete = t.onerror = t.onabort = () => r(); }); } catch(e){} }
  };
  // move photos an older version kept in the small storage over to the photo store (frees the space)
  BC.freeSpace = async () => {
    let keys = []; try { keys = Object.keys(localStorage).filter(k => /^bco-eqp-/.test(k)); } catch(e){ return 0; }
    let n = 0; for (const k of keys){ const v = localStorage.getItem(k); if (v != null && await BC.photoStore.put(k.slice(8), v)){ try { localStorage.removeItem(k); n++; } catch(e){} } }
    return n;
  };
  // save to the phone's storage; if it is full: free space and try again, and if that still fails say so loudly
  const failed = {};
  BC.lsSet = (k, v) => {
    try { localStorage.setItem(k, v); delete failed[k]; if (!Object.keys(failed).length && document.getElementById('bcStoreWarn')) BC.storageWarn(false); return true; } catch(e){
      failed[k] = v; BC.freeSpace().then(() => { Object.keys(failed).forEach(x => { try { localStorage.setItem(x, failed[x]); delete failed[x]; } catch(_){} }); if (Object.keys(failed).length) BC.storageWarn(); else BC.storageWarn(false); });
      return false; }
  };
  BC.storageWarn = (on = true) => {
    let b = document.getElementById('bcStoreWarn');
    if (!on){ if (b) b.remove(); return; }
    if (!document.body) return; if (!b){ b = document.createElement('div'); b.id = 'bcStoreWarn'; b.setAttribute('role', 'alert');
      b.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99999;background:#A12A1F;color:#fff;border-radius:12px;padding:12px 14px;font:600 14px/1.4 BcoIcons,Inter,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)';
      document.body.appendChild(b); }
    b.innerHTML = '⚠ <b>This phone\'s storage is full.</b> Your latest changes are being saved to the server only – keep the app open with signal until the ☁ icon shows <b>Saved</b>. Then free space on the phone (old photos, apps) or ask the office for help. <button type="button" style="margin-left:6px;border:0;background:#fff;color:#A12A1F;border-radius:8px;padding:4px 10px;font-weight:800">OK</button>';
    b.querySelector('button').onclick = () => b.remove();
  };
  // start: move old photos out of the small storage (in the background)
  setTimeout(() => { BC.freeSpace().catch(() => {}); }, 1500);

  // ---------- save icon: is everything on the server? ----------
  // Cloud reports { pending, error, online }: ☁✓ Saved · ☁… Saving · ☁ Waiting for signal (kept on this phone) · ⚠ Not saved
  BC.saveIcon = () => {
    if (/[?&]embed=1/.test(location.search) || document.getElementById('bcSave')) return;
    const el = document.createElement('button'); el.type = 'button'; el.id = 'bcSave';
    el.style.cssText = 'position:fixed;right:8px;z-index:40;display:none;align-items:center;gap:5px;border:1px solid #D9E0EA;border-radius:999px;padding:4px 9px 4px 7px;font:700 11.5px BcoIcons,Inter,Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer;background:#fff';
    document.body.appendChild(el);
    let st = { pending:0, error:null, online:navigator.onLine, last:0 }, shown = '';
    const cloud = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const view = () => {
      // weak signal (rule: README "Save badge on weak signal"): the phone says it is online, but the changes have been on their way for over 20 s
      const slow = st.pending && st.since && Date.now() - st.since > 20000;
      const s = st.error ? 'err' : st.pending && (!st.online || slow) ? 'wait' : st.pending ? 'busy' : 'ok';
      const t = { ok:['#15703D', cloud('<path d="M6.5 18H6a4 4 0 0 1-.4-8A6.5 6.5 0 0 1 18 8.5a4.8 4.8 0 0 1 1 9.5h-.5"/><path d="M9 16l2.5 2.5L16 14"/>'), 'Saved'], busy:['#7a5600', cloud('<path d="M6.5 18H6a4 4 0 0 1-.4-8A6.5 6.5 0 0 1 18 8.5a4.8 4.8 0 0 1 1 9.5h-.5"/><circle cx="9" cy="16.5" r=".85" fill="currentColor" stroke="none"/><circle cx="12" cy="16.5" r=".85" fill="currentColor" stroke="none"/><circle cx="15" cy="16.5" r=".85" fill="currentColor" stroke="none"/>'), 'Saving…'],
        wait:['#7a5600', cloud('<path d="M6.5 18H6a4 4 0 0 1-.4-8A6.5 6.5 0 0 1 18 8.5a4.8 4.8 0 0 1 1 9.5h-.5"/><path d="M10 14l5 5 M15 14l-5 5"/>'), (st.online ? 'Weak signal' : 'No signal') + ' · ' + st.pending + ' waiting'], err:['#A12A1F', cloud('<path d="M6.5 18H6a4 4 0 0 1-.4-8A6.5 6.5 0 0 1 18 8.5a4.8 4.8 0 0 1 1 9.5h-.5"/><path d="M12 13v4"/><circle cx="12" cy="19.5" r=".85" fill="currentColor" stroke="none"/>'), 'Not saved'] }[s];
      el.style.color = t[0]; el.style.borderColor = s === 'ok' ? '#b9dcc5' : s === 'err' ? '#e3a59f' : '#f0dc8a'; el.style.background = s === 'ok' ? '#F2FAF4' : s === 'err' ? '#FDEDEC' : '#FFF8E1';
      // saved: a small round cloud ✓ only; words when something needs attention
      el.innerHTML = t[1] + (s === 'ok' ? '' : '<span>' + t[2] + '</span>'); el.style.padding = s === 'ok' ? '5px' : '4px 9px 4px 7px'; el.title = t[2]; el.setAttribute('aria-label', t[2]); shown = s; el.style.display = 'inline-flex'; place(); };
    // sit just above the bottom bar of the page (tabs, Submit report…)
    const place = () => { let h = 0; document.querySelectorAll('body *').forEach(n => { if (n === el || n.id === 'bcSaveTip') return; const cs = getComputedStyle(n); if (cs.position !== 'fixed' && cs.position !== 'sticky') return; const r = n.getBoundingClientRect(); if (r.height > 0 && r.height < 220 && r.bottom >= innerHeight - 2 && r.top > innerHeight / 2) h = Math.max(h, innerHeight - r.top); });
      el.style.bottom = 'calc(' + (h + 8) + 'px + env(safe-area-inset-bottom, 0px))'; };
    el.onclick = () => { const m = { ok:'Everything is saved on the server' + (st.last ? ' (last save ' + new Date(st.last).toLocaleTimeString('en-ZA', { hour:'2-digit', minute:'2-digit' }) + ')' : '') + '.',
        busy:'Saving to the server…', wait:(st.online ? 'Weak signal: ' : 'No signal: ') + st.pending + (st.pending === 1 ? ' change is' : ' changes are') + ' kept on this phone' + (st.since ? ' (since ' + new Date(st.since).toLocaleTimeString('en-ZA', { hour:'2-digit', minute:'2-digit' }) + ')' : '') + ' and ' + (st.pending === 1 ? 'goes' : 'go') + ' to the office by itself as soon as the signal is better. Keep the app open, and don\'t sign out until it shows Saved.',
        err:'The last change could not be saved to the server' + (st.error ? ' (' + st.error + ')' : '') + '. It is kept on this phone – keep the app open with signal, or tell the office.' }[shown];
      let tip = document.getElementById('bcSaveTip'); if (!tip){ tip = document.createElement('div'); tip.id = 'bcSaveTip'; tip.setAttribute('role', 'status');
        tip.style.cssText = 'position:fixed;left:8px;right:8px;max-width:420px;margin-left:auto;z-index:9001;background:#0B3575;color:#fff;border-radius:12px;padding:11px 14px;font:500 13.5px/1.45 BcoIcons,Inter,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)'; document.body.appendChild(tip); }
      const ls = BC.lastSync ? ' Last checked with the server at ' + new Date(BC.lastSync).toLocaleTimeString('en-ZA', { hour:'2-digit', minute:'2-digit' }) + '.' : '';
      tip.innerHTML = ''; const tx = document.createElement('div'); tx.textContent = m + ls; tip.appendChild(tx);
      const sb = document.createElement('button'); sb.type = 'button'; sb.textContent = '↻ Sync now – get the latest from the server';
      sb.style.cssText = 'margin-top:8px;width:100%;border:0;border-radius:10px;padding:10px;background:#FBD220;color:#0B3575;font:800 14px BcoIcons,Inter,Arial,sans-serif;cursor:pointer';
      sb.onclick = () => { sb.textContent = 'Syncing…'; sb.disabled = true; const done = () => { window.removeEventListener('bc-synced', done); tip.remove(); if (BC.toastSync) BC.toastSync(); }; window.addEventListener('bc-synced', done); BC.syncNow(); setTimeout(done, 12000); };
      tip.appendChild(sb);
      tip.style.bottom = 'calc(' + (parseFloat(el.style.bottom) || 8) + 'px + 40px)'; clearTimeout(BC._tipT); BC._tipT = setTimeout(() => tip.remove(), 8000); };
    window.addEventListener('resize', place); window.addEventListener('online', () => { st.online = true; view(); }); window.addEventListener('offline', () => { st.online = false; view(); });
    const hook = () => { if (window.Cloud && window.Cloud.onSync){ window.Cloud.onSync(s => { st = Object.assign(st, s, { online:navigator.onLine }); st.since = st.pending ? (st.since || Date.now()) : 0; view(); }); return true; } return false; };
    setInterval(() => { if (st.pending) view(); }, 5000);   // turns "Saving…" into "Weak signal" when it takes long
    if (!hook()){ const iv = setInterval(() => { if (hook()) clearInterval(iv); }, 300); setTimeout(() => clearInterval(iv), 15000); }
    setInterval(place, 3000);
  };
  { const go = () => { if (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey) BC.saveIcon(); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once:true }); else go(); }

  // Offline support for the whole app
  if ('serviceWorker' in navigator && location.protocol !== 'file:'){ const had = !!navigator.serviceWorker.controller, embed = /[?&](embed=1|printrun=|backup=auto)/.test(location.search) || window.top !== window;
    navigator.serviceWorker.register(BC.home + 'sw.js', { scope: BC.home }).then(r => { if (r) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }); }).catch(() => {});
    // a new version came in while this page was open: never reload by itself – a small bar, tapped when it suits
    if (had && !embed) navigator.serviceWorker.addEventListener('controllerchange', () => BC.newVersionBar()); }
  BC.newVersionBar = () => { if (document.getElementById('bcNewVer') || !document.body) return; const b = document.createElement('button'); b.id = 'bcNewVer'; b.type = 'button'; b.textContent = '✨ New version ready – tap to load it';
    b.style.cssText = 'position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top));transform:translateX(-50%);z-index:9001;background:#F5D547;color:#0B3575;border:0;border-radius:999px;padding:11px 18px;font:800 14px BcoIcons,Inter,Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.28);cursor:pointer;white-space:nowrap';
    b.onclick = () => { b.textContent = 'Loading…'; location.reload(); }; document.body.appendChild(b); };
})();

// ---------- standard item descriptions (rule: README "Standard descriptions") ----------
// "crawl beam", "load beam complete with crawl", "CRAWL BEAM - KITO - LOAD TEST DEFLECTION" → CRAWL BEAM; a known make goes to Manufacturer.
// Checked in this order (the first that fits wins); the office's own names and "also called" words (Admin → Settings → Descriptions) come first.
BC.STD_NAMES = [
  ['MOBILE A-FRAME, CRAWL, CHAIN HOIST', 'mobile\\s*a\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*chain\\s*hoist|mobile\\s*a\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*c\\s*\\/\\s*hoist'], ['MOBILE A-FRAME, CRAWL, CHAIN BLOCK', 'mobile\\s*a\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*chain\\s*block'],
  ['MOBILE A-FRAME, CRAWL', 'mobile\\s*a\\s*-?\\s*frame[\\s\\S]*crawl|\\ba\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*mobile'],
  ['A-FRAME, CRAWL, CHAIN HOIST', '\\ba\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*chain\\s*hoist|\\ba\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*c\\s*\\/\\s*hoist'], ['A-FRAME, CRAWL, CHAIN BLOCK', '\\ba\\s*-?\\s*frame[\\s\\S]*crawl[\\s\\S]*chain\\s*block'], ['A-FRAME, CRAWL', '\\ba\\s*-?\\s*frame[\\s\\S]*crawl'],
  ['LOAD BEAM, CRAWL, CHAIN HOIST', '^\\s*(load\\s*)?beam[\\s\\S]*crawl[\\s\\S]*chain\\s*hoist|^\\s*(load\\s*)?beam[\\s\\S]*crawl[\\s\\S]*c\\s*\\/\\s*hoist|^\\s*crawl[\\s\\S]*chain\\s*hoist'], ['LOAD BEAM, CRAWL, CHAIN BLOCK', '^\\s*(load\\s*)?beam[\\s\\S]*crawl[\\s\\S]*chain\\s*block|^\\s*crawl[\\s\\S]*chain\\s*block'],
  ['LOAD BEAM, CRAWL', 'crawl|craw\\s*beam'], ['SPREADER BEAM', 'spreader|spearder'], ['LIFTING FRAME', 'lifting\\s*frame'], ['LOAD BEAM', 'load\\s*beam|lifting\\s*beam|lift\\s*beam'],
  ['MAN CAGE', 'man\\s*-?\\s*cage|man\\s*lift\\s*(cage|frame|mobile)|personnel\\s*(cage|basket)|man\\s*basket|work\\s*cage'], ['SCISSOR LIFT', 'scissor'], ['CHERRY PICKER', 'cherry\\s*picker'],
  ['GANTRY CRANE', 'gantry'], ['OVERHEAD CRANE', 'overhead|o\\s*\\/\\s*h\\s*crane|\\beot\\b|bridge\\s*crane|underslung|single\\s*girder|double\\s*girder|o\\s*\\/\\s*head|portal\\s*crane|grab\\s*crane'], ['JIB CRANE', '\\bjib\\b'], ['ENGINE CRANE', 'engine\\s*(crane|hoist|lift)'],
  ['MOBILE A-FRAME', 'mobile\\s*a\\s*-?\\s*frame'], ['A-FRAME', '\\ba\\s*-?\\s*frame'], ['DAVIT', 'davit'], ['MONORAIL', 'monorail|runway'],
  ['ELECTRIC CHAIN HOIST', 'electric[\\s\\S]*hoist|hoist[\\s\\S]*electric|\\belec\\b[\\s\\S]*hoist'], ['CHAIN BLOCK', 'chain\\s*block|\\bc\\s*\\/\\s*b\\b|block\\s*(and|&)\\s*tackle|hand\\s*chain\\s*hoist'], ['CHAIN HOIST', 'chain\\s*hoist|c\\s*\\/\\s*hoist'],
  ['LEVER HOIST', 'lever|leaver|ratchet\\s*hoist|come\\s*-?\\s*along|pull\\s*-?\\s*lift'], ['TIRFOR', 'tirfor|tifor'], ['WINCH', 'winch'],
  ['BEAM TROLLEY', 'trolley'], ['BEAM CLAMP', '(beam|girder)\\s*clamp'], ['PLATE CLAMP', 'plate\\s*(clamp|lifter|grab)'], ['DRUM CLAMP', 'drum\\s*(clamp|lifter)'], ['DRUM HANDLER', 'drum\\s*handler'],
  ['SHACKLE BOW', 'bow\\s*shackle|shackle[\\s\\S]*\\bbow\\b|^\\s*bow\\b'], ['SHACKLE DEE', 'dee\\s*shackle|shackle[\\s\\S]*\\bdee\\b|\\bd\\s*-?\\s*shackle|"d"\\s*shackle|^\\s*dee\\b'], ['SHACKLE', 'shackle'],
  ['EYE BOLT', 'eye\\s*-?\\s*bolt'], ['EYE NUT', 'eye\\s*-?\\s*nut'],
  ['ROUND SLING', 'round\\s*sling|endless'], ['WEB SLING', '\\bweb|flat\\s*sling|webbing'], ['CHAIN SLING', 'chain\\s*sling|chain[\\s\\S]*\\bleg|leg\\s*chain|choke\\s*chain'], ['WIRE ROPE SLING', 'wire|\\bswr\\b|rope\\s*sling'],
  ['MASTER LINK', 'master\\s*link|oblong|o\\s*-\\s*blong'], ['SWIVEL', 'swivel'], ['TURNBUCKLE', 'turnbuckle|rigging\\s*screw'],
  ['FULL BODY HARNESS, DOUBLE LANYARD', 'harness[\\s\\S]*(double|dbl|twin|\\by\\b)[\\s\\S]*lanyard'], ['FULL BODY HARNESS, SINGLE LANYARD', 'harness[\\s\\S]*lanyard'], ['FULL BODY HARNESS', 'harness?\\b'], ['DOUBLE LANYARD', '(double|twin|\\by)\\s*-?\\s*lanyard'], ['LANYARD', 'lanyard'], ['INERTIA REEL', 'inertia|self[\\s-]*retract|\\bsrl\\b|fall\\s*arrest'],
  ['FORKLIFT', 'fork\\s*-?\\s*lift|reach\\s*truck'], ['STACKER', 'stacker'], ['PALLET TRUCK', 'pallet\\s*(truck|jack|lifter)'], ['BIN TIPPER', 'bin\\s*tip'],
  ['SHELVING', 'shel(f|v)|\\brack(s|ing)?\\b'],
  ['MOBILE STAIRCASE', 'mobile\\s*stair'], ['STAIRCASE', 'stair\\s*-?\\s*case|\\bstairs?\\b'], ['FIXED LADDER', 'fixed\\s*ladder'], ['CAT LADDER', 'cat\\s*ladder|cat\\s*laddr'],
  ['STEP LADDER', '\\bstep\\b|folding'], ['EXTENSION LADDER', 'extension\\s*ladder|extention|^\\s*extension\\b'], ['WORK PLATFORM', 'platform'],
  ['MOBI JACK', 'mobi\\s*jack'], ['TRESTLE', 'trestle|tressle|tressel|tressie|tresle'], ['AXLE STAND', 'axle\\s*stand|axel\\s*stand|jack\\s*stand'], ['BOTTLE JACK', 'bottle\\s*jack'],
  ['GEARBOX JACK', 'gear\\s*box\\s*(jack|lifter)'], ['ENGINE JACK', 'engine\\s*jack'], ['HYDRAULIC JACK', 'hydraulic\\s*jack'], ['MECHANICAL JACK', 'mechanical[\\s\\S]*jack|spiral\\s*jack'],
  ['TOE JACK', 'toe\\s*jack'], ['JACK', '\\bjack\\b'], ['BUS LIFTER', 'bus\\s*lift'],
  ['LIFTING TABLE', 'lifting\\s*table|lifitng\\s*table|lift\\s*table|table\\s*lifter'], ['TILT TABLE', 'tilt\\s*table'], ['STACK LIFTER', 'stack\\s*(lift|lower)'],
  ['SNATCH BLOCK', 'snatch|rope\\s*block'], ['MAGNETIC LIFTER', 'magnet'], ['HAMMERLOCK', 'hammer\\s*lock'], ['LIFTING LUG', '\\blug\\b'], ['CABLE CLAMP', 'cable\\s*clamp'],
  ['GOODS CAGE', 'goods\\s*(cage|trol+e?y)|cage\\s*on\\s*wheels'], ['LIFELINE', 'life\\s*-?\\s*line'], ['TRIPOD', 'tripod'],
  ['HOOK', 'hook']];
// slings keep their number of legs: CHAIN SLING 2 LEG
BC.STD_LEGS = ['CHAIN SLING', 'WIRE ROPE SLING'];
// a crane keeps the hoist that is on it: OVERHEAD CRANE, CHAIN HOIST; JIB CRANE, CHAIN BLOCK – commas, no C/W (18 Dec 2026)
BC.STD_HOISTED = ['OVERHEAD CRANE', 'JIB CRANE', 'GANTRY CRANE', 'MONORAIL', 'DAVIT', 'A-FRAME', 'MOBILE A-FRAME', 'LOAD BEAM'];
BC.HOIST_KINDS = [['ELECTRIC CHAIN HOIST', /electric[\s\S]*chain\s*hoist|elec\b[\s\S]*chain\s*hoist/i], ['CHAIN HOIST', /chain\s*hoist|c\s*\/\s*hoist/i], ['CHAIN BLOCK', /chain\s*block|\bc\s*\/\s*b\b/i],
  ['ROPE HOIST', /rope\s*hoist/i], ['AIR HOIST', /air\s*hoist/i], ['ELECTRIC HOIST', /electric\s*hoist/i], ['HOIST', /\bhoist\b/i]];
// the hoists named in a description, in the order written (ROPE HOIST AND CHAIN BLOCK → ROPE HOIST, CHAIN BLOCK); a plain HOIST only when nothing else fits
BC.hoistsOf = d => { let t = String(d || ''); const got = [];
  BC.HOIST_KINDS.slice(0, -1).forEach(([n, re]) => { const g = new RegExp(re.source, 'ig'); let m; while ((m = g.exec(t))){ if (!got.some(x => x.n === n)) got.push({ n, i:m.index }); t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length); g.lastIndex = m.index + m[0].length; } });
  if (!got.length && BC.HOIST_KINDS[BC.HOIST_KINDS.length - 1][1].test(t)) return 'HOIST';
  return got.sort((a, b) => a.i - b.i).map(x => x.n).join(', '); };
BC.HOIST_SUFFIX = /( (ELECTRIC CHAIN HOIST|CHAIN HOIST|CHAIN BLOCK|ROPE HOIST|AIR HOIST|ELECTRIC HOIST|HOIST))+$/;
BC.MAKES = ['GUNNEBO', 'YALE', 'KITO', 'CROSBY', 'VITAL', 'HITACHI', 'DEMAG', 'STAHL', 'ABUS', 'KONECRANES', 'HADEF', 'LIFTKET', 'PFEIFER', 'CAMLOK', 'TOYOTA', 'HYSTER', 'LINDE', 'JUNGHEINRICH',
  'STILL', 'CROWN', 'NISSAN', 'TCM', 'MITSUBISHI', 'DOOSAN', 'HELI', 'HANGCHA', 'PLANETA', 'ELEPHANT', 'TIGER', 'GIS', 'SWF', 'MSA', 'DBI', 'PETZL', 'KARAM', 'DROMEX', 'TRACTEL', 'BRIDON', 'CASAR',
  'SPANSET', 'DOLEZYCH', 'RUD', 'THIELE', 'VERLINDE', 'COLUMBUS MCKINNON', 'CM', 'TOHO', 'NITCHI', 'KUPLEX', 'ILULA', 'BOVA', 'IRONMAN', 'STARKRAFT', 'PROSTAR', 'TEREX', 'STAX', 'VITALIFT', 'GIANT', 'TITAN', 'VERTEX', 'DONSA', 'CASLAD', 'CBL', 'PFAFF', 'SCAW METALS', 'TAURUS', 'CONDRA', 'SURELIFT', 'TOCO', 'CLARK', 'INUFA', 'HYDRALIFT', 'TSALA', 'MAC AFRICA', 'TUSKER', 'HYWEMA', 'UNICARRIERS', 'FASTLIFT', '3M', 'GRADE 80', 'GRADE 100'].filter(m => !/^GRADE/.test(m));
// manufacturers (18 Dec 2026): a make in the description goes to Manufacturer when it is empty or "Unknown". Known makes = BC.MAKES + every make already typed in a Manufacturer box (BC.seenMakes, from the client inventories) + the office's own (cfg.makes), less the removed ones (cfg.makesOff)
BC.MAKE_FIX = { 'GAINT':'GIANT', 'HITATCHI':'HITACHI', 'NITATCHI':'HITACHI', 'HITACHII':'HITACHI', 'MOBIJACK':'MOBI JACK', 'VITAL LIFT':'VITALIFT', 'VITA LIFT':'VITALIFT', 'MAC AFRIC':'MAC AFRICA', 'STARCRAFT':'STARKRAFT', 'IRON MAN':'IRONMAN', 'TOYOYA':'TOYOTA' };
BC.noMake = m => { const s = String(m || '').trim(); return !s || /^(unknown|unkown|unknow|n\/?a|none|-+|–|\?+)$/i.test(s); };
BC.makeFix = m => { const u = String(m || '').trim().toUpperCase().replace(/\s+/g, ' '); return BC.MAKE_FIX[u] || u; };
// the office's "this make is the same as that one" (Find copies, cfg.makeSame)
BC.makeSame = (m, cfg) => { const s = (cfg && cfg.makeSame) || {}; let u = m; for (let i = 0; i < 5 && s[u]; i++) u = s[u]; return u; };
BC.seenMakes = [];
BC.makeList = (cfg, seen) => { cfg = cfg || {}; const off = new Set((cfg.makesOff || []).map(BC.makeFix)), stdN = new Set(BC.STD_NAMES.map(x => x[0]));
  const all = new Map(); const add = (m, from) => { const u0 = BC.makeFix(m), u = BC.makeSame(u0, cfg); if (!u || BC.noMake(u) || u.length < 2 || /^\d+$/.test(u) || stdN.has(u) || /\d{3,}/.test(u) || off.has(u)) return; if (!all.has(u)) all.set(u, from); };
  BC.MAKES.forEach(m => add(m, 'std')); (cfg.makes || []).forEach(m => add(m, 'own')); (seen || BC.seenMakes || []).forEach(m => add(m, 'seen'));
  return [...all.entries()].map(([name, from]) => ({ name, from })).sort((a, b) => b.name.length - a.name.length || a.name.localeCompare(b.name)); };
// the make named in a description (whole words; longest name first; a misspelling such as GAINT gives GIANT) – '' when none
BC.makeIn = (d, makes) => { const u = ' ' + String(d || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ', w = m => ' ' + m.replace(/[^A-Z0-9]+/g, ' ').trim() + ' ';
  const f = (makes || BC.makeList(null)).find(m => !/^\d+(M|MM|T|KG|TON)$/.test(m.name) && u.includes(w(m.name))); if (f) return f.name;   // 3M is a make but 3m in a description is a length
  const k = Object.keys(BC.MAKE_FIX).find(m => u.includes(w(m))); return k ? BC.MAKE_FIX[k] : ''; };
// the group each standard name goes in on the inventory list (the same names as the inventory page's groups; new ones: Crawl beams, MEWPs, …)
BC.STD_GROUP = { 'CRAWL BEAM':'Crawl beams', 'LOAD BEAM, CRAWL':'Crawl beams', 'LOAD BEAM, CRAWL, CHAIN BLOCK':'Crawl beams', 'A-FRAME, CRAWL, CHAIN BLOCK':'Cranes & gantries', 'MOBILE A-FRAME, CRAWL, CHAIN BLOCK':'Cranes & gantries', 'CHAIN HOIST':'Hoists', 'MOBILE A-FRAME, CRAWL, CHAIN HOIST':'Cranes & gantries', 'MOBILE A-FRAME, CRAWL':'Cranes & gantries', 'A-FRAME, CRAWL, CHAIN HOIST':'Cranes & gantries', 'A-FRAME, CRAWL':'Cranes & gantries', 'MOBILE A-FRAME':'Cranes & gantries', 'LOAD BEAM, CRAWL, CHAIN HOIST':'Crawl beams', 'SPREADER BEAM':'Load beams & spreaders', 'LIFTING FRAME':'Load beams & spreaders', 'LOAD BEAM':'Load beams & spreaders', 'MAN CAGE':'Man cages',
  'SCISSOR LIFT':'MEWPs', 'CHERRY PICKER':'MEWPs', 'OVERHEAD CRANE':'Cranes & gantries', 'GANTRY CRANE':'Cranes & gantries', 'JIB CRANE':'Cranes & gantries', 'ENGINE CRANE':'Cranes & gantries',
  'A-FRAME':'Cranes & gantries', 'DAVIT':'Cranes & gantries', 'MONORAIL':'Cranes & gantries', 'ELECTRIC CHAIN HOIST':'Hoists', 'CHAIN BLOCK':'Chain blocks', 'LEVER HOIST':'Lever hoists',
  'TIRFOR':'Winches & Tirfors', 'WINCH':'Winches & Tirfors', 'BEAM TROLLEY':'Beam trolleys', 'BEAM CLAMP':'Beam clamps', 'PLATE CLAMP':'Plate & drum clamps', 'DRUM CLAMP':'Plate & drum clamps',
  'DRUM HANDLER':'Drum handlers', 'SHACKLE BOW':'Shackles', 'SHACKLE DEE':'Shackles', 'SHACKLE':'Shackles', 'EYE BOLT':'Eye bolts', 'EYE NUT':'Eye nuts', 'ROUND SLING':'Endless round slings',
  'WEB SLING':'Web slings', 'CHAIN SLING':'Chain slings', 'WIRE ROPE SLING':'Wire rope slings', 'MASTER LINK':'Hooks, links & swivels', 'SWIVEL':'Hooks, links & swivels', 'TURNBUCKLE':'Hooks, links & swivels',
  'HOOK':'Hooks, links & swivels', 'FULL BODY HARNESS':'FP-01 Harnesses & body support', 'SHELVING':'Shelving & racking', 'MOBILE STAIRCASE':'Staircases, ladders & platforms', 'STAIRCASE':'Staircases, ladders & platforms', 'FIXED LADDER':'Staircases, ladders & platforms', 'CAT LADDER':'Staircases, ladders & platforms', 'STEP LADDER':'Staircases, ladders & platforms', 'EXTENSION LADDER':'Staircases, ladders & platforms', 'WORK PLATFORM':'Staircases, ladders & platforms', 'MOBI JACK':'Jacks & stands', 'TRESTLE':'Jacks & stands', 'AXLE STAND':'Jacks & stands', 'BOTTLE JACK':'Jacks & stands', 'GEARBOX JACK':'Jacks & stands', 'ENGINE JACK':'Jacks & stands', 'HYDRAULIC JACK':'Jacks & stands', 'MECHANICAL JACK':'Jacks & stands', 'TOE JACK':'Jacks & stands', 'JACK':'Jacks & stands', 'BUS LIFTER':'Jacks & stands', 'LIFTING TABLE':'Lifting tables', 'TILT TABLE':'Lifting tables', 'STACK LIFTER':'Lifting tables', 'SNATCH BLOCK':'Snatch blocks', 'MAGNETIC LIFTER':'Plate & drum clamps', 'HAMMERLOCK':'Hooks, links & swivels', 'LIFTING LUG':'Hooks, links & swivels', 'CABLE CLAMP':'Hooks, links & swivels', 'GOODS CAGE':'Goods cages', 'LIFELINE':'FP-05 Horizontal & vertical lifeline systems', 'TRIPOD':'FP-08 Rescue & confined-space equipment', 'FULL BODY HARNESS, DOUBLE LANYARD':'FP-01 Harnesses & body support', 'FULL BODY HARNESS, SINGLE LANYARD':'FP-01 Harnesses & body support', 'DOUBLE LANYARD':'FP-02 Lanyards & connecting equipment', 'LANYARD':'FP-02 Lanyards & connecting equipment',
  'INERTIA REEL':'FP-03 Self-retracting lifelines (SRLs)', 'FORKLIFT':'Forklifts & stackers', 'STACKER':'Forklifts & stackers', 'PALLET TRUCK':'Pallet trucks', 'BIN TIPPER':'Bin tippers' };
// the groups the office can pick for its own names (the fall protection groups keep their FP-0n key)
BC.GROUP_LIST = ['Man cages', 'Forklifts & stackers', 'MEWPs', 'Crawl beams', 'Load beams & spreaders', 'Cranes & gantries', 'Chain blocks', 'Lever hoists', 'Hoists', 'Winches & Tirfors', 'Beam trolleys', 'Beam clamps',
  'Plate & drum clamps', 'Drum handlers', 'Pallet trucks', 'Bin tippers', 'Shackles', 'Eye bolts', 'Eye nuts', 'Endless round slings', 'Web slings', 'Chain slings', 'Wire rope slings', 'Hooks, links & swivels', 'Other slings',
  'FP-01 Harnesses & body support', 'FP-02 Lanyards & connecting equipment', 'FP-03 Self-retracting lifelines (SRLs)', 'FP-04 Anchorage equipment', 'FP-05 Horizontal & vertical lifeline systems', 'FP-06 Ropes & rope-access equipment', 'FP-08 Rescue & confined-space equipment',
  'Shelving & racking', 'Staircases, ladders & platforms', 'Jacks & stands', 'Lifting tables', 'Snatch blocks', 'Goods cages'];
// the groups to pick from: the standard ones and the office's own (Admin → Settings → Descriptions, cfg.groups)
// a group's name as shown (the office may rename any group: cfg.groupNames) and the groups switched off (cfg.groupOff)
BC.groupName = (g, cfg) => { const n = cfg && cfg.groupNames && String(cfg.groupNames[g] || '').trim(); return n || String(g || '').replace(/^FP-\d+\s+/, ''); };
// an own name's group: the group picked, else its own group named after it ("SPREADER FRAME" → "Spreader frame")
BC.ownGroupOf = c => { if (!c) return ''; if (c.group) return c.group; const n = String(c.name || '').trim().toLowerCase(); return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; };
BC.groupOff = (g, cfg) => !!(cfg && (cfg.groupOff || []).includes(g));
BC.groupList = cfg => { const out = BC.GROUP_LIST.filter(g => !BC.groupOff(g, cfg)); ((cfg && cfg.groups) || []).concat(((cfg && cfg.custom) || []).filter(c => !c.group).map(BC.ownGroupOf)).forEach(g => { g = String(g || '').trim(); if (g && !out.some(x => x.toLowerCase() === g.toLowerCase())) out.push(g); }); return out; };
BC.descKey = d => String(d || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
// the office's list on this device (Admin saves it; phones read settings/descNames when allowed) – for the groups on the inventory page
BC.descCached = () => { try { return JSON.parse(localStorage.getItem('bco-descnames') || 'null') || {}; } catch(e){ return {}; } };
BC.setDescCached = cfg => { try { localStorage.setItem('bco-descnames', JSON.stringify(cfg || {})); } catch(e){} };
// a standard description's group: the office's own name's group, else the standard one ('' = not a standard description)
BC.stdGroupOf = (desc, cfg) => { const g = BC._stdGroupOf(desc, cfg); return g && BC.groupOff(g, cfg) ? '' : g; };   // a removed group: the item finds its group the normal way
// remembered per settings object and wording (speed: the client inventories ask this for every item – 14 s → well under 1 s on the office PC)
BC._sgMemo = new WeakMap(); BC._sgNone = {};
BC._stdGroupOf = (desc, cfg) => { const c0 = cfg && typeof cfg === 'object' ? cfg : BC._sgNone; let m = BC._sgMemo.get(c0); if (!m){ m = new Map(); BC._sgMemo.set(c0, m); }
  const key = String(desc || ''); if (m.has(key)) return m.get(key); const g = BC._stdGroupOfNow(desc, cfg); if (m.size > 20000) m.clear(); m.set(key, g); return g; };
BC._stdGroupOfNow = (desc, cfg) => { const k = BC.descKey(desc); if (!k) return ''; cfg = BC.stdCfgFix(cfg || {}) || {};
  const own = (cfg.custom || []).find(c => BC.descKey(c.name) === k); if (own) return BC.ownGroupOf(own);
  const k0 = k.replace(/ \d LEG$/, ''), kh = k0.replace(BC.HOIST_SUFFIX, ''), base = BC.STD_HOISTED.includes(kh) ? kh : k0, std = cfg.std || {};
  const ren = Object.keys(std).find(o => std[o] && std[o].name && BC.descKey(std[o].name) === base); if (ren) return std[ren].group || BC.STD_GROUP[ren] || '';
  const sk = Object.keys(BC.STD_GROUP).find(n => BC.descKey(n) === base) || base;   // names with signs (C/W, A-FRAME) match by their key
  return (std[sk] && std[sk].group) || BC.STD_GROUP[sk] || ''; };
// the office's choice of certificate for a group (Admin → Settings → Descriptions): 'lt' load test, 'insp' inspection, '' the standard rule
BC.certKindOf = (group, cfg) => { const k = cfg && cfg.certKind && cfg.certKind[group]; return k === 'lt' || k === 'insp' ? k : ''; };
// a standard name's words as plain text for the office ("personnel cage, personnel basket, electric * hoist"); * = anything in between
BC.stdWords = re => { const top = s => { const out = []; let d = 0, cur = ''; for (const ch of s){ if (ch === '(') d++; if (ch === ')') d--; if (ch === '|' && !d){ out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const expand = s => { const m = /\((?:\?:)?([^()]*)\)/.exec(s); if (!m) return [s]; return m[1].split('|').flatMap(a => expand(s.slice(0, m.index) + a + s.slice(m.index + m[0].length))); };
  const clean = s => s.replace(/\[\\s\\S\]\*/g, ' * ').replace(/\[\\s-\]\*/g, ' ').replace(/\\s[*+]/g, ' ').replace(/\\[bW]/g, '').replace(/-\?/g, ' ').replace(/\\\//g, '/').replace(/([a-z])\+/g, '$1$1').replace(/[\^$?]/g, '').replace(/\\/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const seen = new Set(); return top(String(re || '')).flatMap(expand).map(clean).filter(w => w && !seen.has(w) && seen.add(w)); };
// cfg (settings/descNames): { custom:[{ name, also:[words], group }], extra:{ NAME:[words] }, learned:{ 'OLD TEXT':'NAME' } } –
// what the office corrected before (learned, the whole description), then the office's names, then the standard list with the office's extra words
// standard names renamed later (the office's changes and learned fixes under the old name carry over)
BC.STD_RENAMED = { 'CRAWL BEAM':'LOAD BEAM, CRAWL' };
// a wording learned under a name that is written differently now (27 Dec 2026: a comma, no C/W)
BC.NAME_NOW = { 'FULL BODY HARNESS C/W DOUBLE LANYARD':'FULL BODY HARNESS, DOUBLE LANYARD', 'FULL BODY HARNESS C/W LANYARD':'FULL BODY HARNESS, SINGLE LANYARD', 'FULL BODY HARNESS C/W SINGLE LANYARD':'FULL BODY HARNESS, SINGLE LANYARD' };
// 30 Dec 2026: on 29 Dec (B)/(C) the Tidy page cut a wording at its commas (ROPE, TIRFOR, STEEL ROPE → the loose words ROPE and STEEL ROPE under TIRFOR WIRE ROPE). Takes those pieces out again, once (c.comma):
// a row of a name's words that together spell one of its remembered wordings. The wording itself stays remembered, exactly
BC.commaFix = c => { const K = BC.descKey, by = {}; Object.entries(c.learned || {}).forEach(([k, v]) => { (by[v] = by[v] || []).push(k); });
  const clean = (words, name, have) => { const drop = new Set(), keys = [].concat(...Object.keys(by).filter(v => v === name || v.startsWith(name + ' ') || v.startsWith(name + ',')).map(v => by[v])), gap = [...new Set(have.concat(words, name).map(K).filter(Boolean))].sort((a, b) => b.length - a.length), starts = (r, w) => w && (r === w || r.startsWith(w + ' '));
    keys.forEach(k => words.forEach((x, i) => { let r = k, j = i, n = 0; const run = []; while (r){ const w = j < words.length ? K(words[j]) : ''; if (starts(r, w) && w !== k){ run.push(j++); n++; r = r.slice(w.length).trim(); } else { const g = run.length ? gap.find(y => y !== k && starts(r, y)) : gap.find(y => y !== k && y !== K(words[i]) && starts(r, y)); if (!g) break; n++; r = r.slice(g.length).trim(); } }
      if (!r && n > 1) run.forEach(q => drop.add(q)); })); return drop.size ? words.filter((x, i) => !drop.has(i)) : words; };
  if (c.custom) c.custom = c.custom.map(x => (x.also || []).length ? Object.assign({}, x, { also:clean(x.also, x.name, []) }) : x);
  BC.STD_NAMES.forEach(([n, re]) => { const o = (c.std || {})[n] || {}, nm = o.name || n; if ((o.words || []).length){ const w = clean(o.words, nm, []); if (w !== o.words) c.std = Object.assign({}, c.std, { [n]:Object.assign({}, o, { words:w }) }); }
    const x = (c.extra || {})[n]; if (x && x.length) c.extra = Object.assign({}, c.extra, { [n]:clean(x, nm, BC.stdWords(re)) }); }); };
BC._cfgFixMemo = new WeakMap();
BC.stdCfgFix = cfg => { if (!cfg || cfg._fixed) return cfg; if (typeof cfg === 'object' && BC._cfgFixMemo.has(cfg)) return BC._cfgFixMemo.get(cfg); const c = Object.assign({}, cfg, { _fixed:true }), R = BC.STD_RENAMED; if (typeof cfg === 'object') BC._cfgFixMemo.set(cfg, c);
  if (c.std){ c.std = Object.assign({}, c.std); Object.keys(R).forEach(o => { if (c.std[o] && !c.std[R[o]]){ c.std[R[o]] = c.std[o]; } delete c.std[o]; }); }
  if (c.extra){ c.extra = Object.assign({}, c.extra); Object.keys(R).forEach(o => { if (c.extra[o] && !c.extra[R[o]]) c.extra[R[o]] = c.extra[o]; delete c.extra[o]; }); }
  if (c.learned){ const l = {}; Object.entries(c.learned).forEach(([k, v]) => { l[k] = R[v] || BC.NAME_NOW[v] || v; }); c.learned = l; }
  if (!c.comma){ BC.commaFix(c); c.comma = 1; }
  return c; };
// the office's decisions per wording (equipment descriptions sheet, 21 Dec 2026 – rule: README "Tidy – the office's decisions"):
// the exact wording (as a description key) gets this name, before the office's learned fixes and the standard names
BC.DESC_DECIDED = {
  "VEICHLE SUPPORT STAND":"VEHICLE SUPPORT STAND",
  "A-FRAME":"A-FRAME",
  "BEAM":"LOAD BEAM",
  "DECOILER":"DECOILER",
  "H7.0 UT6":"FORKLIFT",
  "TAIL LIFT":"TAIL LIFT",
  "LIFTING BASKET":"GOODS CAGE",
  "KBK WITH HOIST AND OVERHANG":"KBK GANTRY, CRAWL, CHAIN HOIST",
  "BOSUN CHAIR":"BOSUN CHAIR",
  "LOAD CELL":"LOAD CELL",
  "LIFTING STRAP":"LIFTING STRAP",
  "SHOCK ABSORBER":"SHOCK ABSORBING LANYARD",
  "H7.0 FT":"FORKLIFT",
  "2 POST CAR LIFT":"CAR LIFT",
  "SINGLE LEG C/SLING C/W HOOKS":"CHAIN SLING 1 LEG",
  "SAFETY PIN BOW - CROSBY":"BOW SHACKLE",
  "LIFTING BUCKET C/W CHAINS":"GOODS CAGE",
  "FRAME FOR INK PALLETS":"LIFTING FRAME",
  "BAK TIPPER":"BIN TIPPER",
  "4.75TON SAFETY PIN SHACKLE":"BOW SHACKLE",
  "FORK EXTENSIONS 2TON":"FORKLIFT EXTENSIONS",
  "ADJUSTABLE C-HOOK":"C-HOOK",
  "LOAD CELL - IN FOR CALIBRATION":"LOAD CELL",
  "REX MEAT LIFTING BUGGY-2ℓ":"BIN TIPPER",
  "ENGIN LIFT":"ENGINE LIFT",
  "AIR HOIST / CYLINDER ON TRACK":"AIR HOIST",
  "LIFTING STRAP - 0,6M":"LIFTING STRAP",
  "CO² BOTTLE CAGE":"GOODS CAGE",
  "2-LEGGED DFS SLING":"WEB SLING 2 LEG",
  "BEAM C/W HOIST":"LOAD BEAM, CRAWL, CHAIN HOIST",
  "MOBILE CRANE - TEREX RT 35":"MOBILE CRANE",
  "MEWP":"MEWP",
  "H3-50XM":"FORKLIFT",
  "UT35P":"FORKLIFT",
  "SINGLE LEG C/W GRAB HOOK 10MM X 600MM":"CHAIN SLING 1 LEG",
  "SINGLE LEG C/W ADJUSTABLE SELF LOCKING HOOK 7MM X 2000MM":"CHAIN SLING 1 LEG",
  "HYSTER":"FORKLIFT",
  "HYSTER H3,5UT":"FORKLIFT",
  "MOBILE CRANE":"MOBILE CRANE",
  "RAILT ROLLEY":"BEAM CRAWL",
  "HOOK ASSEMBLY":"MASTER LINK, HOOK ASSEMBLY",
  "FRAME FOR BARRELS":"GOODS CAGE",
  "SINGLE FORK EXTENSION":"FORKLIFT EXTENSIONS",
  "FORK EXTENSION":"FORKLIFT EXTENSIONS",
  "FORK LIFT - REPORT 10643 - CFS":"FORKLIFT",
  "OVERHEAD CRANE, ROPE HOIST":"OVERHEAD CRANE, ROPE HOIST",
  "NYLON ROPE WORK POSITIONING LANYARD - IRONMAN":"WORK POSITIONING SLING",
  "SWIVEL LUG - M24":"SWIVEL EYE BOLT",
  "TROLLEY JACK":"HYDRAULIC TROLLEY JACK",
  "LOAD BEAM, CRAWL":"LOAD BEAM, CRAWL",
  "GANTRY C/W LOAD BEAM, CRAWL , CHAIN HOIST":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "SWIVEL LUG - M48":"SWIVEL EYE BOLT",
  "BEAM C/W ROPE HOIST (DEMAG)":"LOAD BEAM, ROPE HOIST",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER":"MANUAL PEDESTRIAN STACKER",
  "STEEL WIRE TIRFOR ROPE":"TIRFOR ROPE",
  "GANTRY C/W LOAD BEAM":"GANTRY LOAD BEAM",
  "SWIVEL EYE BOLT":"SWIVEL EYE BOLT",
  "LOADBEAM C/W CRAWL":"LOAD BEAM, CRAWL",
  "PEDESTRIAN STACKER":"MANUAL PEDESTRIAN STACKER",
  "GANTRY C/W CRAWL - SEE SERVICE REPORT 5309":"GANTRY LOAD BEAM",
  "GANTRY C/W WINCH":"GANTRY LOAD BEAM, CRAWL, WINCH",
  "NYLON ROPE WORK POSITIONING LANYARD - KARAM":"WORK POSITIONING SLING",
  "NYLON ROPE WORK POSITIONING LANYARD - IMMORTAL/SAFETY":"WORK POSITIONING SLING",
  "BEAM C/W CHAIN HOIST":"LOAD BEAM, CRAWL, CHAIN HOIST",
  "1 X STRAIGHT NYLON SLING 3TON C/W OBLONG":"WEB SLING",
  "GANTRY, CRAWL BEAM, CRAWL AND CHAIN HOIST - 3MM- SEE REPORT 11403":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "GANTRY, CRAWL BEAM, CRAWL AND CHAIN HOIST 4MM":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "GANTRY, CRAWL BEAM, CRAWL AND CHAIN HOIST - 4MM":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "GANTRY WITH CRAWL - 5M":"GANTRY LOAD BEAM, CRAWL",
  "GANTRY WITH CRAWL AND CHAIN HOIST - 7MM - 1 LEG 16M":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "GANTRY, CRAWL BEAM, CRAWL AND CHAIN HOIST-9MM":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "REACH STACKER - SEE REPORT 20998":"ELECTRIC PEDESTRIAN STACKER",
  "REACH STACKER - SEE REPORT 20999":"ELECTRIC PEDESTRIAN STACKER",
  "REACH STACKER - SEE REPORT 20997":"ELECTRIC PEDESTRIAN STACKER",
  "REACH STACKER - SEE REPORT 12403":"ELECTRIC PEDESTRIAN STACKER",
  "ELECTRIC STACKER - SEE REPORT 12407 - OUT FOR REPAIRS":"ELECTRIC PEDESTRIAN STACKER",
  "PEDESTRIAN PALLET TRUCK - SEE REPORT 12406":"ELECTRIC PEDESTRIAN STACKER",
  "PEDESTRIAN PALLET TRUCK - SEE REPORT 112405":"ELECTRIC PEDESTRIAN STACKER",
  "TILT TABLE - SEE REPORT 12411 - LOOSE BASE":"LIFTING TABLE",
  "TILT TABLE - CRACKS - SEE REPORT 112411":"LIFTING TABLE",
  "TILT TABLE- BUSHES ARE NOISY - PLUMMER BLOCK - SEE REPORT 112412":"LIFTING TABLE",
  "TROLLEY WITH HYDRAULIC TABLE LIFTER - SUGGEST PARK BRAKES & TABLE SWIVEL BUSH WORN BADLY SEE REPORT 12409":"LIFTING TABLE",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - OIL LOW":"MANUAL PEDESTRIAN STACKER",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - GUARD LOOSE":"MANUAL PEDESTRIAN STACKER",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - OIL LEAK ON VALVE(SINGLE NUTS ON BOTTOM OF CHAINS/ CHAIN RUSTED /GUARD MISSING)- SEE REPORT 112408":"MANUAL PEDESTRIAN STACKER",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - BAD OIL LEAK - SEE REPORT 12408 - CAN NOT JACK UP":"MANUAL PEDESTRIAN STACKER",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - OIL LOW / CHAIN RUSTED":"MANUAL PEDESTRIAN STACKER",
  "MANUAL HYDRAULIC FORK PALLET LIFTER STACKER - BOTTOM OF CHAIN SINGLE NUTS / VALVE LEAKS / OIL LOW/ CANNOT JACK UP - SEE REPORT 12408":"MANUAL PEDESTRIAN STACKER",
  "HYDRAULIC FORK PALLET LIFTER-BASE BOLTS LOOSE":"MANUAL PEDESTRIAN STACKER",
  "SEMI ELECTRIC STACKER":"ELECTRIC PEDESTRIAN STACKER",
  "MANUAL STACKER/DRUMMLIFTER":"MANUAL PEDESTRIAN STACKER",
  "MOBILE SCISSOR LIFT TABLE (144128)":"LIFTING TABLE",
  "MOBILE SCISSOR LIFT TABLE (03680-1)":"LIFTING TABLE",
  "MOBILE SCISSOR LIFT TABLE (144127)":"LIFTING TABLE",
  "SCISSOR PLATFORM - SEE REPORT 13493":"LIFTING TABLE",
  "SCISSOR PLATFORM":"LIFTING TABLE",
  "MOBILE SCISSOR LIFT TABLE":"LIFTING TABLE",
  "SCISSOR PLATFORM MARCO":"LIFTING TABLE",
  "FORKLIFT EXTENSIONS":"FORKLIFT EXTENSIONS",
  "FORKLIFT EXTENSION":"FORKLIFT EXTENSIONS",
  "ELECTRICAL STACKER":"ELECTRIC PEDESTRIAN STACKER",
  "MANUAL STACKER PUSH PULL TROLLEY":"MANUAL PEDESTRIAN STACKER",
  "WALL MOUNTED JIB WITH CRAWL AND CHAIN BLOCK - 0MM":"JIB CRANE, CRAWL, CHAIN BLOCK",
  "FORKLIFT EXTENSION BOOM C/W HOOK":"FORKLIFT EXTENSIONS",
  "ELECTRIC PALLET TRUCK":"ELECTRIC PALLET TRUCK",
  "GANTRY BEAM, CRAWL, CHAIN HOIST":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "LOAD BEAM C/W LUG & SHACKLE":"LOAD BEAM, LUG",
  "MOBILE LOADBEAM C/W CRAWLS":"LOAD BEAM, CRAWL",
  "LOAD BEAM C/W CRAWL":"LOAD BEAM, CRAWL",
  "JIB C/W ROPE WINCH":"JIB CRANE, CRAWL, WINCH",
  "GANTRY C/W CHAIN HOIST - HITATCHI":"GANTRY LOAD BEAM, CRAWL, CHAIN HOIST",
  "CHAIN HOIST C/W CRAWL ON LOAD BEAM - 2 FALL":"LOAD BEAM, CRAWL, CHAIN HOIST"
};
// every name a technician can choose (rule: README "Description search"): the office's standard names, own names, corrected names, legs and hoists, each with the words that find it
BC.descNames = cfg => { cfg = BC.stdCfgFix(cfg || {}) || {}; const m = new Map(), std = cfg.std || {}, add = (n, w) => { n = String(n || '').trim().toUpperCase().replace(/\s+/g, ' '); if (!n) return; const s = m.get(n) || new Set(); (w || []).forEach(x => { x = String(x || '').toUpperCase().replace(/\*/g, ' ').replace(/\s+/g, ' ').trim(); if (x && x !== n) s.add(x); }); m.set(n, s); };
  (cfg.custom || []).forEach(c => add(c.name, c.also));
  BC.STD_NAMES.forEach(([n, re]) => { const o = std[n] || {}; if (o.off || o.removed) return; const name = o.name || n, w = ((o.words && o.words.length) ? o.words : BC.stdWords(re)).concat((cfg.extra || {})[n] || [], o.name ? [n] : []); add(name, w);
    if (BC.STD_LEGS.includes(n)) [1, 2, 3, 4].forEach(k => add(name + ' ' + k + ' LEG', w)); if (BC.STD_HOISTED.includes(n) && !/HOIST|BLOCK/.test(name)) ['CHAIN HOIST', 'CHAIN BLOCK', 'ROPE HOIST'].forEach(h => add(name + ', ' + h, w)); });
  Object.entries(BC.DESC_DECIDED).concat(Object.entries(cfg.learned || {})).forEach(([from, to]) => add(to, from.length < 40 ? [from] : []));
  return [...m].map(([name, w]) => ({ name, words:[...w].join(' | ') })).sort((x, y) => x.name.localeCompare(y.name)); };
BC.descSearch = (list, q) => { q = String(q || '').trim().toUpperCase().replace(/\s+/g, ' '); if (!q) return []; const t = q.split(/[ ,]+/).filter(Boolean), has = s => t.every(x => s.includes(x));
  const rank = d => d.name.startsWith(q) ? 0 : d.name.includes(q) ? 1 : has(d.name) ? 2 : has(d.name + ' ' + d.words) ? 3 : 9; return list.map(d => [rank(d), d.name]).filter(x => x[0] < 9 && x[1] !== q).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).map(x => x[1]).slice(0, 40); };
BC.stdList = (cfg, seen) => { cfg = BC.stdCfgFix(cfg); const esc = w => String(w).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*').replace(/\\\*/g, '[\\s\\S]*');
  const words = list => (list || []).map(w => String(w || '').trim()).filter(Boolean).map(esc);
  const out = [], redo = (cfg && cfg.redo) || []; Object.entries(BC.DESC_DECIDED).filter(([f]) => !redo.length || !redo.includes(BC.descKey(f)) || !((cfg.learned || {})[BC.descKey(f)])).concat(Object.entries((cfg && cfg.learned) || {})).forEach(([from, to]) => { const f = BC.descKey(from); if (f && to) out.push([String(to).toUpperCase(), '^\\W*' + f.split(' ').map(esc).join('\\W+') + '\\W*$', true, '', true]); }); ((cfg && cfg.custom) || []).forEach(c => { const n = String(c.name || '').trim().toUpperCase(); if (!n) return; const w = words([c.name].concat(c.also || [])); out.push([n, w.join('|'), true]); });
  // the standard names with the office's changes (cfg.std[NAME] = { name, group, words, off }): renamed, own words in place of the standard ones, or switched off
  const std = (cfg && cfg.std) || {};
  BC.STD_NAMES.forEach(([n, re]) => { const o = std[n] || {}; if (o.off || o.removed) return; const w = words(((cfg && cfg.extra) || {})[n]); if (w.length) out.push([o.name || n, w.join('|'), true, n]); });
  BC.STD_NAMES.forEach(([n, re]) => { const o = std[n] || {}; if (o.off || o.removed) return; const w = words(o.words); out.push([o.name || n, w.length ? w.join('|') : re, !!w.length, n]); });
  const L = out.map(([n, re, own, orig, learned]) => { try { return { name:n, re:new RegExp(re, 'i'), own, orig:orig || '', learned:!!learned }; } catch(e){ return null; } }).filter(Boolean); L.makes = BC.makeList(cfg, seen); L.same = (cfg && cfg.makeSame) || null; L.keep = new Set((cfg && cfg.keep) || []); return L; };
// an item's tidy version: standard name, a known make to Manufacturer, an SWL / a sling's length in the description to their own boxes (only when empty) – null when nothing changes
BC.tidyRow = (r, list) => { const d = String(r.desc || ''); if (list && list.keep && list.keep.has(BC.descKey(d))) return null;   // 📌 kept as is (a custom item)
  const td = BC.tidyDesc(d, r.make, list); if (!td.known) return null;
  const p = { desc:td.desc, make:td.make };
  if (BC.noMake(r.swl)){ const m = /(\d+(?:[.,]\d+)?)\s*(kgs?|t|tons?|tonnes?)\b/i.exec(d); if (m){ const n = Number(m[1].replace(',', '.')); p.swl = String(Math.round(/^kg/i.test(m[2]) ? n : n * 1000)); } }
  if (BC.noMake(r.size)){ const m = /\bM\s?(\d{1,2})\b/i.exec(d); if (m && /EYE (BOLT|NUT)|SHACKLE|SWIVEL|TURNBUCKLE|HOOK/.test(td.desc)) p.size = 'M' + m[1]; }   // an eye bolt's thread size stays (EYE BOLT - M16 → size M16)
  if (/SLING/.test(td.desc) && BC.noMake(r.len)){ const m = /(\d+(?:[.,]\d+)?)\s*(m|mt|mtr|mtrs|meters?|metres?)\b/i.exec(d); if (m) p.len = m[1].replace(',', '.'); }
  return Object.keys(p).some(k => String(p[k] || '') !== String(r[k] || '')) ? p : null; };
// → { desc, make, changed, known } – desc unchanged when nothing fits (known:false)
// which standard name a description gets (rule: README "Tidy – the main item"): the office's own fix for that exact wording first; curly quotes count as plain ones; the main item is what comes before C/W or WITH (a chain sling C/W shackle is a chain sling) unless a combined name holds it; a more exact standard name wins over a shorter one it starts with
BC.stdHit = (d, L) => { const t = String(d || '').replace(/[‘’‛′`]/g, "'").replace(/[“”″]/g, '"').replace(/''/g, '"');
  const lf = L.find(e => e.learned && e.re.test(t)); if (lf) return lf;
  let sw; const kx = BC.descKey(t), nk = e => e.nk || (e.nk = BC.descKey(e.name)), same = L.find(e => !e.learned && nk(e) === kx) || (sw = k => k.split(' ').sort().join(' '), L.find(e => !e.learned && kx && sw(nk(e)) === sw(kx))) || (!L.some(e => !e.learned && e.orig && e.orig !== e.name && BC.descKey(e.orig) === kx) && L.find(e => e.learned && nk(e) === kx)); if (same) return same;   // already written exactly as a name (also one the office gave a wording): it is that name (27 Dec)
  const m = /^(.{3,}?)\s*(?:\bc\s*\/\s*w\b|\bcomplete\s+with\b|\bwith\b|\bw\/)\s*\S/i.exec(t);
  const full = L.find(e => !e.learned && e.re.test(t)), head = m && L.find(e => !e.learned && e.re.test(m[1])), ws = n => n.replace(/[^A-Z0-9-]+/g, ' ').trim().split(' ');
  let hit = head || full; if (!hit) return null;
  if (head && full && full !== head && /,/.test(full.name) && ws(head.name).every(w => ws(full.name).includes(w))) hit = full;   // a combined name that holds the main item (MOBILE A-FRAME, CRAWL; LOAD BEAM, CRAWL, CHAIN HOIST)
  if (/^LOAD BEAM/.test(hit.name) && !/beam/i.test(t)){ const cr = L.find(e => !e.learned && /^(OVERHEAD CRANE|JIB CRANE|GANTRY CRANE|(MOBILE )?A-FRAME)/.test(e.orig) && e.re.test(t)); if (cr) hit = cr; }   // a crane with a crawl and a hoist stays a crane
  const more = L.filter(e => !e.learned && e !== hit && (e.name.startsWith(hit.name + ',') || e.name.startsWith(hit.name + ' ')) && e.re.test(t)).sort((a, b) => b.name.length - a.name.length)[0];
  return more || hit; };
// the same words with the same make are worked out once per list (a list never changes – a new set-up makes a new list); README "Descriptions – fast"
BC.tidyDesc = (desc, make, list) => { if (!list) return BC.tidyDesc0(desc, make, list); const m = list._memo || (list._memo = new Map()), k = String(desc || '') + '\n' + String(make || ''); let r = m.get(k); if (!r){ r = BC.tidyDesc0(desc, make, list); if (m.size > 20000) m.clear(); m.set(k, r); } return Object.assign({}, r); };
BC.tidyDesc0 = (desc, make, list) => { const d = String(desc || '').trim(), mk0 = String(make || '').trim(); if (!d) return { desc:d, make:mk0, changed:false, known:false };
  const hit = BC.stdHit(d, list || BC.stdList(null)); if (!hit) return { desc:d, make:mk0, changed:false, known:false };
  let name = hit.name;
  if (BC.STD_LEGS.includes(hit.orig || name)){ const m = /(\d)\s*-?\s*(leg|lg)(ged|s)?\b/i.exec(d); if (m) name += ' ' + m[1] + ' LEG'; else if (/\bsingle\s*-?\s*leg/i.test(d)) name += ' 1 LEG'; }
  if (BC.STD_HOISTED.includes(hit.orig || name) && !/HOIST|BLOCK/.test(name)){ const h = BC.hoistsOf(d); if (h) name += ', ' + h; }
  let mk = BC.noMake(mk0) ? mk0 : (BC.MAKE_FIX[mk0.toUpperCase().replace(/\s+/g, ' ')] || mk0); if (BC.noMake(mk0)){ const f = BC.makeIn(d, list && list.makes) || (list && list.same && BC.makeIn(d, Object.keys(list.same).map(name => ({ name })))); if (f) mk = f; }
  if (list && list.same){ const k = mk.toUpperCase().replace(/\s+/g, ' '); if (list.same[k]) mk = BC.makeSame(k, { makeSame:list.same }); }
  return { desc:name, make:mk, changed:name !== d.toUpperCase().replace(/\s+/g, ' ') || mk !== mk0, known:true }; };
