// Guarda la app en el móvil para que abra sin conexión. construir.js pone la versión: si cambia algo, el móvil se actualiza solo.
const VER = '214ab401ef', CACHE = 'pendientes-' + VER, FILES = ['./', 'index.html', 'manifest.webmanifest', 'kineo-192.png', 'kineo-512.png', 'kineo-mono.png'];
const PRIZES = {"premio-bafta.json":"84c5d3cb4a","premio-baftajuegos.json":"91321e687f","premio-berlin.json":"b48543e47a","premio-cannes.json":"f71bc9ec96","premio-donostia.json":"59bc8895b7","premio-emmy.json":"8963616c00","premio-globos.json":"df3a752c28","premio-goya.json":"94bce70a32","premio-oscar.json":"1004e76b61","premio-tga.json":"15994d9cda","premio-venecia.json":"fa93d7c83b"}, STORE = 'pendientes-premios'; // cada archivo de premios, con la huella de lo que lleva dentro: solo se vuelve a bajar el que haya cambiado
self.addEventListener('install', e => {
  const home = new URL('./', location).pathname, from = pathname => ({ condition: { urlPattern: new URLPattern({ pathname, search: '' }) }, source: { cacheName: CACHE } }); // al abrir la app, Chrome saca la página y el código de la copia sin tener que despertar antes a este programa
  try { e.addRoutes?.([from(home), from(home + 'app-' + VER + '.js')])?.catch?.(() => {}); } catch {} e.waitUntil(install());
});
async function install() {
  const c = await caches.open(CACHE); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  for (const f of ['./', 'index.html']) {
    const page = await (await c.match(f)).text(), i = page.lastIndexOf('<script id="app">'), j = page.lastIndexOf('</script>'), put = (name, text, type) => c.put(name, new Response(text, { headers: { 'Content-Type': type + '; charset=utf-8' } }));
    if (!page.includes(VER)) throw new Error('a medias'); // GitHub puede dar durante unos minutos este archivo nuevo con la página vieja: se deja para la próxima visita
    if (i < 0 || j < i) continue; await put('app-' + VER + '.js', page.slice(i + 17, j), 'text/javascript'); // el código, en su propio archivo: Chrome lo guarda ya compilado y no tiene que volver a hacerlo cada vez que abres la app
    await put(f, page.slice(0, i) + `<script src="app-${VER}.js" onerror="if(!sessionStorage.k){sessionStorage.k=1;caches.delete('${CACHE}').then(()=>location.reload())}"></script>` + page.slice(j + 9), 'text/html');
  }
  await self.skipWaiting();
}
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pendientes-') && k !== CACHE && k !== STORE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // el catálogo, siempre por la red
  const file = /premio-\w+\.json(?=$|\?)/.exec(e.request.url)?.[0]; if (file) { e.respondWith(prize(e, file)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(a => { if (a.ok) { const copy = a.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request.url.split(/[?#]/)[0], copy)).catch(() => {})); } return a; }))); // si faltara algo en la copia, se repone solo
});
async function prize(e, file) { // el guardado vale mientras sea el publicado. Si hay otro, se baja sin fiarse de copias intermedias; y sin conexión, o si se hace esperar, sirve el de antes
  const c = await caches.open(STORE), mark = PRIZES[file] || VER, kept = await c.match(file + '?' + mark); if (kept) return kept; const old = await c.match(file, { ignoreSearch: true });
  const load = async () => {
    const a = await fetch(file, { cache: 'no-cache' }); if (!a.ok) return old || a; const body = await a.arrayBuffer(), copy = () => new Response(body, { headers: { 'Content-Type': 'application/json' } });
    try { const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10), good = !PRIZES[file] || sum === mark; for (const r of await c.keys()) if (r.url.includes('/' + file)) await c.delete(r); await c.put(file + '?' + (good ? mark : 'viejo'), copy()); } catch {} // si GitHub aún daba el de antes, vale para hoy, pero la próxima vez se vuelve a pedir
    return copy();
  }, fresh = load(); e.waitUntil(fresh.catch(() => {})); return old ? Promise.race([fresh, new Promise(r => setTimeout(r, 4000, old))]).catch(() => old) : fresh;
}
