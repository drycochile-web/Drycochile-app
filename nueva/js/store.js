/* Datos en memoria, caché local, cola sin señal y modo prueba. */
import { uid } from "./util.js";
const CK = "dn_cache", QK = "dn_q";

export function createStore({ api, storage = globalThis.localStorage, sandbox = true, tok = null, timeoutMs = 12000 }) {
  const subs = new Set();
  const st = { state: {}, user: null, offline: false, queue: [], sandbox, tok, loaded: false };
  const emit = () => subs.forEach(fn => { try { fn(st) } catch (e) { console.error(e) } });
  const read = (k, d) => { try { return JSON.parse(storage.getItem(k)) ?? d } catch { return d } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)) } catch {} };
  st.queue = read(QK, []);
  const isNet = e => String(e && e.message) === "NET";
  const col = c => (st.state[c] = st.state[c] || []);

  st.on = fn => (subs.add(fn), () => subs.delete(fn));
  st.byId = (c, id) => col(c).find(x => x.id === id) || null;

  /* Muestra primero lo guardado en el equipo y luego actualiza desde la planilla.
     Señal débil, portal cautivo o error del servidor: se queda con el caché y avisa «sin señal». Solo AUTH se informa. */
  st.load = async () => {
    const c = read(CK, null);
    if (c && !st.loaded) { st.user = c.user; st.state = c.data || {}; st.loaded = true; emit(); }
    let timer;
    const limite = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("NET")), timeoutMs); });
    try {
      const r = await Promise.race([api.getAll(st.tok), limite]);
      st.user = r.user; st.state = r.data || {}; st.offline = false;
      write(CK, { user: r.user, data: st.state });
      if (!sandbox && st.queue.length) await st.flush();
    } catch (e) {
      if (/AUTH/.test(String(e && e.message))) throw e;
      st.offline = true;
    } finally { clearTimeout(timer); }
    st.loaded = true; emit();
  };

  async function send(fn, args) {
    if (sandbox) return;
    try { await api.run(fn, ...args); }
    catch (e) {
      if (!isNet(e)) throw e;
      st.queue.push({ fn, args }); write(QK, st.queue); st.offline = true;
    }
  }
  st.flush = async () => {
    while (st.queue.length) {
      const it = st.queue[0];
      try { await api.run(it.fn, ...it.args); } catch (e) { if (isNet(e)) { st.offline = true; return; } }
      st.queue.shift(); write(QK, st.queue);
    }
    st.offline = false;
  };

  st.add = async (c, data) => {
    const id = data.id || uid(), now = Date.now();
    const doc = { ...data, id, creado: data.creado ?? now, actualizado: now };
    col(c).push(doc); emit();
    const { id: _i, ...body } = doc;
    await send("put", [st.tok, c, id, JSON.stringify(body), false]);
    return id;
  };
  st.set = async (c, id, data, merge = true) => {
    const L = col(c), i = L.findIndex(x => x.id === id), now = Date.now();
    const doc = merge && i >= 0 ? { ...L[i], ...data, id, actualizado: now } : { ...data, id, actualizado: now };
    if (i >= 0) L[i] = doc; else L.push(doc);
    emit();
    const body = merge ? { ...data, actualizado: now } : (({ id: _i, ...b }) => b)(doc);
    await send("put", [st.tok, c, id, JSON.stringify(body), merge]);
  };
  st.remove = async (c, id) => {
    st.state[c] = col(c).filter(x => x.id !== id); emit();
    await send("del", [st.tok, c, id]);
  };
  return st;
}
