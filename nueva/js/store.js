/* Datos de la app: en memoria, copia en el equipo, cola sin señal, registro de cambios y modo prueba.
   Guarda igual que la app actual: mismas colecciones, misma cola {fn,args} y mismo registro «cambios». */
import { uid } from "./util.js";
const CK = "dn_cache", QK = "dn_q";
const SIN_REGISTRO = { cambios: 1, importaciones: 1 };

/* mismo formato de valores y nombre que la app actual (svC, nomC) */
function svC(v) { if (v == null || v === "") return "—"; let x = typeof v === "object" ? JSON.stringify(v) : String(v); x = x.replace(/\s+/g, " "); return x.length > 70 ? x.slice(0, 67) + "…" : x; }
function nomC(o) { if (!o) return ""; const n = o.nombre || o.titulo || (o.numero ? "COT " + o.numero : "") || o.proveedor || o.descripcion || o.tipo || o.mes || ""; return String(n).split("\n")[0].slice(0, 90); }
const igual = (a, b) => JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b);

export function createStore({ api, storage = globalThis.localStorage, sandbox = true, tok = null, timeoutMs = 12000, user = null }) {
  const subs = new Set();
  const st = { state: {}, user, offline: false, queue: [], sandbox, tok, loaded: false, error: "", ver: null };
  const emit = () => subs.forEach(fn => { try { fn(st) } catch (e) { console.error(e) } });
  const read = (k, d) => { try { return JSON.parse(storage.getItem(k)) ?? d } catch { return d } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); return true } catch { return false } };
  const isNet = e => String(e && e.message) === "NET";
  const col = c => (st.state[c] = st.state[c] || []);
  /* copia en el equipo; si no cabe entera, va sin el historial (registro de cambios e importaciones), que no se necesita sin señal */
  /* «ver» es la huella de la planilla con la que coincide esta copia; la copia recortada no la lleva, para que al abrir se traiga todo */
  const cache = () => write(CK, { user: st.user, data: st.state, ver: st.ver }) || write(CK, { user: st.user, data: { ...st.state, cambios: [], importaciones: [] } });
  const huella = () => JSON.stringify([st.user, st.state]);
  st.queue = read(QK, []);

  st.on = fn => (subs.add(fn), () => subs.delete(fn));
  st.byId = (c, id) => col(c).find(x => x.id === id) || null;

  /* aplica en pantalla lo que sigue en la cola (cambios hechos sin señal) */
  function reaplicar() {
    for (const it of st.queue) {
      const [, c, id, json, merge] = it.args || [];
      if (it.fn === "put" && c) {
        let d = {}; try { d = JSON.parse(json) } catch {}
        const L = col(c), i = L.findIndex(x => x.id === id);
        const doc = merge && i >= 0 ? { ...L[i], ...d, id } : { ...d, id };
        if (i >= 0) L[i] = doc; else L.push(doc);
      } else if (it.fn === "del" && c) st.state[c] = col(c).filter(x => x.id !== id);
    }
  }

  /* Antes de traer todo pregunta al servidor la huella de la planilla: si es la misma de la copia que ya tiene, no descarga nada.
     Un servidor que no la ofrece responde FN: se trae todo, como siempre, y no se vuelve a preguntar. */
  let cambiosLocales = 0, sinHuella = false;
  const toco = () => { cambiosLocales++; st.ver = null; };
  async function traer() {
    if (st.ver && !sinHuella && api.ver) {
      let v = null;
      try { v = await api.ver(st.tok); }
      catch (e) { if (!/^(FN|ERR)$/.test(String(e && e.message))) throw e; sinHuella = true; }
      if (v && v === st.ver) return null;
    }
    return api.getAll(st.tok);
  }

  /* Muestra primero lo guardado en el equipo y luego actualiza desde la planilla.
     Señal débil, portal cautivo o error del servidor: se queda con el caché y avisa «sin señal». Solo AUTH se informa. */
  st.load = async () => {
    const c = read(CK, null);
    if (c && !st.loaded) { st.user = c.user; st.state = c.data || {}; st.ver = c.ver || null; reaplicar(); st.loaded = true; emit(); }
    let timer;
    const limite = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("NET")), timeoutMs); });
    /* si ya había datos en pantalla y nada cambió (ni la señal), no se avisa: la pantalla no se redibuja cada 90 s */
    const antes = st.loaded ? huella() : null, sinSenal = st.offline, verAntes = st.ver;
    try {
      if (!sandbox && st.queue.length) await st.flush();
      const n = cambiosLocales, r = await Promise.race([traer(), limite]);
      /* si se guardó algo mientras llegaba la respuesta, lo recibido ya es viejo: queda lo de la pantalla y se trae de nuevo en la próxima */
      if (r && n === cambiosLocales) { st.user = r.user; st.state = r.data || {}; st.ver = r.ver || null; reaplicar(); }
      st.offline = !sandbox && st.queue.length > 0;  /* quedan cambios por enviar: la barra sigue hasta que salgan */
      if (antes === null || antes !== huella() || verAntes !== st.ver) cache();
      if (st.offline) st.flush().catch(() => {});
    } catch (e) {
      if (/AUTH/.test(String(e && e.message))) throw e;
      st.offline = true;
    } finally { clearTimeout(timer); }
    st.loaded = true;
    if (antes === null || sinSenal !== st.offline || antes !== huella()) emit();
  };

  /* Envía una operación. Sin señal: a la cola. Otro error: se informa a quien llamó. */
  async function send(fn, args) {
    if (sandbox) return;
    try { await api.run(fn, ...args); }
    catch (e) {
      if (!isNet(e)) throw e;
      st.queue.push({ fn, args });
      if (!write(QK, st.queue)) { st.queue.pop(); throw new Error("Sin señal y sin espacio en el teléfono para guardar el cambio"); }
      st.offline = true; emit();
    }
  }
  /* cambios del usuario que esperan señal (sin contar su registro) */
  st.pendientes = () => st.queue.filter(it => !(it.fn === "put" && it.args && it.args[1] === "cambios")).length;
  let enviando = false;
  st.flush = async () => {
    if (sandbox || enviando || !st.queue.length) return;
    enviando = true;
    try {
      while (st.queue.length) {
        const it = st.queue[0], args = it.args.slice(); args[0] = st.tok;  /* token vigente, como la app actual */
        try { await api.run(it.fn, ...args); }
        catch (e) {
          if (isNet(e)) { st.offline = true; return; }
          st.error = "Un cambio guardado sin señal no se pudo enviar: " + (e.message || e);
          console.warn("cambio descartado", e);
        }
        st.queue.shift(); write(QK, st.queue);
      }
      st.offline = false;
    } finally { enviando = false; emit(); }
  };

  /* registro de cambios con quién, cuándo y qué cambió: {t, u, op: alta | edicion | baja, c, ref, nombre, det} (formato único, mejora H) */
  function registro(c, id, op, nuevo, viejo, merge) {
    if (sandbox || SIN_REGISTRO[c]) return null;
    const det = [];
    if (op !== "baja" && nuevo) {
      for (const k of Object.keys(nuevo)) {
        if (k === "actualizado" || k === "creado" || k === "id") continue;
        const a = viejo ? viejo[k] : undefined, b = nuevo[k];
        if (igual(a, b)) continue;
        det.push(k + ": " + (viejo ? svC(a) + " → " : "") + svC(b));
      }
      if (viejo && !det.length) return null;
    }
    const e = { t: Date.now(), u: st.user ? st.user.nombre || "" : "", op, c, ref: id, nombre: nomC(nuevo && !merge ? nuevo : { ...(viejo || {}), ...(nuevo || {}) }), det: det.slice(0, 14).join(" | ").slice(0, 1200) };
    return { id: "cm" + uid(), e };
  }
  async function conRegistro(fn, args, log) {
    await send(fn, args);
    if (log) { col("cambios").push({ id: log.id, ...log.e }); await send("put", [st.tok, "cambios", log.id, JSON.stringify(log.e), false]).catch(() => {}); }
  }

  st.add = async (c, data) => {
    const id = data.id || uid(), now = Date.now();
    const doc = { ...data, id, creado: data.creado ?? now, actualizado: now };
    toco(); col(c).push(doc); cache(); emit();
    const { id: _i, ...body } = doc;
    try { await conRegistro("put", [st.tok, c, id, JSON.stringify(body), false], registro(c, id, "alta", body, null)); }
    catch (e) { st.state[c] = col(c).filter(x => x.id !== id); cache(); emit(); throw e; }
    cache(); return id;
  };
  st.set = async (c, id, data, merge = true) => {
    const L = col(c), i = L.findIndex(x => x.id === id), now = Date.now(), viejo = i >= 0 ? { ...L[i] } : null;
    const doc = merge && i >= 0 ? { ...L[i], ...data, id, actualizado: now } : { ...data, id, actualizado: now };
    if (i >= 0) L[i] = doc; else L.push(doc);
    toco(); cache(); emit();
    const body = merge ? { ...data, actualizado: now } : (({ id: _i, ...b }) => b)(doc);
    try { await conRegistro("put", [st.tok, c, id, JSON.stringify(body), merge], registro(c, id, viejo ? "edicion" : "alta", merge ? data : body, viejo, merge)); }
    catch (e) { const L2 = col(c), j = L2.findIndex(x => x.id === id); if (viejo) { if (j >= 0) L2[j] = viejo; else L2.push(viejo); } else if (j >= 0) L2.splice(j, 1); cache(); emit(); throw e; }
    cache();
  };
  st.remove = async (c, id) => {
    const viejo = st.byId(c, id);
    toco(); st.state[c] = col(c).filter(x => x.id !== id); cache(); emit();
    try { await conRegistro("del", [st.tok, c, id], viejo ? registro(c, id, "baja", null, viejo) : null); }
    catch (e) { if (viejo) col(c).push(viejo); cache(); emit(); throw e; }
    cache();
  };

  /* fotos: el documento guarda «img/<nombre>», igual que la app actual; las vistas piden la imagen con img() */
  const imgs = {};
  st.img = path => {
    if (!path) return Promise.resolve("");
    if (imgs[path]) return imgs[path];
    /* cada foto se trae una sola vez: queda guardada en el teléfono (también sirve sin señal) */
    const name = String(path).split("/").pop(), clave = "/__foto/" + encodeURIComponent(name);
    return (imgs[path] = (async () => {
      let c = null;
      try { c = globalThis.caches ? await caches.open("fotos-dn1") : null; const hit = c && await c.match(clave); if (hit) return await hit.text(); } catch { c = null; }
      const b = await api.img(st.tok, name), u = b ? "data:image/jpeg;base64," + b : "";
      if (u && c) c.put(clave, new Response(u)).catch(() => {});
      return u;
    })().catch(() => { delete imgs[path]; return ""; }));
  };
  st.saveImage = async b64 => {
    const name = "foto-" + uid() + ".jpg";
    imgs["img/" + name] = Promise.resolve("data:image/jpeg;base64," + b64);
    if (sandbox) return "img/" + name;
    try { const n = await api.saveImage(st.tok, name, b64); return "img/" + (n || name); }
    catch (e) {
      if (!isNet(e)) throw e;
      st.queue.push({ fn: "saveImage", args: [st.tok, name, b64] });
      if (!write(QK, st.queue)) { st.queue.pop(); throw new Error("Sin señal y sin espacio en el teléfono para guardar la foto"); }
      st.offline = true; emit(); return "img/" + name;
    }
  };
  return st;
}
