/* Pestaña Hoy: el día, tus cifras, lo que requiere atención y lo próximo. */
import { esc, fdate, money, addDays, dayName } from "../util.js";
import { alertas, kpisHoy } from "../calc/alertas.js";
import { expandir } from "../calc/agenda.js";
import { OCULTO, ocultarMontos } from "../priv.js";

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
  if (a.tipo === "cotFria") { const u = waCot(S, a); return u ? `<a class="btn act" href="${esc(u)}" target="_blank" rel="noopener">Seguir</a>` : ""; }
  if (a.tipo === "obraCosto" || a.tipo === "faltaPrevisto") return `<a class="btn act" href="../#obras">Ver</a>`;
  if (a.tipo === "gastoSinObra") return `<a class="btn act" href="../#gastos">Revisar</a>`;
  return "";
}

const MAXG = 3;
const NOMBRE = { cotFria: "cotizaciones más", cobroVisita: "visitas más", cobro: "cobros más", obraCosto: "obras más", faltaPrevisto: "obras más" };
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
  const mes = fdate(t, true).split(" de ")[1];
  const A = alertas(M, t);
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
    ${P ? `<button class="row unlock" data-unlock><span>Montos ocultos</span><b>Ver con PIN privado</b></button>` : ""}
    <div class="row main"><span>Caja disponible</span><b class="num" id="k-caja">${$m(k.caja)}</b></div>
    <div class="row"><span>Te deben</span><div><b class="num" id="k-porcobrar">${$m(k.porCobrar)}</b>${viejo && !P ? `<small>${money(viejo)} con más de 30 días</small>` : ""}</div></div>
    <div class="row"><span>Debes, próximos 30 días</span><b class="num" id="k-porpagar">${$m(k.porPagar)}</b></div>
    <div class="row"><span>Ganancia de ${esc(mes)}</span><b class="num" id="k-ganancia" style="color:var(${P ? "--muted" : k.gananciaMes >= 0 ? "--ok" : "--bad"})">${$m(k.gananciaMes)}</b></div>
  </div>
  ${A.length ? `<div class="sec">Atención</div><div class="list" id="atencion">${grupos(A).map(g => g.items.map((a, i) => `<div class="item"${i >= MAXG ? ` data-g="${g.tipo}" hidden` : ""}><div class="mark ${a.nivel}"></div><div class="body"><div class="t">${esc(tx(a.titulo))}</div>${a.detalle ? `<div class="d">${esc(tx(a.detalle))}</div>` : ""}</div>${accion(ctx, a)}</div>`).join("") + (g.items.length > MAXG ? `<button class="item linkrow masrow" data-mas="${g.tipo}"><div class="body"><div class="d">Ver ${g.items.length - MAXG} ${NOMBRE[g.tipo] || "más"}</div></div></button>` : "")).join("")}</div>` : ""}
  <div class="sec">Próximo</div>
  <div class="list" id="proximo">${prox.length ? prox.map(({ dia, act: a }) => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="mark" style="background:var(--t-${tipoVar(a.tipo)})"></div><span class="time"${dia === t ? "" : ' style="color:var(--muted)"'}>${dia === t ? esc(a.hora || "Hoy") : esc(dayName(dia).slice(0, 3)[0].toUpperCase() + dayName(dia).slice(1, 3))}</span><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc([dia === t ? "" : fdate(dia) + (a.hora ? ", " + a.hora : ""), a.direccion].filter(Boolean).join(", "))}</div></div></a>`).join("")
    : `<div class="item"><div class="body"><div class="d">Nada agendado para los próximos 7 días.</div></div><button class="btn act" data-nueva>Agendar</button></div>`}</div>`;

  const ub = root.querySelector("[data-unlock]");
  if (ub) ub.onclick = () => ctx.openSheet(`<h3>PIN privado</h3><p class="meta">El mismo PIN de «Mis números» en la app actual.</p>
    <div class="form"><div class="field full"><input name="pinpriv" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>
    <p class="err" data-err></p><button class="btn btn-pri btn-big" data-pinok>Ver montos</button></div>`, (sh, close) => {
    const go = async () => { if (await ctx.desbloquear(sh.querySelector("[name=pinpriv]").value)) { close(); ctx.redraw(); } else { sh.querySelector("[data-err]").textContent = "PIN incorrecto"; sh.querySelector("[name=pinpriv]").value = ""; } };
    sh.querySelector("[data-pinok]").onclick = go; sh.querySelector("[name=pinpriv]").onkeydown = e => { if (e.key === "Enter") go(); };
  });
  root.querySelectorAll("[data-mas]").forEach(b => b.onclick = () => { root.querySelectorAll(`[data-g="${b.dataset.mas}"]`).forEach(x => x.hidden = false); b.remove(); });
  root.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => ctx.store.set("agenda", b.dataset.id, { cobroVisita: b.dataset.cv }).catch(() => ctx.toast("No se pudo guardar. Revisa tu conexión.")));
  const nv = root.querySelector("[data-nueva]"); if (nv) nv.onclick = () => ctx.go("#agenda");
}
