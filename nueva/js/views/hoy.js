/* Pestaña Hoy: el día, tus cifras, lo que requiere atención y lo próximo. */
import { esc, fdate, money, addDays, dayName } from "../util.js";
import { alertas, kpisHoy, cotValidez, esUrgente, CATEGORIA } from "../calc/alertas.js";
import { expandir } from "../calc/agenda.js";
import { OCULTO, ocultarMontos } from "../priv.js";
import { abrirPin } from "./pin.js";
import { totalPorCobrar } from "../calc/dinero.js";
import { descartarSolicitud } from "./descartar.js";

const HI = 7, HF = 19;
const pos = h => { const [a, b] = h.split(":").map(Number); return Math.max(0, Math.min(1, (a + b / 60 - HI) / (HF - HI))); };
const tipoVar = t => ({ "Visita técnica": "visita", "Inicio de obra": "inicio", "Trabajo en obra": "trabajo", "Revisión de obra": "revision", "Entrega": "entrega", "Seguimiento": "seguimiento", "Compra de materiales": "compra" }[t] || "otro");
function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 9) d = "56" + d; if (d.length === 8) d = "569" + d; return d; }

function waCobro(S, M, a) {
  const o = (S.obras || []).find(x => x.id === a.id), cb = (S.cobros || []).find(x => x.id === a.id);
  const cl = (S.clientes || []).find(x => x.id === (o ? o.clienteId : cb && cb.clienteId)) || {};
  const tel = telWa(cl.telefono); if (!tel) return "";
  const x = M.porCobrarRes().find(r => r.id === a.id) || {};
  const who = String(cl.contacto || cl.nombre || "").split(/\s+/)[0];
  const txt = "Hola" + (who ? " " + who : "") + ", ¿cómo estás? Te escribe Nicolás Vergara de Drycochile. Te recuerdo el saldo pendiente de " + money(x.exig || x.monto) + " por " + String(x.quien || "").split(" · ")[0] + ". Te dejo los datos para la transferencia en la factura; si ya lo pagaste, avísame para registrarlo. ¡Gracias!";
  return "https://wa.me/" + tel + "?text=" + encodeURIComponent(txt);
}
function waCot(S, a) {
  const c = (S.cotizaciones || []).find(x => x.id === a.id) || {}, cl = (S.clientes || []).find(x => x.id === c.clienteId) || {};
  const tel = telWa(cl.telefono); if (!tel) return "";
  const who = String(cl.contacto || cl.nombre || "").split(/\s+/)[0];
  const txt = `Hola${who ? " " + who : ""}, ¿cómo estás? Te escribe Nicolás Vergara de Drycochile. ¿Pudiste revisar la cotización ${c.numero || ""}? Quedo atento a tus dudas.`;
  return "https://wa.me/" + tel + "?text=" + encodeURIComponent(txt);
}

function accion(ctx, a) {
  const S = ctx.S, M = ctx.motor;
  if (ctx.ro) return "";
  if (a.tipo === "cobroVisita") return `<span class="act acts2"><button class="btn" data-cv="Sí" data-id="${esc(a.id)}">Sí</button><button class="btn" data-cv="No" data-id="${esc(a.id)}">No</button></span>`;
  if (a.tipo === "cobro") { const u = waCobro(S, M, a); return u ? `<a class="btn act" href="${esc(u)}" target="_blank" rel="noopener">Recordar</a>` : ""; }
  if (a.tipo === "cotFria") { const u = waCot(S, a); return u ? `<a class="btn act" href="${esc(u)}" target="_blank" rel="noopener">Seguir</a>` : `<a class="btn act" href="#comercial/cotizaciones/${esc(a.id)}">Ver</a>`; }
  if (a.tipo === "obraCosto" || a.tipo === "faltaPrevisto" || a.tipo === "pedido") return `<a class="btn act" href="#obras/${esc(a.id)}">Ver</a>`;
  if (a.tipo === "solicitud") return `<span class="act actsw"><a class="btn" href="#comercial/solicitudes/${esc(a.id)}">Atender</a><button class="btn" data-descartarsol="${esc(a.id)}">Descartar</button></span>`;
  if (a.tipo === "gastoSinObra") return `<a class="btn act" href="#dinero/gastos">Revisar</a>`;
  if (a.tipo === "cotVence") { const u = waCot(S, a); return `<span class="act actsw">${u ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Seguir</a>` : ""}<button class="btn" data-cotext="${esc(a.id)}">+10 días</button><button class="btn" data-cotsr="${esc(a.id)}">Sin respuesta</button></span>`; }
  if (a.tipo === "clima") { const o = (S.obras || []).find(x => x.id === a.id) || {}; const u = "https://www.google.com/search?q=" + encodeURIComponent("pronóstico lluvia " + (o.comuna || "Santiago") + " " + fdate(o.inicio, true)); return `<span class="act actsw"><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Pronóstico</a><button class="btn" data-clima="${esc(a.id)}">Revisado</button></span>`; }
  if (a.tipo === "opciones") return `<button class="btn act" data-opc="${esc(a.id)}">Cerrar las otras</button>`;
  if (a.ruta && ["sinObra", "factura", "fijo", "flow", "cierre"].includes(a.tipo)) return `<a class="btn act" href="${esc(a.ruta)}">${a.tipo === "sinObra" ? "Crear obra" : "Ver"}</a>`;
  return "";
}

const maxG = n => n > 6 ? 1 : n > 4 ? 2 : 3;   /* con muchos tipos de aviso, menos filas por tipo: la lista sigue cabiendo en la pantalla */
const NOMBRE = { pedido: ["obra", "obras"], cotVence: ["cotización", "cotizaciones"], factura: ["factura", "facturas"], fijo: ["gasto fijo", "gastos fijos"], flow: ["comisión", "comisiones"], cierre: ["obra", "obras"], sinObra: ["proyecto", "proyectos"], clima: ["obra", "obras"], opciones: ["grupo", "grupos"], solicitud: ["solicitud", "solicitudes"], cotFria: ["cotización", "cotizaciones"], cobroVisita: ["visita", "visitas"], cobro: ["cobro", "cobros"], obraCosto: ["obra", "obras"], faltaPrevisto: ["obra", "obras"] };
/* qué avisos se ven en Hoy: por defecto solo lo urgente; se recuerda mientras la app está abierta */
const FILTROS = [["urgente", "Urgente"], ["todo", "Todo"], ["solicitudes", "Solicitudes"], ["cotizaciones", "Cotizaciones"], ["obras", "Obras"], ["cobros", "Cobros"], ["gastos", "Gastos"]];
let FILTRO = "urgente";
const verMas = (tipo, n) => `Ver ${n} ${(NOMBRE[tipo] || ["", ""])[n === 1 ? 0 : 1]} más`.replace("  ", " ");
/* Agrupa por tipo en el orden de gravedad; dentro de cada tipo, lo más importante primero. */
function grupos(A) {
  const G = [], idx = {};
  for (const a of A) { if (!(a.tipo in idx)) { idx[a.tipo] = G.length; G.push({ tipo: a.tipo, items: [] }); } G[idx[a.tipo]].items.push(a); }
  return G;
}

export function vHoy(root, ctx) {
  const S = ctx.S, M = ctx.motor, t = ctx.today;
  const hoy = expandir(S.agenda || [], t, t).map(o => o.act).filter(a => !a.hecho);
  const conHora = hoy.filter(a => a.hora).sort((a, b) => a.hora.localeCompare(b.hora));
  const sub = hoy.length ? `${hoy.length} ${hoy.length === 1 ? "actividad" : "actividades"}${conHora.length ? ", la primera a las " + conHora[0].hora : ""}` : "Sin actividades para hoy";
  const k = kpisHoy(M, t);
  const tramos = M.cobTramos(), viejo = tramos.slice(1).flatMap(x => x[1]).reduce((s, x) => s + (+x.exig || 0), 0);
  const prox30 = totalPorCobrar(M, t).d30;
  const mes = fdate(t, true).split(" de ")[1];
  const A = alertas(M, t), cuenta = { urgente: 0, todo: A.length };
  A.forEach(a => { if (esUrgente(a)) cuenta.urgente++; const c = CATEGORIA[a.tipo]; if (c) cuenta[c] = (cuenta[c] || 0) + 1; });
  const filtro = FILTRO === "urgente" || FILTRO === "todo" || cuenta[FILTRO] ? FILTRO : "urgente";
  const V = filtro === "todo" ? A : filtro === "urgente" ? A.filter(esUrgente) : A.filter(a => CATEGORIA[a.tipo] === filtro);
  const tope = n => filtro === "urgente" || filtro === "todo" ? maxG(n) : Infinity;   /* al elegir una categoría se ven todos sus avisos */
  const now = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  const prox = expandir((S.agenda || []).filter(a => !a.hecho), t, addDays(t, 7)).filter(o => o.primero || o.dia === t).slice(0, 8);

  const P = ctx.privado, $m = n => P ? OCULTO : money(n), tx = s => P ? ocultarMontos(s) : s;
  root.innerHTML = `
  <header class="dayhead">
    <h1>${esc(dayName(t)[0].toUpperCase() + dayName(t).slice(1))} ${+t.slice(8)}</h1>
    <p>${esc(sub)}</p>
    <div class="ruler" aria-label="Actividades de hoy entre las ${HI} y las ${HF} horas">
      ${conHora.map(a => `<div class="blk" style="left:${(pos(a.hora) * 100).toFixed(1)}%;width:${Math.max(9, ((a.horaFin ? pos(a.horaFin) - pos(a.hora) : 1 / (HF - HI)) * 100)).toFixed(1)}%;background:var(--t-${tipoVar(a.tipo)})" title="${esc(a.titulo)}">${esc(a.hora)}</div>`).join("")}
      <div class="now" style="left:${(pos(now) * 100).toFixed(1)}%"></div>
      <div class="ticks"></div><div class="hrs"><span>7</span><span>10</span><span>13</span><span>16</span><span>19</span></div>
    </div>
  </header>
  <div class="ledger" aria-label="Tus números">
    ${P ? `<button class="row unlock" data-unlock><span>Montos ocultos</span><b>Mostrar</b></button>` : ""}
    <div class="row main tocable" role="button" tabindex="0" data-irk="#dinero/caja"><span>Caja disponible <i class="ver">›</i></span><b class="num" id="k-caja">${$m(k.caja)}</b></div>
    <div class="row tocable" role="button" tabindex="0" data-irk="#dinero/cobros"><span>Te deben <i class="ver">›</i></span><div><b class="num" id="k-porcobrar">${$m(k.porCobrar)}</b>${viejo && !P ? `<small>${money(viejo)} con más de 30 días</small>` : ""}${prox30 && !P ? `<small id="k-prox30">y ${money(prox30)} con fecha en 30 días</small>` : ""}</div></div>
    <div class="row tocable" role="button" tabindex="0" data-irk="#dinero/caja"><span>Debes, próximos 30 días <i class="ver">›</i></span><b class="num" id="k-porpagar">${$m(k.porPagar)}</b></div>
    <div class="row tocable" role="button" tabindex="0" data-irk="#dinero/resumen"><span>Ganancia de ${esc(mes)} <i class="ver">›</i></span><b class="num" id="k-ganancia" style="color:var(${P ? "--muted" : k.gananciaMes >= 0 ? "--ok" : "--bad"})">${$m(k.gananciaMes)}</b></div>
  </div>
  ${A.length ? `<div class="sec">Atención</div>
  <div class="chips tabs" role="tablist" aria-label="Qué avisos ver">${FILTROS.filter(([k]) => k === "urgente" || k === "todo" || cuenta[k]).map(([k, n]) => `<button class="chip${k === filtro ? " on" : ""}" role="tab" aria-selected="${k === filtro}" data-fa="${k}">${n} <span class="mini">${cuenta[k] || 0}</span></button>`).join("")}</div>
  <div class="list" id="atencion">${!V.length ? `<div class="item"><div class="mark ok"></div><div class="body"><div class="t">Nada urgente</div><div class="d">Toca «Todo» o una categoría para ver los demás avisos.</div></div></div>` : ""}${grupos(V).map((g, _, GG) => g.items.map((a, i) => `<div class="item"${i >= tope(GG.length) ? ` data-g="${g.tipo}" hidden` : ""}><div class="mark ${a.nivel}"></div><div class="body"><div class="t">${esc(tx(a.titulo))}</div>${a.detalle ? `<div class="d">${esc(tx(a.detalle))}</div>` : ""}</div>${accion(ctx, a)}</div>`).join("") + (g.items.length > tope(GG.length) ? `<button class="item linkrow masrow" data-mas="${g.tipo}"><div class="body"><div class="d">${verMas(g.tipo, g.items.length - tope(GG.length))}</div></div></button>` : "")).join("")}</div>` : ""}
  <div class="sec">Próximo</div>
  <div class="list" id="proximo">${prox.length ? prox.map(({ dia, act: a }) => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="mark" style="background:var(--t-${tipoVar(a.tipo)})"></div><span class="time"${dia === t ? "" : ' style="color:var(--muted)"'}>${dia === t ? esc(a.hora || "Hoy") : esc(dayName(dia).slice(0, 3)[0].toUpperCase() + dayName(dia).slice(1, 3))}</span><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc([dia === t ? "" : fdate(dia) + (a.hora ? ", " + a.hora : ""), a.direccion].filter(Boolean).join(", "))}</div></div></a>`).join("")
    : `<div class="item"><div class="body"><div class="d">Nada agendado para los próximos 7 días.</div></div><button class="btn act" data-nueva>Agendar</button></div>`}</div>`;

  const ub = root.querySelector("[data-unlock]"); if (ub) ub.onclick = () => abrirPin(ctx);
  root.querySelectorAll("[data-irk]").forEach(r => { r.onclick = () => ctx.go(r.dataset.irk); r.onkeydown = e => { if (e.key === "Enter") ctx.go(r.dataset.irk); }; });
  root.querySelectorAll("[data-fa]").forEach(b => b.onclick = () => { FILTRO = b.dataset.fa; const y = scrollY; vHoy(root, ctx); scrollTo(0, y); });
  root.querySelectorAll("[data-mas]").forEach(b => b.onclick = () => { root.querySelectorAll(`[data-g="${b.dataset.mas}"]`).forEach(x => x.hidden = false); b.remove(); });
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  root.querySelectorAll("[data-cotext]").forEach(b => b.onclick = () => { const c = ctx.store.byId("cotizaciones", b.dataset.cotext); if (c) ctx.store.set("cotizaciones", c.id, { validez: cotValidez(c) + 10 }).then(() => ctx.toast("Validez extendida 10 días"), nog); });
  root.querySelectorAll("[data-cotsr]").forEach(b => b.onclick = () => ctx.store.set("cotizaciones", b.dataset.cotsr, { estado: "Rechazada", motivoRechazo: "Sin respuesta" }).then(() => ctx.toast("Marcada como sin respuesta"), nog));
  root.querySelectorAll("[data-clima]").forEach(b => b.onclick = () => { const o = ctx.store.byId("obras", b.dataset.clima); if (o) ctx.store.set("obras", o.id, { climaOk: o.inicio }).catch(nog); });
  root.querySelectorAll("[data-opc]").forEach(b => b.onclick = async () => { const c = ctx.store.byId("cotizaciones", b.dataset.opc); if (!c) return;
    const L = ctx.S.cotizaciones.filter(x => x.opciones === c.opciones && x.id !== c.id && (x.estado === "Enviada" || x.estado === "Borrador"));
    try { for (const x of L) await ctx.store.set("cotizaciones", x.id, { estado: "Rechazada", motivoRechazo: "Se eligió la COT " + c.numero }); ctx.toast("Opciones cerradas"); } catch { nog(); } });
  root.querySelectorAll("[data-descartarsol]").forEach(b => b.onclick = () => { const s = ctx.store.byId("solicitudes", b.dataset.descartarsol); if (s) descartarSolicitud(ctx, s); });
  root.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => ctx.store.set("agenda", b.dataset.id, { cobroVisita: b.dataset.cv }).catch(() => ctx.toast("No se pudo guardar. Revisa tu conexión.")));
  const nv = root.querySelector("[data-nueva]"); if (nv) nv.onclick = () => ctx.go("#agenda");
}
