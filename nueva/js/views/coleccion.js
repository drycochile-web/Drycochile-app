/* Colecciones simples con los mismos campos de la app actual (sch.js): materiales, Acrimper, ventas, plantillas, servicios y equipo. */
import { esc, money, fold, fdate } from "../util.js";
import { leerCambio } from "../calc/estados.js";
import { SCH } from "../sch.js";
import { openForm } from "./forms.js";
import { OCULTO } from "../priv.js";

const nombre = x => x ? (x.nombre || x.titulo || (x.numero ? "COT " + x.numero : "") || x.comprador || "") : "";
const TIPO = { num: "number", tel: "tel", email: "email", date: "date", month: "month", text: "text", area: "area", money: "money", select: "select", list: "list" };

function campos(ctx, c) {
  return SCH[c].fields.map(f => {
    const g = { ...f, t: TIPO[f.t] || f.t };
    if (f.t === "ref") { g.t = "select"; g.blank = "Sin " + (SCH[f.ref] ? SCH[f.ref].one : "elegir"); g.o = (ctx.S[f.ref] || []).map(x => [x.id, nombre(x) || x.id]).sort((a, b) => String(a[1]).localeCompare(String(b[1]), "es")); }
    if (f.t === "multi") { g.o = (ctx.S[f.ref] || []).map(x => [x.id, nombre(x) || x.id]); }
    if (f.d === "today" && f.t === "date") g.d = "today";
    return g;
  });
}
function linea(ctx, c, x) {
  const P = ctx.privado, $m = n => P ? OCULTO : money(n);
  if (c === "materiales") return [x.marca, x.categoria, x.precio ? $m(x.precio) + " por " + (x.unidad || "unidad") : ""].filter(Boolean).join(", ");
  if (c === "productos") return [x.presentacion, x.precioVenta ? $m(x.precioVenta) : ""].filter(Boolean).join(", ");
  if (c === "ventas") { const p = ctx.store.byId("productos", x.productoId); return [fdate(x.fecha), p && p.nombre, x.cantidad ? x.cantidad + " u." : "", x.estado].filter(Boolean).join(", "); }
  if (c === "equipo") return [x.rol, x.telefono, x.activo === "No" ? "inactivo" : ""].filter(Boolean).join(", ");
  if (c === "servicios") return [x.titulo, x.servicio].filter(Boolean).join(", ");
  if (c === "plantillas") return [x.servicio].filter(Boolean).join(", ");
  return "";
}
const conStock = c => c === "materiales" || c === "productos";

function lista(root, ctx, c, q) {
  const s = SCH[c], L = (ctx.S[c] || []).slice().sort((a, b) => c === "ventas" ? String(b.fecha || "").localeCompare(String(a.fecha || "")) : (((+a.orden || 999) - (+b.orden || 999)) || nombre(a).localeCompare(nombre(b), "es")));
  const bajo = x => (+x.minimo || 0) > 0 && (+x.stock || 0) <= (+x.minimo || 0);
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>${esc(s.label)}</h1></div>
  <div class="mesbar"><input class="search" data-filtro type="search" placeholder="Buscar" value="${esc(q || "")}"></div>
  ${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo>+ ${esc(s.one[0].toUpperCase() + s.one.slice(1))}</button></div>`}
  <div class="list" data-col="${c}">${L.map(x => `<div class="item" data-row="${esc(x.id)}" tabindex="0" role="button"><div class="body"><div class="t">${esc(nombre(x) || "(sin nombre)")}</div><div class="d">${esc(linea(ctx, c, x))}</div></div>
    ${conStock(c) ? `<span class="act stockctl">${ctx.ro ? "" : `<button class="btn mini-btn" data-stk="-1" aria-label="Restar uno">−</button>`}<b class="num"${bajo(x) ? ' style="color:var(--bad)"' : ""}>${+x.stock || 0}</b>${ctx.ro ? "" : `<button class="btn mini-btn" data-stk="1" aria-label="Sumar uno">+</button>`}</span>` : ""}</div>`).join("") || `<div class="item"><div class="body"><div class="d">Aún no hay registros.</div></div></div>`}</div>`;
  const f = root.querySelector("[data-filtro]");
  f.oninput = () => root.querySelectorAll("[data-row]").forEach(r => { const x = ctx.store.byId(c, r.dataset.row) || {}; r.hidden = !!f.value && !fold(JSON.stringify(x)).includes(fold(f.value)); });
  if (q) f.oninput();
  const nb = root.querySelector("[data-nuevo]"); if (nb) nb.onclick = () => ficha(ctx, c, null);
  root.querySelectorAll("[data-row]").forEach(r => {
    r.onclick = e => {
      const k = e.target.closest("[data-stk]");
      if (k) { e.stopPropagation(); const x = ctx.store.byId(c, r.dataset.row); ctx.store.set(c, x.id, { stock: Math.max(0, (+x.stock || 0) + (+k.dataset.stk)) }).catch(() => ctx.toast("No se pudo guardar")); return; }
      if (!ctx.ro) ficha(ctx, c, ctx.store.byId(c, r.dataset.row));
    };
    r.onkeydown = e => { if (e.key === "Enter" && !ctx.ro) ficha(ctx, c, ctx.store.byId(c, r.dataset.row)); };
  });
}

function ficha(ctx, c, x) {
  const s = SCH[c];
  openForm(ctx, {
    titulo: x ? nombre(x) || s.label : "Nuevo " + s.one, values: x ? { ...x } : {}, fields: campos(ctx, c),
    extra: x ? `<button type="button" class="btn btn-big danger" data-borrar>Eliminar</button>` : "",
    onMount: sh => {
      if (c === "ventas") { const p = sh.querySelector("[name=productoId]"), pu = sh.querySelector("[name=precioUnit]"); if (p && pu) p.addEventListener("change", () => { const pr = ctx.store.byId("productos", p.value); if (pr && pr.precioVenta) pu.value = money(pr.precioVenta); }); }
      const b = sh.querySelector("[data-borrar]");
      if (b) b.onclick = () => ctx.openSheet(`<h3>¿Eliminar ${esc(s.one)}?</h3><p class="meta">«${esc(nombre(x))}» se eliminará de la planilla. Queda en el registro de cambios.</p><div class="row2"><button class="btn btn-big danger" data-confirmar>Eliminar</button><button class="btn btn-big" data-cancelar>Cancelar</button></div>`, (sh2, close) => {
        sh2.querySelector("[data-cancelar]").onclick = close;
        sh2.querySelector("[data-confirmar]").onclick = () => ctx.store.remove(c, x.id).then(() => { close(); ctx.toast("Eliminado"); }).catch(() => ctx.toast("No se pudo eliminar"));
      });
    },
    onSave: async out => {
      if (c === "ventas" && out.estado === "Entregada") out.estado = "Pagada";
      if (x) { await ctx.store.set(c, x.id, out); return; }
      await ctx.store.add(c, out);
      if (c === "ventas" && out.productoId) { const pr = ctx.store.byId("productos", out.productoId); if (pr) await ctx.store.set("productos", pr.id, { stock: Math.max(0, (+pr.stock || 0) - (+out.cantidad || 0)) }); }
    },
  });
}

export function vColeccion(root, ctx, c, q) { if (!SCH[c]) { root.innerHTML = `<div class="pagehead"><h1>Sección no encontrada</h1></div>`; return; } lista(root, ctx, c, q); }

export function vCambios(root, ctx) {
  /* un solo formato (mejora H): los registros antiguos se leen con la misma forma sin reescribirlos */
  const L = (ctx.S.cambios || []).map(leerCambio).filter(x => x && x.t).sort((a, b) => b.t - a.t).slice(0, 300);
  const dia = t => new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", weekday: "long", day: "numeric", month: "long" }).format(new Date(+t));
  const hora = t => new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(+t));
  const OP = { alta: "Agregó", edicion: "Cambió", baja: "Eliminó" };
  let cur = "", h = "";
  for (const x of L) { const d = dia(x.t); if (d !== cur) { h += (cur ? "</div>" : "") + `<div class="sec">${esc(d[0].toUpperCase() + d.slice(1))}</div><div class="list">`; cur = d; }
    h += `<div class="item" data-cambio><div class="body"><div class="t">${esc(OP[x.op] || x.op)} ${esc(x.nombre || x.ref || "")}</div><div class="d">${esc([hora(x.t), x.u, x.c].filter(Boolean).join(", "))}${x.det ? "<br>" + esc(x.det).replace(/ \| /g, "<br>") : ""}</div></div></div>`; }
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Registro de cambios</h1><p>Quién agregó, cambió o eliminó cada cosa.</p></div><div data-cambios>${h ? h + "</div>" : `<div class="list"><div class="item"><div class="body"><div class="d">Aún no hay cambios registrados.</div></div></div></div>`}</div>`;
}
