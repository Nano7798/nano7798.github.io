// IndoorIRT: funciona sin internet una vez cargada.
// Cambiá VERSION cada vez que subas una versión nueva de index.html.
const VERSION = 'ergo-1.54';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache:'no-store' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // la página: primero la red (para tomar actualizaciones), si no hay internet, la copia guardada
    // solo la página de la app se guarda como copia (antes cualquier otra página del sitio, como historial.html, la pisaba)
    const p = new URL(req.url).pathname, esApp = p === new URL('./', self.registration.scope).pathname || p.endsWith('/index.html');
    e.respondWith(fetch(req.url, { cache:'no-store' }).then(r => { if (esApp && r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); } return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
