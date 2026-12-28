// Guarda sólo la carcasa de la app. Los datos (/api) nunca se escriben en el teléfono.
const CACHE = 'gastos-v2';
const CARCASA = ['/', '/app.js', '/periodos.js', '/tema.js', '/styles.css', '/manifest.webmanifest', '/icons/192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CARCASA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !CARCASA.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request)));
});
