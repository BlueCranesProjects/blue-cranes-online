// Offline support: keeps the app files on the phone so it opens without signal.
// Bump VERSION whenever you change any app file, so phones pick up the update.
const VERSION = 'bco-2027-01-02c';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './shared/cloud.js', './shared/firebase-config.js', './shared/app.js', './shared/tech-emails.js', './shared/news.js', './shared/copies.js',
  './timesheet/', './timesheet/index.html',
  './forklift/', './forklift/index.html',
  './crane/', './crane/index.html',
  './mancage/', './mancage/index.html',
  './pallettruck/', './pallettruck/index.html',
  './tipper/', './tipper/index.html',
  './mstacker/', './mstacker/index.html',
  './equipment/', './equipment/index.html',
  './admin/', './admin/index.html', './vendor/xlsx.full.min.js',
  './vendor/jspdf.umd.min.js', './vendor/pdf-lib.min.js', './vendor/jszip.min.js', './vendor/exceljs.min.js', './vendor/pdfjs/pdf.min.mjs', './vendor/pdfjs/pdf.worker.min.mjs',
  './icons/bco-icons.woff2', './icons/logo.png', './icons/logo-wide.jpg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'
];

// all files of one version are fetched fresh and kept together, so a page never mixes an old and a new file
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase libraries and Google fonts: cache first (they never change for a given version)
  if (url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'){
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return; // Firestore/Auth traffic goes straight to Google
  // App files: from the phone straight away (rule: README "Calm pages"), so pages open at once, also on a weak signal.
  // A new version comes in through this file (VERSION) and replaces them all together; the page then shows "New version ready".
  // Always from the internet: requests that ask for it (no-store: the version check, the print program) and the office PC's automatic runs.
  const live = req.cache === 'no-store' || req.cache === 'reload' || /[?&](printrun|backup)=/.test(url.search) || /\/sw\.js$/.test(url.pathname);
  const fromNet = () => fetch(req).then(res => {
    if (res.ok && !live){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  });
  const kept = () => caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }));
  e.respondWith(live ? fromNet().catch(() => kept().then(r => r || Response.error()))
    : kept().then(r => r || fromNet().catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
