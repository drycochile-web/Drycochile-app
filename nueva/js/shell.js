/* Arranque de la app nueva: acceso con PIN, tema, datos, navegación, búsqueda y hojas. */
import { EXEC, SANDBOX } from "./config.js";
import { createApi } from "./api.js";
import { createStore } from "./store.js";
import { registerView, render, current, ROLES_LIMITADOS } from "./router.js";
import { today, esc, fold } from "./util.js";
import "./sch-ajustes.js";
import { makeMotor } from "./calc/motor.js";
import { vista } from "./calc/estados.js";
import { previstosPorSincronizar } from "./calc/obras.js";
import { misMesCaja, misAnioCaja, cajaHoy } from "./calc/dinero.js";
import { bloqueado, desbloquear, ocultos, setOcultos } from "./priv.js";
import { vHoy } from "./views/hoy.js";
import { vAgenda } from "./views/agenda.js";
import { openQuick } from "./views/forms.js";
import { vMas } from "./views/otros.js";
import { vObras } from "./views/obras.js";
import { vDinero } from "./views/dinero.js";
import { vComercial } from "./views/comercial.js";

const $ = s => document.querySelector(s);
const api = createApi({ exec: EXEC });
let store = null;

/* ---------- tema ---------- */
function theme() { try { return localStorage.getItem("dn_theme") || "auto" } catch { return "auto" } }
function setTheme(t) {
  try { localStorage.setItem("dn_theme", t) } catch {}
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}

/* ---------- capas: hoja inferior y aviso ---------- */
let onCloseCb = null;
function closeLayer() { $("#layer").innerHTML = ""; document.body.classList.remove("has-layer"); const f = onCloseCb; onCloseCb = null; f && f(); setTimeout(aplicarVersion, 0); }
function openSheet(html, onMount, onClose) {
  onCloseCb = null;
  const L = $("#layer");
  L.innerHTML = `<div class="dim" data-close></div><div class="sheet sheet-fixed" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  document.body.classList.add("has-layer");
  L.querySelector("[data-close]").onclick = closeLayer;
  const sh = L.querySelector(".sheet");
  onCloseCb = onClose || null;
  onMount && onMount(sh, closeLayer);
  const f = sh.querySelector("input,select,textarea,button"); f && f.focus({ preventScroll: true });
  return sh;
}
/* aviso breve; con accion = [texto, función] muestra un botón (p. ej. Deshacer) y dura más */
function toast(msg, accion) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
  const s = document.createElement("span"); s.textContent = msg; t.appendChild(s);
  if (accion) { const b = document.createElement("button"); b.type = "button"; b.dataset.deshacer = ""; b.textContent = accion[0]; b.onclick = () => { t.remove(); accion[1](); }; t.appendChild(b); t.classList.add("con-accion"); }
  document.body.appendChild(t);
  setTimeout(() => t.remove(), accion ? 8000 : 3500);
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLayer(); });

/* ---------- búsqueda global ---------- */
const BUSCA = [
  ["agenda", "Agenda", a => [a.titulo, a.direccion], a => a.titulo, a => "#agenda/a/" + a.id],
  ["clientes", "Cliente", c => [c.nombre, c.empresa, c.telefono, c.comuna], c => c.nombre, c => "#comercial/clientes/" + c.id],
  ["obras", "Obra", o => [o.nombre, o.cliente, o.direccion], o => o.nombre, o => "#obras/" + o.id],
  ["cotizaciones", "Cotización", c => [c.numero, c.cliente, c.proyecto, c.servicio], c => `COT ${c.numero || ""} ${c.cliente || ""}`, c => "#comercial/cotizaciones/" + c.id],
  ["solicitudes", "Solicitud", s => [s.nombre, s.telefono, s.comuna], s => s.nombre, s => "#comercial/solicitudes/" + s.id],
  ["gastos", "Gasto", g => [g.proveedor, g.descripcion, g.folio], g => [g.proveedor, g.descripcion].filter(Boolean).join(", "), g => "#dinero/gastos/" + String(g.fecha || "").slice(0, 7)],
];
export function buscar(S, q, limitado = false) {
  const k = fold(q).trim(); if (k.length < 2) return [];
  const out = [];
  for (const [c, tipo, campos, titulo, ruta] of BUSCA.filter(b => !limitado || b[0] === "agenda")) for (const x of S[c] || []) {
    if (campos(x).some(v => fold(v).includes(k))) out.push({ tipo, titulo: titulo(x) || "(sin nombre)", ruta: ruta(x) });
    if (out.length >= 20) return out;
  }
  return out;
}
function openSearch() {
  openSheet(`<input id="q" class="search" type="search" placeholder="Buscar cliente, obra, cotización, gasto o actividad" autocomplete="off"><div class="res list"></div>`, sh => {
    const q = sh.querySelector("#q"), res = sh.querySelector(".res");
    q.oninput = () => {
      const R = buscar(store.state, q.value, ctx().limitado);
      res.innerHTML = R.length ? R.map(r => `<a class="item linkrow" href="${esc(r.ruta)}"><div class="body"><div class="t">${esc(r.titulo)}</div><div class="d">${esc(r.tipo)}</div></div></a>`).join("")
        : (q.value.trim().length >= 2 ? `<div class="item"><div class="body"><div class="d">Sin resultados para «${esc(q.value)}»</div></div></div>` : "");
      res.querySelectorAll("a").forEach(a => a.addEventListener("click", closeLayer));
    };
  });
}

/* ---------- barras de estado ---------- */
function bars() {
  $("#sandbox").hidden = !SANDBOX;
  const pv = $("#btn-privado"), oc = ocultos();
  if (pv) { pv.setAttribute("aria-pressed", String(oc)); pv.setAttribute("aria-label", oc ? "Mostrar montos" : "Ocultar montos"); pv.title = oc ? "Mostrar montos" : "Ocultar montos"; const tl = pv.querySelector("[data-tachado]"); if (tl) tl.style.display = oc ? "" : "none"; }
  const nb = $("#netbar");
  if (store && store.offline) { nb.hidden = false; const n = store.pendientes(); nb.textContent = n ? `Sin señal: ${n} ${n === 1 ? "cambio" : "cambios"} por enviar` : "Sin señal: mostrando lo último guardado en este equipo"; }
  else nb.hidden = true;
}

/* Mis números por caja (opción A de Nicolás, 10-12-2026): ventas = pagos del mes, costos = gastos pagados en el mes.
   El cálculo original del motor (venta al terminar la obra) queda como misMesObras. */
function motorCaja(M, t) {
  const orig = M.misMes, proy = M.proyCaja;
  M.misMesObras = orig; M.misMes = m => misMesCaja(M, m, orig, t); M.misAnio = (y, h) => misAnioCaja(M, y, h, orig, t);
  M.proyCaja = () => cajaHoy(M, proy, t);   /* la caja de hoy no descuenta gastos agendados (12-12-2026) */
  return M;
}
/* ---------- contexto para las vistas ---------- */
function ctx() {
  const t = today();
  const rol = store.user && store.user.rol, ro = rol === "Solo lectura", limitado = ROLES_LIMITADOS.includes(rol);
  /* S: los datos sin anulados, gastos previstos ni actividades descartadas (mejoras B y C); raw: todo lo guardado */
  const V = vista(store.state);
  return { limitado, sandbox: SANDBOX, run: (fn, ...a) => api.run(fn, store.tok, ...a), store, S: V, raw: store.state, today: t, motor: motorCaja(makeMotor(V, { today: t }), t), go: h => (location.hash = h), openSheet, closeLayer, toast, theme, setTheme, logout,
    ro, privado: bloqueado(store.state), desbloquear: pin => desbloquear(store.state, pin), redraw: draw };
}
let diaDibujado = "";
function draw() {
  if (store && store.error) { toast(store.error); store.error = ""; }
  bars(); const c = ctx(); diaDibujado = c.today;
  $("#fab").hidden = c.ro || c.limitado;
  document.querySelectorAll(".tabbar a").forEach(a => { a.hidden = c.limitado && !["#agenda", "#mas"].includes(a.getAttribute("href")); });
  render(c);
}

/* Regla de Nicolás: el costo previsto de cada obra no terminada es el neto del anticipo. Se corrige solo cuando cambia el neto,
   el anticipo o se crea la obra. Solo el administrador escribe; cada obra se envía una vez a la vez. */
const previstoEnviando = new Set();
function previstos() {
  if (!store || !store.loaded || !store.user || store.user.rol !== "Administrador" || globalThis.__DN_SIN_PREVISTOS) return;   /* la marca solo la usan las pruebas que comparan con los valores de la app anterior */
  for (const { id, data } of previstosPorSincronizar(store.state)) {
    if (previstoEnviando.has(id)) continue;
    previstoEnviando.add(id);
    store.set("obras", id, data).catch(() => {}).finally(() => previstoEnviando.delete(id));
  }
}

/* ---------- acceso ---------- */
function logout() { try { localStorage.removeItem("dn_tok"); localStorage.removeItem("dryco_tok"); localStorage.removeItem("dn_cache"); if (globalThis.caches) caches.delete("fotos-dn1"); } catch {} location.reload(); }
async function start(tok) {
  store = createStore({ api, sandbox: SANDBOX, tok });
  window.__dn = store; window.__ctx = ctx;   /* para las pruebas */
  store.on(() => { previstos(); draw(); });
  try { await store.load(); }
  catch (e) { if (/AUTH/.test(e.message)) { logout(); return; } toast("No se pudieron cargar los datos"); }
  $("#login").hidden = true; $("#app").hidden = false;
}
function showLogin() {
  $("#app").hidden = true; $("#login").hidden = false;
  $("#login-form").onsubmit = async e => {
    e.preventDefault(); const err = $("#login-err"); err.textContent = "";
    try {
      const r = await api.login($("#pin").value.trim());
      try { localStorage.setItem("dn_tok", r.tok); localStorage.setItem("dryco_tok", r.tok); } catch {}  /* la app anterior (respaldo) queda con la misma sesión */
      await start(r.tok);
    } catch (x) { err.textContent = /NET/.test(x.message) ? "Sin conexión. Para entrar la primera vez necesitas señal." : "PIN incorrecto"; }
  };
}

/* ojo de la barra superior: oculta o muestra los montos en este equipo, sin PIN */
$("#btn-privado").onclick = () => { const v = !ocultos(); setOcultos(v); if (store) draw(); else bars(); toast(v ? "Montos ocultos" : "Montos visibles"); };
registerView("hoy", (root, c) => vHoy(root, c));
registerView("agenda", (root, c, sub) => vAgenda(root, c, sub));
registerView("obras", (root, c, sub) => vObras(root, c, sub));
registerView("dinero", (root, c, sub) => vDinero(root, c, sub));
registerView("mas", (root, c, sub) => vMas(root, c, sub));
registerView("comercial", (root, c, sub) => vComercial(root, c, sub));
/* cambiar de pantalla (también con el botón Atrás) cierra la hoja abierta */
window.addEventListener("hashchange", () => { if (!store) return; onCloseCb = null; closeLayer(); draw(); });
window.addEventListener("online", () => store && store.load().catch(() => {}));
/* como la app actual: al volver a la app y cada 90 s se trae lo nuevo (solicitudes de la web, cambios desde otro equipo) */
const refrescar = () => {
  if (!(store && store.loaded && document.visibilityState === "visible" && !document.body.classList.contains("has-layer"))) return;
  if (today() !== diaDibujado) draw();   /* la app quedó abierta de un día para otro: la pantalla pasa al día de hoy aunque no haya datos nuevos */
  store.load().catch(() => {});
};
document.addEventListener("visibilitychange", refrescar);
setInterval(refrescar, 90000);
setInterval(() => { if (store && store.queue.length && navigator.onLine !== false) store.flush().then(() => store.load()).catch(() => {}); }, 45000);
$("#btn-buscar").onclick = () => store && openSearch();
$("#fab").onclick = () => store && openQuick(ctx());
/* ---------- versión nueva ----------
   El service worker descarga la versión nueva completa en segundo plano y toma el control; ahí la app se recarga sola.
   Nunca interrumpe: con un formulario abierto, texto a medio escribir o una cotización en curso, espera a que termines. */
let hayVersion = false;
const ocupado = () => document.body.classList.contains("has-layer") || /^#comercial\/(cotizar|costos|impelast)/.test(location.hash)
  || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.id !== "pin");
function aplicarVersion() {
  if (!hayVersion || ocupado()) return;
  try { const k = "dn_recarga", t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 8000) return; sessionStorage.setItem(k, String(Date.now())); } catch {}
  location.reload();
}
if ("serviceWorker" in navigator) {
  const tenia = !!navigator.serviceWorker.controller;   /* la primera instalación no recarga */
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!tenia) return; hayVersion = true; aplicarVersion(); });
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });   /* la app instalada queda abierta días: al volver busca versión */
  }).catch(() => {});
  setInterval(aplicarVersion, 3000);
}

/* misma sesión que la app anterior: si ya entraste ahí, no se vuelve a pedir el PIN */
const tok = (() => { try { return localStorage.getItem("dn_tok") || localStorage.getItem("dryco_tok") } catch { return null } })();
if (tok) start(tok); else showLogin();
