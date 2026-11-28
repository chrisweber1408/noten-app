/* Service Worker: macht die App offline nutzbar.
 * Eigene Dateien: zuerst aus dem Netz (damit neue Lieder sofort erscheinen), sonst aus dem Speicher.
 * Fremde Dateien (abcjs, Klänge, pdf.js): einmal laden, dann aus dem Speicher. */
const CACHE = 'noten-app-v1';
const KERN = [
  './', 'index.html', 'css/style.css', 'js/app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/klarinette.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'lieder/lieder.json',
  'https://cdn.jsdelivr.net/npm/abcjs@6.4.4/dist/abcjs-basic-min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(KERN);
    try {
      const liste = await (await fetch('lieder/lieder.json')).json();
      await cache.addAll(liste.lieder.map((l) => 'lieder/' + l.datei));
    } catch (err) { /* Lieder werden dann beim ersten Öffnen gespeichert */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const eigen = new URL(req.url).origin === self.location.origin;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (eigen) {
      try {
        const antwort = await fetch(req, { cache: 'no-cache' });
        if (antwort.ok) cache.put(req, antwort.clone());
        return antwort;
      } catch (err) {
        return (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    }
    const gespeichert = await cache.match(req);
    if (gespeichert) return gespeichert;
    const antwort = await fetch(req);
    if (antwort.ok || antwort.type === 'opaque') cache.put(req, antwort.clone());
    return antwort;
  })());
});
