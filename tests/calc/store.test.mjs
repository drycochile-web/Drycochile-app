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
  assert.equal(st.queue.length, 2); // el cambio y su registro en «cambios»
  assert.equal(st.queue[1].args[1], "cambios");
  const q = st.queue[0];
  assert.equal(q.fn, "put"); assert.deepEqual(q.args.slice(0, 3), ["T", "agenda", "a1"]); assert.equal(q.args[4], true);
  assert.equal(JSON.parse(q.args[3]).fecha, "2026-12-11");
  assert.ok(JSON.parse(storage.getItem("dn_q")).length === 2);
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

/* ---------- etapa 1: guardado real (modo prueba apagado) ---------- */
function liveStore(handler, extra = {}) {
  const storage = memStorage(); const f = fakeFetch(handler);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage, sandbox: false, tok: "T1", ...extra });
  return { st, f, storage };
}
const okPut = b => b.fn === "getAll" ? okAll(b) : { ok: true, r: "ok" };
test("la cola se envía con el token vigente", async () => {
  let down = true; const { st, f } = liveStore(b => down && b.fn !== "getAll" ? "NET" : okPut(b));
  await st.load(); await st.set("agenda", "a1", { fecha: "2026-12-11" });
  assert.equal(st.queue.length, 2); // el cambio y su registro
  st.tok = "T2"; down = false; await st.flush();
  const puts = f.calls.filter(c => c.fn === "put");
  assert.ok(puts.slice(-2).every(c => c.args[0] === "T2"));
  assert.equal(st.queue.length, 0); assert.equal(st.offline, false);
});
test("al recargar con cambios pendientes, la pantalla los muestra", async () => {
  const storage = memStorage();
  storage.setItem("dn_q", JSON.stringify([{ fn: "put", args: ["T0", "agenda", "a1", JSON.stringify({ fecha: "2026-12-20" }), true] }, { fn: "put", args: ["T0", "clientes", "c9", JSON.stringify({ nombre: "Nueva" }), false] }]));
  const st = createStore({ api: createApi({ exec: "e", fetchFn: fakeFetch(b => b.fn === "getAll" ? okAll(b) : "NET") }), storage, sandbox: false, tok: "T1" });
  await st.load();
  assert.equal(st.byId("agenda", "a1").fecha, "2026-12-20"); assert.equal(st.byId("clientes", "c9").nombre, "Nueva");
});
test("cada escritura actualiza el caché del equipo", async () => {
  const { st, storage } = liveStore(okPut); await st.load();
  await st.add("clientes", { nombre: "Caché" });
  assert.ok(JSON.parse(storage.getItem("dn_cache")).data.clientes.some(c => c.nombre === "Caché"));
});
test("si el servidor rechaza, el cambio se deshace y se informa", async () => {
  const { st } = liveStore(b => b.fn === "getAll" ? okAll(b) : { ok: false, e: "PERM" }); await st.load();
  await assert.rejects(st.add("clientes", { nombre: "X" }), /PERM/);
  assert.equal((st.state.clientes || []).length, 0);
  await assert.rejects(st.set("agenda", "a1", { fecha: "2027-01-01" }), /PERM/);
  assert.equal(st.byId("agenda", "a1").fecha, "2026-12-09");
  await assert.rejects(st.remove("agenda", "a1"), /PERM/);
  assert.ok(st.byId("agenda", "a1"));
});
test("alta y cambio quedan en el registro de cambios", async () => {
  const { st, f } = liveStore(okPut); await st.load(); // el nombre viene del usuario que devuelve la planilla
  await st.set("agenda", "a1", { fecha: "2026-12-12" });
  const logs = f.calls.filter(c => c.fn === "put" && c.args[1] === "cambios").map(c => JSON.parse(c.args[3]));
  assert.equal(logs.length, 1);
  assert.equal(logs[0].op, "edicion"); assert.equal(logs[0].c, "agenda"); assert.equal(logs[0].ref, "a1"); assert.equal(logs[0].u, "N");
  assert.equal(logs[0].nombre, "Visita"); assert.match(logs[0].det, /fecha: 2026-12-09 → 2026-12-12/);
  await st.add("clientes", { nombre: "Ana" });
  const l2 = f.calls.filter(c => c.fn === "put" && c.args[1] === "cambios").map(c => JSON.parse(c.args[3]));
  assert.equal(l2[1].op, "alta"); assert.equal(l2[1].nombre, "Ana");
});
test("sin diferencias no se registra nada", async () => {
  const { st, f } = liveStore(okPut); await st.load();
  await st.set("agenda", "a1", { fecha: "2026-12-09" });
  assert.equal(f.calls.filter(c => c.fn === "put" && c.args[1] === "cambios").length, 0);
});
test("en modo prueba no se registra ni envía nada", async () => {
  const f = fakeFetch(okPut);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: true, tok: "T" });
  await st.load(); await st.add("clientes", { nombre: "Y" });
  assert.equal(f.calls.filter(c => c.fn !== "getAll").length, 0);
});
test("fotos: sin señal se encolan y en modo prueba no se envían", async () => {
  let down = true; const { st, f } = liveStore(b => down && b.fn !== "getAll" ? "NET" : (b.fn === "saveImage" ? { ok: true, r: b.args[1] } : okPut(b)));
  await st.load();
  const ref = await st.saveImage("QUJD");
  assert.match(ref, /^img\/foto-[a-z0-9]+\.jpg$/); assert.equal(st.queue[0].fn, "saveImage");
  const sb = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: true, tok: "T" });
  const n = f.calls.length; await sb.saveImage("QUJD"); assert.equal(f.calls.length, n);
});

/* ---------- optimización ---------- */
test("actualizar sin cambios en la planilla no avisa ni reescribe la copia del equipo", async () => {
  const f = fakeFetch(okAll), storage = memStorage(); let escrituras = 0; const set = storage.setItem; storage.setItem = (k, v) => { if (k === "dn_cache") escrituras++; set(k, v); };
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage, sandbox: false, tok: "T" });
  let avisos = 0; st.on(() => avisos++);
  await st.load(); const a1 = avisos, e1 = escrituras;
  await st.load(); await st.load();
  assert.equal(avisos, a1, "sin cambios no se redibuja");
  assert.equal(escrituras, e1);
});
test("actualizar con un cambio hecho desde otro equipo sí avisa", async () => {
  let datos = DATA; const f = fakeFetch(b => b.fn === "getAll" ? { ok: true, r: JSON.stringify({ user: { nombre: "N", rol: "Administrador" }, data: datos }) } : { ok: true, r: "ok" });
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); let avisos = 0; st.on(() => avisos++);
  datos = { ...DATA, agenda: [...DATA.agenda, { id: "a2", titulo: "Otra", fecha: "2026-12-12" }] };
  await st.load();
  assert.equal(avisos, 1); assert.ok(st.byId("agenda", "a2"));
});
test("al volver la señal después de un corte, avisa aunque los datos sean los mismos", async () => {
  let down = false; const f = fakeFetch(b => down ? "NET" : okAll(b));
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); down = true; await st.load(); assert.equal(st.offline, true);
  let avisos = 0; st.on(() => avisos++); down = false; await st.load();
  assert.equal(st.offline, false); assert.equal(avisos, 1);
});
test("si no cabe la copia completa en el teléfono, guarda una sin el historial", async () => {
  const storage = memStorage(), set = storage.setItem;
  storage.setItem = (k, v) => { if (k === "dn_cache" && v.includes("historial-largo")) throw new Error("QuotaExceeded"); set(k, v); };
  const datos = { ...DATA, cambios: [{ id: "c1", det: "historial-largo" }], importaciones: [{ id: "i1", x: "historial-largo" }] };
  const f = fakeFetch(b => b.fn === "getAll" ? { ok: true, r: JSON.stringify({ user: { nombre: "N" }, data: datos }) } : { ok: true, r: "ok" });
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage, sandbox: false, tok: "T" });
  await st.load();
  const c = JSON.parse(storage.getItem("dn_cache"));
  assert.equal(c.data.agenda.length, 1); assert.deepEqual(c.data.cambios, []);
});
test("guardar con señal colgada no espera para siempre: pasa a la cola", async () => {
  let colgado = false;
  const f = (url, opt) => { const b = JSON.parse(opt.body); if (colgado && b.fn === "put") return new Promise((_, rej) => { if (opt.signal) opt.signal.addEventListener("abort", () => rej(new DOMException("abort", "AbortError"))); }); const r = okAll(b); return Promise.resolve({ ok: true, json: async () => r }); };
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f, writeTimeoutMs: 40 }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); colgado = true;
  const t = Date.now(); await Promise.race([st.set("agenda", "a1", { fecha: "2026-12-20" }), new Promise((_, rej) => setTimeout(() => rej(new Error("se quedó esperando")), 1500))]);
  assert.ok(Date.now() - t < 2000); assert.equal(st.offline, true); assert.ok(st.queue.length >= 1);
  assert.equal(st.byId("agenda", "a1").fecha, "2026-12-20");
});

/* ---------- huella del servidor: preguntar si cambió algo antes de traer todo ---------- */
function servidor({ ver = "h1", conVer = true } = {}) {
  const S = { ver, datos: DATA };
  const f = fakeFetch(b => {
    if (b.fn === "getAll") return { ok: true, r: JSON.stringify({ user: { nombre: "N", rol: "Administrador" }, data: S.datos, ...(conVer ? { ver: S.ver } : {}) }) };
    if (b.fn === "ver") return conVer ? { ok: true, r: S.ver } : { ok: false, e: "FN" };
    return { ok: true, r: "ok" };
  });
  return { S, f, n: fn => f.calls.filter(c => c.fn === fn).length };
}
test("si la huella del servidor no cambió, no vuelve a descargar todos los datos", async () => {
  const sv = servidor(), st = createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); await st.load(); await st.load();
  assert.equal(sv.n("getAll"), 1); assert.equal(sv.n("ver"), 2);
  assert.equal(st.offline, false); assert.ok(st.byId("agenda", "a1"));
});
test("si la huella cambió, trae los datos nuevos", async () => {
  const sv = servidor(), st = createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load();
  sv.S.ver = "h2"; sv.S.datos = { ...DATA, agenda: [...DATA.agenda, { id: "a9", titulo: "Nueva", fecha: "2026-12-12" }] };
  await st.load();
  assert.equal(sv.n("getAll"), 2); assert.ok(st.byId("agenda", "a9"));
  await st.load(); assert.equal(sv.n("getAll"), 2, "con la huella nueva ya guardada no vuelve a traer todo");
});
test("con un servidor sin huella sigue funcionando y no insiste en preguntarla", async () => {
  const sv = servidor({ conVer: false }), st = createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); await st.load(); await st.load();
  assert.equal(sv.n("getAll"), 3); assert.equal(sv.n("ver"), 0);
});
test("después de guardar algo, la siguiente actualización trae los datos (la huella local ya no vale)", async () => {
  const sv = servidor(), st = createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); await st.set("agenda", "a1", { fecha: "2026-12-30" });
  await st.load();
  assert.equal(sv.n("getAll"), 2); assert.equal(sv.n("ver"), 0, "no pregunta: ya sabe que cambió");
});
test("al abrir de nuevo la app, con la copia del teléfono al día, no descarga todo otra vez", async () => {
  const sv = servidor(), storage = memStorage(), nuevo = () => createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage, sandbox: false, tok: "T" });
  await nuevo().load();
  const st = nuevo(); await st.load();
  assert.equal(sv.n("getAll"), 1); assert.equal(sv.n("ver"), 1); assert.ok(st.byId("agenda", "a1")); assert.equal(st.user.nombre, "N");
});
test("si la copia del teléfono quedó sin el historial por falta de espacio, al abrir trae todo", async () => {
  const sv = servidor(), base = memStorage();
  const storage = { ...base, setItem: (k, v) => { if (/"cambios":\[\{/.test(v)) throw new Error("lleno"); base.setItem(k, v); } };
  sv.S.datos = { ...DATA, cambios: [{ id: "c1", t: 1 }] };
  const nuevo = () => createStore({ api: createApi({ exec: "e", fetchFn: sv.f }), storage, sandbox: false, tok: "T" });
  await nuevo().load();
  const st = nuevo(); await st.load();
  assert.equal(sv.n("getAll"), 2); assert.equal(st.state.cambios.length, 1);
});
test("un cambio hecho mientras se actualizaba no se pierde de la pantalla", async () => {
  let soltar; const espera = new Promise(r => { soltar = r; }); let lento = false;
  const f = fakeFetch(async b => { if (b.fn === "getAll") { if (lento) await espera; return { ok: true, r: JSON.stringify({ user: { nombre: "N" }, data: DATA }) }; } return { ok: true, r: "ok" }; });
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); lento = true;
  const p = st.load();
  await st.set("agenda", "a1", { fecha: "2026-12-31" });
  soltar(); await p;
  assert.equal(st.byId("agenda", "a1").fecha, "2026-12-31");
});
test("sin señal al preguntar la huella: queda sin señal y conserva lo que tenía", async () => {
  let down = false; const sv = servidor(); const f = (u, o) => down ? Promise.reject(new TypeError("net")) : sv.f(u, o);
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); down = true; await st.load();
  assert.equal(st.offline, true); assert.ok(st.byId("agenda", "a1"));
});
test("sesión vencida al preguntar la huella se informa como error de acceso", async () => {
  let vencida = false; const sv = servidor();
  const f = fakeFetch(b => vencida ? { ok: false, e: "AUTH" } : (b.fn === "getAll" ? { ok: true, r: JSON.stringify({ user: { nombre: "N" }, data: DATA, ver: "h1" }) } : { ok: true, r: "h1" }));
  const st = createStore({ api: createApi({ exec: "e", fetchFn: f }), storage: memStorage(), sandbox: false, tok: "T" });
  await st.load(); vencida = true;
  await assert.rejects(st.load(), /AUTH/);
});
