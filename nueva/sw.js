/* DrycoChile app nueva: funciona sin señal; siempre busca la versión nueva primero. */
const C = "dn-v21";
const CORE = ["./", "index.html", "manifest.webmanifest", "css/tokens.css", "css/app.css",
  "js/shell.js", "js/router.js", "js/priv.js", "js/foto.js", "js/config.js", "js/util.js", "js/api.js", "js/store.js",
  "js/calc/motor.js", "js/calc/alertas.js", "js/calc/agenda.js",
  "js/views/hoy.js", "js/views/agenda.js", "js/views/forms.js", "js/views/otros.js", "js/views/obras.js", "js/views/pin.js", "js/calc/obras.js", "js/calc/dinero.js", "js/views/dinero.js", "js/views/comercial.js", "js/calc/comercial.js", "js/calc/sii.js", "js/views/coleccion.js", "js/sch.js", "js/calc/analisis.js", "js/views/analisis.js", "js/calc/docs.js", "js/views/cotizador.js", "js/pdf.js", "js/views/simulador.js", "js/views/biblioteca.js", "js/views/usuarios.js", "js/views/marketing.js", "js/xlsx-mini.js",
  "../icons/icon-192.png", "../icons/icon-512.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => null))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("dn-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(new Request(e.request.url, { cache: "no-cache", credentials: "same-origin" }))
    .then(r => {
      if (!r.ok) return caches.match(e.request, { ignoreSearch: true }).then(c => c || r);  /* un error no pisa la copia buena */
      const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
