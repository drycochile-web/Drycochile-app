import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../../nueva/js/api.js";
import { createStore } from "../../nueva/js/store.js";

function memStorage() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; }
function fakeFetch(handler) { const calls = []; const f = async (url, opt) => { const body = JSON.parse(opt.body); calls.push(body); const r = await handler(body); if (r === "NET") throw new TypeError("Failed to fetch"); return { ok: true, json: async () => r }; }; f.calls = calls; return f; }
const DATA = { agenda: [{ id: "a1", titulo: "Visita", fecha: "2026-12-09" }], obras: [] };
const okAll = b => b.fn === "getAll" ? { ok: true, r: JSON.stringify({ user: { nombre: "N", rol: "Administrador" }, data: DATA }) } : { ok: true, r: "ok" };

test("api.login devuelve tok y user", async () => {
  const f = fakeFetch(b => ({ ok: true, r: JSON.stringify({ tok: "T1", user: { nombre: "N" } }) }));
  const api = createApi({ exec: "https://x/exec", fetchFn: f });
  assert.deepEqual(await api.login("1234"), { tok: "T1", user: { nombre: "N" } });
  assert.deepEqual(f.calls[0], { fn: "login", args: ["1234"] });
});
test("api convierte la falla de red en Error NET", async () => {
  const api = createApi({ exec: "https://x/exec", fetchFn: fakeFetch(() => "NET") });
  await assert.rejects(api.getAll("T"), /NET/);
});
test("modo prueba: add no llama a put y el doc aparece en state", async () => {
  const f = fakeFetch(okAll);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: true, tok: "T" });
  await st.load();
  const id = await st.add("agenda", { titulo: "Nueva" });
  assert.ok(st.byId("agenda", id));
  await st.set("agenda", "a1", { fecha: "2026-12-10" });
  await st.remove("agenda", id);
  assert.equal(st.byId("agenda", "a1").fecha, "2026-12-10");
  assert.equal(f.calls.filter(c => c.fn !== "getAll").length, 0);
  assert.equal(st.queue.length, 0);
});
test("sin red: put encola {fn,args} y offline queda en true", async () => {
  let down = false; const f = fakeFetch(b => down ? "NET" : okAll(b));
  const storage = memStorage();
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage, sandbox: false, tok: "T" });
  await st.load(); down = true;
  await st.set("agenda", "a1", { fecha: "2026-12-11" });
  assert.equal(st.offline, true);
  assert.equal(st.queue.length, 1);
  const q = st.queue[0];
  assert.equal(q.fn, "put"); assert.deepEqual(q.args.slice(0, 3), ["T", "agenda", "a1"]); assert.equal(q.args[4], true);
  assert.equal(JSON.parse(q.args[3]).fecha, "2026-12-11");
  assert.ok(JSON.parse(storage.getItem("dn_q")).length === 1);
});
test("load sin red usa el caché dn_cache", async () => {
  const storage = memStorage();
  storage.setItem("dn_cache", JSON.stringify({ user: { nombre: "N" }, data: DATA }));
  const st = createStore({ api: createApi({ exec: "e", fetchFn: fakeFetch(() => "NET") }), storage, sandbox: true, tok: "T" });
  await st.load();
  assert.equal(st.state.agenda.length, 1);
  assert.equal(st.offline, true);
});
test("on() avisa cambios", async () => {
  const st = createStore({ api: createApi({ exec: "e", fetchFn: fakeFetch(okAll) }), storage: memStorage(), sandbox: true, tok: "T" });
  let n = 0; st.on(() => n++); await st.load(); await st.add("clientes", { nombre: "X" });
  assert.ok(n >= 2);
});

/* --- sin señal o señal débil: el caché se muestra siempre --- */
const CACHE = JSON.stringify({ user: { nombre: "N" }, data: DATA });
const never = () => new Promise(() => {});
test("con caché y endpoint colgado, load termina con el caché y marca sin señal", async () => {
  const storage = memStorage(); storage.setItem("dn_cache", CACHE);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: never }), storage, sandbox: true, tok: "T", timeoutMs: 50 });
  const t0 = Date.now(); await st.load();
  assert.ok(Date.now() - t0 < 1000); assert.equal(st.state.agenda.length, 1); assert.equal(st.offline, true);
});
test("respuesta que no es JSON (portal cautivo) conserva el caché", async () => {
  const storage = memStorage(); storage.setItem("dn_cache", CACHE);
  const f = async () => ({ ok: true, json: async () => { throw new SyntaxError("Unexpected token <"); } });
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage, sandbox: true, tok: "T" });
  await st.load(); assert.equal(st.state.agenda.length, 1); assert.equal(st.offline, true);
});
test("error del servidor que no es de acceso conserva el caché", async () => {
  const storage = memStorage(); storage.setItem("dn_cache", CACHE);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: fakeFetch(() => ({ ok: false, e: "ERR" })) }), storage, sandbox: true, tok: "T" });
  await st.load(); assert.equal(st.state.agenda.length, 1); assert.equal(st.offline, true);
});
test("error de acceso (AUTH) sí se informa", async () => {
  const storage = memStorage(); storage.setItem("dn_cache", CACHE);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: fakeFetch(() => ({ ok: false, e: "AUTH" })) }), storage, sandbox: true, tok: "T" });
  await assert.rejects(st.load(), /AUTH/);
});
test("muestra el caché antes de que responda la red", async () => {
  const storage = memStorage(); storage.setItem("dn_cache", CACHE);
  let seen = null;
  const slow = (u, o) => new Promise(r => setTimeout(() => r({ ok: true, json: async () => okAll(JSON.parse(o.body)) }), 80));
  const st = createStore({ api: createApi({ exec: "e", fetchFn: slow }), storage, sandbox: true, tok: "T" });
  st.on(s => { if (seen === null) seen = s.state.agenda ? s.state.agenda.length : -1; });
  await st.load(); assert.equal(seen, 1); assert.equal(st.offline, false);
});
