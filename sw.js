/* Service worker mínimo: cachea el "shell" (HTML/CSS/JS/iconos) para que la app
   abra al instante y funcione como app. Los datos (/api) NUNCA se cachean: van
   siempre a la red para mantener la sincronización en vivo.
   Nota: el navegador solo registra service workers sobre HTTPS o localhost. Por
   LAN en http:// no se activa (no pasa nada: la app igual se instala y abre a
   pantalla completa). Cuando sirvas por HTTPS/túnel, este SW da el modo offline. */
const CACHE = 'bcp-shell-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/api/')) return; // datos: siempre red (sin cache)
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
