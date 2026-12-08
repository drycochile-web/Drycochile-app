/* Más → Marketing: de la búsqueda a la obra (embudo por página y por canal), origen de los clientes,
   accesos a los canales y el último resumen de resultados. Mismos cálculos que la app anterior. */
import { esc } from "../util.js";
import { makeDocs } from "../calc/docs.js";

const LINKS = [
  ["Google Ads", "Campañas, clics y conversiones", "https://ads.google.com/aw/overview?ocid=8599740147"],
  ["Google Analytics", "Visitas al sitio", "https://analytics.google.com/"],
  ["Search Console", "Posición en Google", "https://search.google.com/search-console"],
  ["Perfil de Empresa", "Publicaciones, fotos y reseñas", "https://business.google.com/"],
  ["Reseñas en Google", "Cómo te ven los clientes", "https://www.google.com/search?q=Dryco+Chile"],
  ["Instagram", "@drycochile", "https://www.instagram.com/drycochile/"],
  ["Meta Business Suite", "Facebook e Instagram", "https://business.facebook.com/"],
  ["Sitio web", "drycochile.cl", "https://drycochile.cl"],
  ["Editor del sitio", "Hostinger", "https://builder.hostinger.com/uEiGNhn6mFQHf4A9"]];
let PER = "todo";
const pc = (a, b) => b ? ` <span class="mini">(${Math.round(100 * a / b)} %)</span>` : "";

const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
function embudo(D, tit, keyFn, L) {
  const G = {};
  L.forEach(r => { const k = keyFn(r), g = G[k] = G[k] || { n: 0, con: 0, vis: 0, cot: 0, des: 0, A: [] }, x = D.solEtapas(r); g.n++; if (x.con) g.con++; if (x.vis) g.vis++; if (x.cot) g.cot++; if (x.des) g.des++; g.A = g.A.concat(x.ac); });
  const K = Object.keys(G).sort((a, b) => G[b].n - G[a].n);
  return `<div class="list" data-emb="${esc(tit)}">${K.map(k => { const g = G[k], ac = D.cotProy(g.A);
    return `<div class="item"><div class="body"><div class="t">${esc(k)}</div><div class="d">${pl(g.n, "solicitud", "solicitudes")}, ${pl(g.con, "contactada", "contactadas")}${pc(g.con, g.n)}, ${g.vis} con visita, ${pl(g.cot, "cotizada", "cotizadas")}${g.des ? `, ${pl(g.des, "descartada", "descartadas")}` : ""}</div></div><div class="act" style="text-align:right"><b class="num">${ac.n ? D.money(ac.neto) : "—"}</b><div class="mini">${pl(ac.n, "aceptada", "aceptadas")}</div></div></div>`; }).join("")}</div>`;
}
function origen(D, S) {
  const G = {};
  (S.cotizaciones || []).filter(c => c.estado !== "Borrador" && c.clienteId).forEach(c => { const k = D.canalCli(c.clienteId), g = G[k] = G[k] || { cli: {}, L: [], A: [] }; g.cli[c.clienteId] = 1; g.L.push(c); if (c.estado === "Aceptada") g.A.push(c); });
  const sumA = g => g.A.reduce((s, c) => s + (+c.neto || 0), 0);
  const K = Object.keys(G).sort((a, b) => sumA(G[b]) - sumA(G[a]) || G[b].L.length - G[a].L.length);
  if (!K.length) return "";
  return `<div class="sec">Origen de los clientes</div><div class="list">${K.map(k => { const g = G[k], pr = D.cotProy(g.L), ac = D.cotProy(g.A), dec = g.L.filter(c => c.estado === "Aceptada" || c.estado === "Rechazada").length;
    return `<div class="item"><div class="body"><div class="t">${esc(k)}</div><div class="d">${pl(Object.keys(g.cli).length, "cliente", "clientes")}, ${pl(pr.n, "proyecto cotizado", "proyectos cotizados")}, ${pl(ac.n, "aceptado", "aceptados")}${dec ? ` (${Math.round(100 * g.A.length / dec)} % de los decididos)` : ""}</div></div><b class="act num">${D.money(ac.neto)}</b></div>`; }).join("")}</div>
    <p class="mini" style="margin:var(--sp-2) var(--sp-4)">El canal sale de la solicitud del cliente o del campo «Origen» de su ficha. Para medir Google Ads, anota «Google Ads» en el canal de cada solicitud que llegue por anuncio.</p>`;
}
export function vMarketing(root, ctx) {
  const S = ctx.S, D = makeDocs({ today: ctx.today, S }), r = (S.marketing || []).find(x => x.id === "resumen");
  const lim = { "90": 90, "365": 365 }[PER], desde = lim ? new Date(new Date(ctx.today + "T12:00:00").getTime() - lim * 864e5).toISOString().slice(0, 10) : "";
  const L = (S.solicitudes || []).filter(x => !desde || (x.fecha || "") >= desde);
  const grupos = {}; ((r && r.metricas) || []).forEach(m => (grupos[m.canal] = grupos[m.canal] || []).push(m));
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Marketing</h1><p>De dónde llegan los clientes, accesos a tus canales y el último resumen de resultados.</p></div>
  <div class="sec">De la búsqueda a la obra</div>
  <div class="chips">${[["todo", "Todo"], ["365", "12 meses"], ["90", "90 días"]].map(p => `<button class="chip${PER === p[0] ? " on" : ""}" data-per="${p[0]}">${p[1]}</button>`).join("")}</div>
  <div data-embudo>${L.length ? `<p class="mini" style="margin:var(--sp-2) var(--sp-4)">Por página del sitio</p>${embudo(D, "Página", D.solPagina, L)}<p class="mini" style="margin:var(--sp-3) var(--sp-4) var(--sp-2)">Por canal</p>${embudo(D, "Canal", x => D.canalNorm([x.canal, x.origen].filter(Boolean).join(" ")), L)}
    <p class="mini" style="margin:var(--sp-2) var(--sp-4)">Cada solicitud cuenta según hasta dónde llegó. Es exacto si cada solicitud se mueve de estado y se asocia a su cliente.</p>` : `<div class="list"><div class="item"><div class="body"><div class="d">No hay solicitudes en este período.</div></div></div></div>`}</div>
  ${origen(D, S)}
  <div class="sec">Tus canales</div>
  <div class="list">${LINKS.map(l => `<a class="item linkrow" href="${esc(l[2])}" target="_blank" rel="noopener"><div class="body"><div class="t">${esc(l[0])}</div><div class="d">${esc(l[1])}</div></div><div class="act mini">Abrir</div></a>`).join("")}</div>
  <div class="sec">Último resumen de resultados</div>
  ${r && (r.metricas || []).length ? `<p class="mini" style="margin:0 var(--sp-4) var(--sp-2)">Revisado ${esc(r.actualizado || "")}${r.periodo ? ", " + esc(r.periodo) : ""}</p>
    ${Object.keys(grupos).map(g => `<div class="card pad" style="margin-bottom:var(--sp-2)"><b>${esc(g)}</b><div class="mgrid">${grupos[g].map(m => `<div><div class="mini">${esc(m.nombre)}</div><div class="kv">${esc(m.valor)}</div>${m.detalle ? `<div class="mini">${esc(m.detalle)}</div>` : ""}</div>`).join("")}</div></div>`).join("")}
    ${(r.notas || []).length ? `<div class="card pad"><b>Qué conviene hacer</b><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:6px">${r.notas.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}`
    : `<div class="card pad"><p class="d">Aún no hay un resumen. Pídele a Claude «actualiza el resumen de marketing» y aquí verás clics, costo, conversiones, visitas y reseñas, con la fecha de la revisión.</p></div>`}
  <div style="height:var(--sp-6)"></div>`;
  root.querySelectorAll("[data-per]").forEach(b => b.onclick = () => { PER = b.dataset.per; vMarketing(root, ctx); });
}
