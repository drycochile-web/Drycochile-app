import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function cargarSW(respuesta) {
  const H = {}, puts = [];
  const cache = { put: (k, v) => { puts.push(v); return Promise.resolve(); }, add: () => Promise.resolve(), match: () => Promise.resolve(null) };
  const env = {
    self: { addEventListener: (t, f) => (H[t] = f), skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true, match: async () => "CACHED" },
    fetch: async () => respuesta, Request: class { constructor(u) { this.url = u; } }, location: { origin: "http://x" }, URL,
  };
  new Function(...Object.keys(env), fs.readFileSync("nueva/sw.js", "utf8"))(...Object.values(env));
  return { H, puts };
}
async function pedir(H) {
  let p; H.fetch({ request: { url: "http://x/nueva/js/shell.js", method: "GET" }, respondWith: x => (p = x) });
  const r = await p; await new Promise(s => setTimeout(s, 10)); return r;
}
test("el service worker no guarda respuestas de error (404/500)", async () => {
  const res = { ok: false, status: 404, clone() { return this; } };
  const { H, puts } = cargarSW(res);
  const r = await pedir(H);
  assert.equal(puts.length, 0);
  assert.equal(r, "CACHED");
});
test("el service worker guarda las respuestas correctas", async () => {
  const res = { ok: true, status: 200, clone() { return this; } };
  const { H, puts } = cargarSW(res);
  await pedir(H);
  assert.equal(puts.length, 1);
});
