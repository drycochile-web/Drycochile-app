/* DrycoChile app nueva. Generado por tools/build_sw.py: no editar a mano.
   Abre al instante desde la copia guardada en el teléfono, con o sin señal.
   Cada versión nueva se descarga completa en segundo plano y solo reemplaza a la anterior si llegó entera. */
const V = "6110b2c7ea", C = "dn-" + V;
const CORE = ["./",
  "css/app.css",
  "css/tokens.css",
  "index.html",
  "js/api.js",
  "js/calc/agenda.js",
  "js/calc/alertas.js",
  "js/calc/analisis.js",
  "js/calc/cierre.js",
  "js/calc/comercial.js",
  "js/calc/correlativo.js",
  "js/calc/costos.js",
  "js/calc/dinero.js",
  "js/calc/docs.js",
  "js/calc/edicion.js",
  "js/calc/estados.js",
  "js/calc/motor.js",
  "js/calc/obras.js",
  "js/calc/pedidos.js",
  "js/calc/previstos.js",
  "js/calc/sii.js",
  "js/config.js",
  "js/foto.js",
  "js/pdf.js",
  "js/priv.js",
  "js/router.js",
  "js/sch-ajustes.js",
  "js/sch.js",
  "js/shell.js",
  "js/store.js",
  "js/util.js",
  "js/views/agenda.js",
  "js/views/analisis.js",
  "js/views/biblioteca.js",
  "js/views/coleccion.js",
  "js/views/comercial.js",
  "js/views/cotizador.js",
  "js/views/descartar.js",
  "js/views/dinero.js",
  "js/views/estados.js",
  "js/views/forms.js",
  "js/views/hoy.js",
  "js/views/marketing.js",
  "js/views/obras.js",
  "js/views/otros.js",
  "js/views/pedidos.js",
  "js/views/pin.js",
  "js/views/previstos.js",
  "js/views/registros.js",
  "js/views/simulador.js",
  "js/views/usuarios.js",
  "js/xlsx-mini.js",
  "manifest.webmanifest"];
const EXTRA = ["../icons/icon-192.png", "../icons/icon-512.png", "../favicon.ico"];   /* si faltan, no bloquean */
const bajar = (c, u) => fetch(new Request(u, { cache: "reload", credentials: "same-origin" })).then(r => { if (!r.ok) throw new Error("no llegó " + u); return c.put(u, r); });
self.addEventListener("install", e => e.waitUntil(caches.open(C)
  .then(c => Promise.all(CORE.map(u => bajar(c, u))).then(() => Promise.all(EXTRA.map(u => bajar(c, u).catch(() => null)))))
  .then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("dn-") && x !== C).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)
    .catch(() => e.request.mode === "navigate" ? caches.open(C).then(c => c.match("index.html")) : Response.error())));
});
self.addEventListener("message", e => { if (e.data === "version" && e.source) e.source.postMessage({ dnVersion: V }); });
