import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/* Carga nueva/sw.js con un navegador de mentira: caches por nombre, red controlable. */
function cargarSW({ red = async () => ({ ok: true, status: 200 }), previas = {} } = {}) {
  const H = {}, store = { ...previas }, pedidos = []; let skip = 0, claim = 0;
  const cacheDe = n => ({
    put: async (k, v) => { (store[n] = store[n] || {})[typeof k === "string" ? k : k.url] = v; },
    match: async k => { const u = typeof k === "string" ? k : k.url, c = store[n] || {}; return c[u] ?? c[Object.keys(c).find(x => u.endsWith("/" + x)) ?? ""] ?? (u.endsWith("/nueva/") ? c["./"] : undefined); },
  });
  const env = {
    self: { addEventListener: (t, f) => (H[t] = f), skipWaiting() { skip++; }, clients: { claim() { claim++; } } },
    caches: { open: async n => cacheDe(n), keys: async () => Object.keys(store), delete: async n => delete store[n] },
    fetch: async r => { pedidos.push(r); return red(r); }, Request: class { constructor(u, o) { this.url = u; Object.assign(this, o); } },
    location: { origin: "http://x" }, URL, Response: { error: () => "ERROR" },
  };
  new Function(...Object.keys(env), fs.readFileSync("nueva/sw.js", "utf8"))(...Object.values(env));
  return { H, store, pedidos, get skip() { return skip; }, get claim() { return claim; } };
}
const esperar = (H, tipo, ev = {}) => { let p; H[tipo]({ ...ev, waitUntil: x => (p = x), respondWith: x => (p = x) }); return p; };
const mia = s => Object.keys(s.store).find(n => n.startsWith("dn-"));

test("al instalar guarda la app completa, sin usar la copia del navegador, y recién entonces toma el control", async () => {
  const s = cargarSW();
  await esperar(s.H, "install");
  const c = s.store[mia(s)];
  for (const f of ["./", "index.html", "css/app.css", "js/shell.js", "js/calc/docs.js", "js/views/cotizador.js", "js/xlsx-mini.js"]) assert.ok(c[f], "falta " + f);
  assert.ok(s.pedidos.every(r => r.cache === "reload"));
  assert.equal(s.skip, 1);
});
test("si un archivo no llega, la versión nueva no se instala (la anterior sigue funcionando entera)", async () => {
  const s = cargarSW({ red: async r => (/shell\.js$/.test(r.url) ? { ok: false, status: 503 } : { ok: true, status: 200 }) });
  await assert.rejects(esperar(s.H, "install"));
  assert.equal(s.skip, 0);
});
test("abre desde la copia guardada sin ir a la red, también con parámetros en la dirección", async () => {
  const s = cargarSW(); await esperar(s.H, "install"); s.pedidos.length = 0;
  s.store[mia(s)]["js/shell.js"] = "COPIA"; s.store[mia(s)]["./"] = "INICIO";
  assert.equal(await esperar(s.H, "fetch", { request: { url: "http://x/nueva/js/shell.js", method: "GET" } }), "COPIA");
  assert.equal(await esperar(s.H, "fetch", { request: { url: "http://x/nueva/", method: "GET", mode: "navigate" } }), "INICIO");
  assert.equal(s.pedidos.length, 0);
});
test("lo que no es de la app va a la red; sin señal, una navegación abre la app guardada", async () => {
  let cae = false; const s = cargarSW({ red: async () => { if (cae) throw new Error("sin red"); return { ok: true, status: 200, de: "RED" }; } });
  await esperar(s.H, "install"); s.store[mia(s)]["index.html"] = "INDEX";
  assert.equal((await esperar(s.H, "fetch", { request: { url: "http://x/tarjeta/otra.png", method: "GET" } })).de, "RED");
  cae = true;
  assert.equal(await esperar(s.H, "fetch", { request: { url: "http://x/nueva/no-existe", method: "GET", mode: "navigate" } }), "INDEX");
  assert.equal(await esperar(s.H, "fetch", { request: { url: "http://x/tarjeta/otra.png", method: "GET" } }), "ERROR");
});
test("al activarse borra las versiones anteriores de la app y deja las fotos guardadas", async () => {
  const s = cargarSW({ previas: { "dn-v22": { a: 1 }, "dn-0000000000": { a: 1 }, "dryco-fotos": { f: 1 } } });
  await esperar(s.H, "install"); await esperar(s.H, "activate");
  assert.deepEqual(Object.keys(s.store).sort(), ["dryco-fotos", mia(s)].sort());
  assert.ok(!["dn-v22", "dn-0000000000"].includes(mia(s)));
  assert.equal(s.claim, 1);
});
test("no toca pedidos a otros sitios ni envíos de datos", () => {
  const s = cargarSW(); let llamado = false;
  s.H.fetch({ request: { url: "https://script.google.com/x", method: "POST" }, respondWith: () => (llamado = true) });
  s.H.fetch({ request: { url: "https://otro.cl/a.js", method: "GET" }, respondWith: () => (llamado = true) });
  assert.equal(llamado, false);
});
