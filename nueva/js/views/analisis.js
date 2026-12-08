/* Más → Análisis: qué servicios, comunas y orígenes dejan más ganancia, y registros duplicados para revisar. */
import { esc, money } from "../util.js";
import { OCULTO } from "../priv.js";
import { rentabilidad, duplicados } from "../calc/analisis.js";
import { abrirPin } from "./pin.js";

const DIM = [["servicio", "Servicio"], ["comuna", "Comuna"], ["origen", "Origen del cliente"]];
let dim = "servicio", todas = false;

export function vAnalisis(root, ctx) {
  const $m = n => ctx.privado ? OCULTO : money(n), pct = x => ctx.privado ? "••" : Math.round(x * 100) + " %";
  const R = rentabilidad(ctx.S, ctx.motor, { todas }), L = R[dim], D = duplicados(ctx.S);
  const fila = g => `<div class="item"><div class="body"><div class="t">${esc(g.k)}</div><div class="d">${g.n} ${g.n === 1 ? "obra" : "obras"}, neto ${$m(g.neto)}, gastos ${$m(g.gastos)}</div></div><div class="act" style="text-align:right"><b class="num">${$m(g.ganancia)}</b><br><span class="mini">margen ${pct(g.margen)}</span></div></div>`;
  const dups = (titulo, G, ruta) => G.length ? `<div class="sec">${titulo}</div><div class="list">${G.map(g => `<div class="item"><div class="body"><div class="t">${g.nombres.map(esc).join(" · ")}</div><div class="d">${g.ids.map((id, i) => `<a href="${ruta}${esc(id)}">${esc(g.nombres[i])}</a>`).join(", ")}</div></div></div>`).join("")}</div>` : "";
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Análisis</h1><p>Ganancia = neto de la obra menos sus gastos, como en Mis números.</p></div>
  ${ctx.privado ? `<div class="actgrid"><button class="btn" data-pin>Ver montos con PIN privado</button></div>` : ""}
  <div class="chips tabs" role="tablist">${DIM.map(([k, n]) => `<button class="chip${k === dim ? " on" : ""}" role="tab" aria-selected="${k === dim}" data-dim="${k}">${n}</button>`).join("")}</div>
  <div class="chips"><button class="chip${todas ? "" : " on"}" data-terminadas>Obras terminadas</button><button class="chip${todas ? " on" : ""}" data-todas>Todas las obras</button></div>
  <div data-rent data-dim-on="${dim}" data-alcance="${todas ? "todas" : "terminadas"}">
    <div class="list">${L.map(fila).join("") || `<div class="item"><div class="body"><div class="d">Aún no hay obras ${todas ? "" : "terminadas "}para comparar.</div></div></div>`}</div>
    ${R.total.n ? `<p class="meta" style="margin:10px var(--sp-4) 0">Total: ${R.total.n} ${R.total.n === 1 ? "obra" : "obras"}, ganancia ${$m(R.total.ganancia)}, margen ${pct(R.total.margen)}.</p>` : ""}
  </div>
  <div data-dups><div class="pagehead" style="margin-top:18px"><h2>Posibles duplicados</h2><p>Mismo teléfono, correo o nombre. Revísalos y deja uno solo.</p></div>
    ${dups("Clientes", D.clientes, "#comercial/clientes/")}${dups("Solicitudes", D.solicitudes, "#comercial/solicitudes/")}
    ${!D.clientes.length && !D.solicitudes.length ? `<div class="list"><div class="item"><div class="body"><div class="d">No hay duplicados.</div></div></div></div>` : ""}
  </div>`;
  root.querySelectorAll("[data-dim]").forEach(b => b.onclick = () => { dim = b.dataset.dim; vAnalisis(root, ctx); });
  root.querySelector("[data-todas]").onclick = () => { todas = true; vAnalisis(root, ctx); };
  root.querySelector("[data-terminadas]").onclick = () => { todas = false; vAnalisis(root, ctx); };
  const pin = root.querySelector("[data-pin]"); if (pin) pin.onclick = () => abrirPin(ctx);
}
