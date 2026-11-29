// Service worker único (alcance: raíz del repositorio) — precarga TODA la app para jugar sin conexión
const V = 'wotr-v3', B = new URL('./', self.location).href;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(V);
  let list = []; try { list = await (await fetch(B + 'app/files.json', { cache: 'no-cache' })).json(); } catch (_) {}
  const urls = [B, B + 'index.html', B + 'app/', B + 'app/index.html'].concat(list.map((f) => B + 'app/' + f));
  let done = 0; const say = async (m) => { for (const cl of await self.clients.matchAll({ includeUncontrolled: true })) cl.postMessage(m); };
  const q = urls.slice(); const worker = async () => { while (q.length) { const u = q.shift(); try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await c.put(u, r); } catch (_) {} done++; if (done % 20 === 0) say({ offline: 'progress', done, total: urls.length }); } };
  await Promise.all([worker(), worker(), worker(), worker()]); say({ offline: 'ready', done, total: urls.length });
  self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const c = await caches.open(V); const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok && e.request.url.startsWith(B)) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net; if (r) return r;
    if (e.request.mode === 'navigate') return (await c.match(B + 'app/')) || Response.error();
    return Response.error();
  })());
});
