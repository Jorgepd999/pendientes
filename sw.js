// Guarda la app en el móvil para que abra sin conexión. construir.js pone la versión: si cambia algo, el móvil se actualiza solo.
const VER = 'f20b99e20d', CACHE = 'pendientes-' + VER, FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mono.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  for (const f of ['./', 'index.html']) if (!(await (await c.match(f)).text()).includes(VER)) throw new Error('a medias'); // GitHub puede dar durante unos minutos este archivo nuevo con la página vieja: se deja para la próxima visita
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pendientes-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // el catálogo, siempre por la red
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(a => { if (a.ok) { const copy = a.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request.url.split(/[?#]/)[0], copy)).catch(() => {})); } return a; }))); // si faltara algo en la copia, se repone solo
});
