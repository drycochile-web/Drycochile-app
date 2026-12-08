"""Genera nueva/sw.js: lista de archivos de la app y versión (hash de su contenido).
Uso: python3 tools/build_sw.py [--check] [--root DIR]. Con --check no escribe: falla si sw.js está desactualizado."""
import hashlib, pathlib, sys, json

def build(root):
    nv = pathlib.Path(root) / "nueva"
    files = sorted(p.relative_to(nv).as_posix() for p in nv.rglob("*") if p.is_file() and p.name != "sw.js" and "mockups" not in p.parts and p.name != "package.json" and not p.name.startswith("."))
    h = hashlib.sha1()
    for f in files: h.update(f.encode()); h.update(b"\0"); h.update((nv / f).read_bytes()); h.update(b"\0")
    core = ["./"] + files
    return TPL.replace("__V__", h.hexdigest()[:10]).replace("__CORE__", json.dumps(core, ensure_ascii=False).replace('", "', '",\n  "'))

TPL = r'''/* DrycoChile app nueva. Generado por tools/build_sw.py: no editar a mano.
   Abre al instante desde la copia guardada en el teléfono, con o sin señal.
   Cada versión nueva se descarga completa en segundo plano y solo reemplaza a la anterior si llegó entera. */
const V = "__V__", C = "dn-" + V;
const CORE = __CORE__;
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
'''

if __name__ == "__main__":
    a = sys.argv[1:]; root = a[a.index("--root") + 1] if "--root" in a else str(pathlib.Path(__file__).resolve().parents[1])
    out = build(root); dst = pathlib.Path(root) / "nueva" / "sw.js"
    if "--check" in a:
        if dst.read_text(encoding="utf-8") != out: sys.exit("nueva/sw.js está desactualizado: corre python3 tools/build_sw.py")
        print("sw.js al día")
    else:
        dst.write_text(out, encoding="utf-8"); print("sw.js generado")
