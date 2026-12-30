// Guarda la app en el móvil para que abra sin conexión. construir.js pone la versión: si cambia algo, el móvil se actualiza solo.
const VER = '73bb2f512a', CACHE = 'pendientes-' + VER, FILES = ['./', 'index.html', 'manifest.webmanifest', 'kineo-192.png', 'kineo-512.png', 'kineo-mono.png', 'top.json'];
const PRIZES = {"premio-bafta.json":"84c5d3cb4a","premio-baftajuegos.json":"91321e687f","premio-berlin.json":"b48543e47a","premio-cannes.json":"f71bc9ec96","premio-donostia.json":"59bc8895b7","premio-emmy.json":"8963616c00","premio-globos.json":"df3a752c28","premio-goya.json":"94bce70a32","premio-oscar.json":"1004e76b61","premio-tga.json":"15994d9cda","premio-venecia.json":"fa93d7c83b","trofeos-1.json":"5e7283fcfa","trofeos-10.json":"52d32036cc","trofeos-11.json":"ed0d5d8071","trofeos-2.json":"fdfa085e86","trofeos-3.json":"e74a6cf245","trofeos-4.json":"e3e76907aa","trofeos-5.json":"8e69c40c9e","trofeos-6.json":"ac13644974","trofeos-7.json":"3b1547c2ab","trofeos-8.json":"9dde1b1a79","trofeos-9.json":"b1243705bd","trofeos.json":"1440e467ab"}, STORE = 'pendientes-premios'; // cada archivo de premios y de trofeos, con la huella de lo que lleva dentro: solo se vuelve a bajar el que haya cambiado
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
  const file = /(?:premio-\w+|trofeos(?:-\d+)?)\.json(?=$|\?)/.exec(e.request.url)?.[0]; if (file) { e.respondWith(prize(e, file)); return; }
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
/* Avisos de estrenos: sin red y como mucho uno al día. La página deja en «agenda» qué sale y cuándo; aquí se apunta en «avisado» lo ya dicho */
self.addEventListener('periodicsync', e => { if (e.tag === 'estrenos') e.waitUntil(remind()); });
async function remind() {
  const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), open = indexedDB.open('pendientes'); open.onupgradeneeded = () => open.transaction.abort(); // si aún no hay almacén, no se crea uno vacío
  const db = await ask(open); db.onversionchange = () => db.close();
  try {
    const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }, today = day(0), row = (name, key) => ask(db.transaction(name).objectStore(name).get(key)), told = (await row('kv', 'avisado'))?.value || { keys: [] }; if (told.day === today) return;
    const due = ((await row('kv', 'agenda'))?.value || []).filter(r => r.day <= today && r.day >= day(3) && !told.keys.includes(r.key)), now = due.filter(r => r.day === today), l = now.length ? now : due, [a] = l; if (!a) return; // si un día Chrome no nos despierta, lo de ese día se dice al siguiente
    const blob = a.ref && (await row('covers', a.ref).catch(() => null))?.blob, icon = blob && await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(); f.readAsDataURL(blob); }), hour = new Date().getHours();
    await self.registration.showNotification(`${now.length ? 'Hoy' : 'Ya ha salido'}: ${a.name}${l.length > 1 ? ` y ${l.length - 1} más` : ''}`, { body: l.length > 1 ? l.slice(1, 5).map(r => r.name).join(', ') : a.where, icon: icon || 'kineo-192.png', badge: 'kineo-mono.png', lang: 'es', tag: 'estrenos', renotify: true, silent: hour < 8 || hour > 22, data: l.length > 1 ? 'agenda' : a.path }); // de noche, sin ruido
    await ask(db.transaction('kv', 'readwrite').objectStore('kv').put({ key: 'avisado', value: { day: today, keys: [...told.keys, ...due.map(r => r.key)].slice(-300) } }));
  } finally { db.close(); }
}
self.addEventListener('notificationclick', e => { // si la app ya está abierta, esa misma
  const to = e.notification.data || 'agenda'; e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ([w]) => { if (!w) return self.clients.openWindow('./#/' + to); w.postMessage({ abrir: to }); await w.focus().catch(() => {}); }));
});
