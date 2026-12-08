/* DrycoChile app: funciona como app instalada; siempre busca la versión nueva primero */
const C = "dryco-v85", RAIZ = new URL("./", location).pathname;
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"]))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("dryco-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  /* El ícono instalado abre la raíz sin sección: pasa directo a la app nueva, sin esperar al servidor (también sin señal).
     Con una sección (#panel, etc.) abre esta app de respaldo, como siempre. */
  if (e.request.mode === "navigate" && !u.search && (u.pathname === RAIZ || u.pathname === RAIZ + "index.html")) {
    e.respondWith(new Response('<!doctype html><meta charset="utf-8"><title>DrycoChile</title><script>location.replace(location.hash.replace(/^#\\/?/,"")?"./?anterior"+location.hash:"./nueva/")</script>', { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    return;
  }
  e.respondWith(fetch(new Request(e.request.url, { cache: "no-cache", credentials: "same-origin" })).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("./"))));
});
