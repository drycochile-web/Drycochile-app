/* Corregir, cerrar y eliminar lo ya registrado: cobros, gastos, obras, agenda, solicitudes, cotizaciones y clientes.
   Mismos campos (sch.js) y mismas reglas (calc/edicion.js) que la app anterior. Eliminar siempre confirma y se puede deshacer. */
import { esc, money, fdate } from "../util.js";
import { SCH } from "../sch.js";
import { openForm, mensaje } from "./forms.js";
import { abrirPin, avisoOcultos } from "./pin.js";
import { reglas, efectosObra, alEliminar, pagarCobro, reemplazadas, efectosCobro } from "../calc/edicion.js";
import { botonesEstado, enlazarEstado } from "./estados.js";
import { esAnulado, esPrevisto } from "../calc/estados.js";
import { reservarCot } from "../calc/correlativo.js";
import { puedeEnviar } from "../calc/costos.js";

const TIPO = { num: "number", tel: "tel", email: "email", date: "date", month: "month", time: "time", text: "text", area: "area", money: "money", select: "select", list: "list" };
const CON_MONTOS = { cobros: 1, gastos: 1, obras: 1, cotizaciones: 1 };
const CON_ESTADO = { cobros: 1, gastos: 1 };   /* anular / reactivar / confirmar (mejoras B y C) */
const nombre = x => x ? (x.nombre || x.titulo || (x.numero ? "COT " + x.numero : "") || x.proveedor || x.tipo || "") : "";
const NOM = { gastos: ["gasto", "o"], cobros: ["cobro", "o"], obras: ["obra", "a"], agenda: ["actividad", "a"], solicitudes: ["solicitud", "a"], cotizaciones: ["cotización", "a"], clientes: ["cliente", "o"] };
const uno = c => (NOM[c] || [SCH[c].one, "o"]);
const Mayus = t => t[0].toUpperCase() + t.slice(1);
const LARGOS = { direccion: 1, descripcion: 1, origen: 1, proxAccion: 1, fotos: 1, nombre: 1, titulo: 1 };

function campos(ctx, c, x) {
  return SCH[c].fields.map(f => {
    const g = { ...f, t: TIPO[f.t] || f.t }, v = x ? x[f.k] : undefined;
    if (f.t === "ref") {
      g.t = "select"; g.blank = "Sin " + (SCH[f.ref] ? SCH[f.ref].one : "elegir");
      g.o = (ctx.S[f.ref] || []).map(y => [y.id, nombre(y) || y.id]).sort((a, b) => String(a[1]).localeCompare(String(b[1]), "es"));
    }
    if (f.t === "multi") g.o = (ctx.S[f.ref] || []).map(y => [y.id, nombre(y) || y.id]);
    if (f.t === "select") {
      g.o = (f.o || []).slice();
      if (v != null && v !== "" && !g.o.includes(v)) g.o.unshift(v);   /* un valor que no está en la lista se conserva */
      if (f.d == null && !f.req) g.blank = "—";                        /* sin valor por defecto: se puede dejar vacío */
    }
    if (f.t === "area" || LARGOS[f.k]) g.full = 1;
    if (f.d === "today" && f.t === "date") g.d = "today";
    return g;
  });
}

/** Aplica una lista de operaciones y devuelve cómo deshacerlas. */
export async function aplicar(ctx, ops) {
  const atras = [];
  for (const op of ops) {
    const antes = op.id ? ctx.store.byId(op.c, op.id) : null;
    if (op.op === "add") { const id = await ctx.store.add(op.c, op.data); atras.unshift(() => ctx.store.remove(op.c, id)); }
    else if (op.op === "set" && antes) { const viejo = { ...antes }; await ctx.store.set(op.c, op.id, op.data); atras.unshift(() => ctx.store.set(op.c, op.id, viejo, false)); }
    else if (op.op === "remove" && antes) { const viejo = { ...antes }; await ctx.store.remove(op.c, op.id); atras.unshift(() => ctx.store.add(op.c, viejo)); }
  }
  return async () => { for (const f of atras) await f(); };
}
const deshacer = (ctx, fn) => ["Deshacer", () => fn().then(() => ctx.toast("Listo, quedó como estaba"), () => ctx.toast("No se pudo deshacer. Revisa tu conexión."))];

/** Confirma y elimina un registro (con lo que la app anterior eliminaba junto a él). El aviso permite deshacer. */
export function eliminar(ctx, c, x, { despues } = {}) {
  const [un, g] = uno(c), extra = alEliminar(ctx.motor, c, x);
  if (extra.error) { ctx.toast(extra.error); return; }
  const junto = c === "obras" && extra.length ? ` También se eliminan sus ${extra.filter(o => o.c === "cobros").length} cobros pendientes y ${extra.filter(o => o.c === "agenda").length} actividades pendientes.` : "";
  ctx.openSheet(`<h3>¿Eliminar ${esc(un)}?</h3><p class="meta">«${esc(nombre(x) || un)}» se eliminará de la planilla.${junto} Queda en el registro de cambios y puedes deshacerlo enseguida.</p>
    <div class="row2"><button class="btn btn-big danger" data-confirmar>Eliminar</button><button class="btn btn-big" data-cancelar>Cancelar</button></div>`, (sh, close) => {
    sh.querySelector("[data-cancelar]").onclick = close;
    sh.querySelector("[data-confirmar]").onclick = async () => {
      try {
        const atras = await aplicar(ctx, [...extra, { op: "remove", c, id: x.id }]);
        close(); if (despues) despues();
        ctx.toast(`${Mayus(un)} eliminad${g}`, deshacer(ctx, atras));
      } catch (e) { ctx.toast("No se pudo eliminar: " + mensaje(e)); }
    };
  });
}

/** Formulario para corregir un registro (x) o crear uno nuevo (x = null) con los campos de la app anterior. */
export function editar(ctx, c, x, { valores = {}, titulo, despuesEliminar } = {}) {
  if (x && ctx.privado && CON_MONTOS[c]) return avisoOcultos(ctx);
  /* una mano de obra (días × valor por día) se corrige con su propio formulario */
  if (x && c === "gastos" && x.categoria === "Mano de obra" && x.dias != null) return editarManoObra(ctx, x, { despuesEliminar });
  const [un, g] = uno(c);
  openForm(ctx, {
    titulo: titulo || (x ? "Editar " + un : (g === "a" ? "Nueva " : "Nuevo ") + un),
    values: x ? { ...x } : { ...valores }, fields: campos(ctx, c, x),
    extra: x ? (CON_ESTADO[c] ? botonesEstado(c, x, ctx.ro) : "") + `<button type="button" class="btn btn-big danger" data-borrar>Eliminar</button>` : "",
    onMount: (sh, close) => { if (x) { botonArriba(sh); sh.querySelectorAll("[data-borrar],[data-borrar-arriba]").forEach(b => b.onclick = () => eliminar(ctx, c, x, { despues: despuesEliminar })); if (CON_ESTADO[c]) enlazarEstado(sh, ctx, c, x, close); } },
    onSave: async (form, inicial) => {
      const r = reglas(c, form, { today: ctx.today, gastoNum: ctx.motor.gastoNum });
      if (r.error) return r.error;
      let out = r.out, id = x && x.id, aviso = "";
      if (c === "cotizaciones") {   /* pasar a «Enviada» exige costo previsto (mejora F); una que ya estaba enviada se puede seguir corrigiendo */
        const nueva = { ...(x || {}), ...out };
        if (nueva.estado === "Enviada" && (!x || x.estado !== "Enviada")) { const e = puedeEnviar(nueva); if (e) return e; }
      }
      const terminada = c === "obras" && out.estado === "Terminada" && (!x || x.estado !== "Terminada");
      if (terminada && !(out.termino || (x && x.termino))) return "Escribe la fecha de término (la entrega): desde ahí corre la garantía";
      if (c === "cotizaciones" && !x) {   /* número desde «correlativo», reservado antes de guardar (mejora A) */
        if (!ctx.sandbox) try { await ctx.store.load(); } catch (e) {}
        const rv = reservarCot(ctx.store.state, out.numero);
        out = { ...out, numero: rv.numero, id: rv.id }; aviso = rv.aviso;
        await ctx.store.set("config", "correlativo", rv.config);
      }
      if (x) {
        /* al corregir se guarda solo lo que cambió: un campo que no tocaste queda exactamente como estaba en la planilla */
        const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
        out = Object.fromEntries(Object.entries(out).filter(([k, v]) => !igual(v, x[k]) && !(k in inicial && igual(v, inicial[k]))));
        if (Object.keys(out).length) await ctx.store.set(c, x.id, out);
      } else id = await ctx.store.add(c, { ...valores, ...out });
      if (c === "obras" && (!x || Object.keys(out).length)) await aplicar(ctx, efectosObra(ctx.S, id, { ...(x || {}), ...out }, ctx.today, { terminada }));
      if (aviso) setTimeout(() => ctx.toast(aviso), 60);
      if (c === "cotizaciones") await aplicar(ctx, reemplazadas(ctx.S, id, { ...(x || {}), ...out }, ctx.today));
      if (c === "cobros") await aplicar(ctx, efectosCobro(ctx.S, { ...(x || {}), ...out, id }));
      if (c === "gastos" && !x && out.productoId && +out.cantidadProd > 0) { const p = ctx.store.byId("productos", out.productoId); if (p) await ctx.store.set("productos", p.id, { stock: (+p.stock || 0) + (+out.cantidadProd || 0) }); }
    },
  });
}

/* «Eliminar» también arriba, junto al título: en el teléfono el de abajo queda lejos, después de todo el formulario */
function botonArriba(sh) {
  const h = sh.querySelector("h3"); if (!h || sh.querySelector("[data-borrar-arriba]")) return;
  const fila = document.createElement("div"); fila.className = "sheethead";
  h.replaceWith(fila); fila.append(h);
  const b = document.createElement("button"); b.type = "button"; b.className = "btn danger"; b.dataset.borrarArriba = ""; b.textContent = "Eliminar"; fila.append(b);
}

/** Corregir una mano de obra: persona, días, valor por día, fecha y detalle; el total se recalcula. */
function editarManoObra(ctx, x, { despuesEliminar } = {}) {
  openForm(ctx, {
    titulo: "Editar mano de obra", guardar: "Guardar cambios",
    values: { proveedor: x.proveedor, dias: x.dias, valorDia: x.valorDia, fecha: x.fecha, descripcion: x.descripcion },
    fields: [
      { k: "proveedor", l: "Persona", t: "text", req: 1, full: 1 },
      { k: "dias", l: "Días", t: "number", req: 1 },
      { k: "valorDia", l: "Valor por día", t: "money", req: 1 },
      { k: "fecha", l: "Fecha de pago", t: "date", req: 1 },
      { k: "descripcion", l: "Detalle", t: "text", full: 1 },
    ],
    extra: botonesEstado("gastos", x, ctx.ro) + `<button type="button" class="btn btn-big danger" data-borrar>Eliminar</button>`,
    onMount: (sh, close) => { botonArriba(sh); sh.querySelectorAll("[data-borrar],[data-borrar-arriba]").forEach(b => b.onclick = () => eliminar(ctx, "gastos", x, { despues: despuesEliminar })); enlazarEstado(sh, ctx, "gastos", x, close); },
    onSave: async out => {
      const total = Math.round((+out.dias || 0) * (+out.valorDia || 0));
      if (!(total > 0)) return "Escribe los días y el valor por día";
      const g = { ...x, proveedor: out.proveedor, dias: +out.dias, valorDia: out.valorDia, fecha: out.fecha, descripcion: out.descripcion || `${out.dias} ${+out.dias === 1 ? "día" : "días"}`, total, documento: "Sin documento" };
      const k = ctx.motor.gastoNum(g);
      await ctx.store.set("gastos", x.id, { proveedor: g.proveedor, dias: g.dias, valorDia: g.valorDia, fecha: g.fecha, descripcion: g.descripcion, total, documento: "Sin documento", monto: k.neto, iva: k.iva, ret: k.ret });
    },
  });
}

/** Cambia un registro y deja en el aviso la opción de deshacer. */
export async function cambiar(ctx, c, id, patch, aviso) {
  const viejo = { ...ctx.store.byId(c, id) };
  await ctx.store.set(c, id, patch);
  ctx.toast(aviso, deshacer(ctx, () => ctx.store.set(c, id, viejo, false)));
}

/** Hoja de un cobro: sus datos, marcar pagado y editar. */
export function hojaCobro(ctx, x) {
  if (ctx.privado) return avisoOcultos(ctx);
  const S = ctx.S, o = (S.obras || []).find(y => y.id === x.obraId), cl = (S.clientes || []).find(y => y.id === (x.clienteId || (o && o.clienteId))), pag = x.estado === "Pagado";
  const anul = esAnulado(x);
  const fila = (l, v) => v ? `<div class="row"><span>${esc(l)}</span><b>${esc(v)}</b></div>` : "";
  ctx.openSheet(`<div data-cobrohoja><span class="pill ${anul ? "" : pag ? "ok" : "warn"}">${anul ? "Anulado" : pag ? "Pagado" : "Pendiente"}</span>
    <h3 style="margin:8px 0 2px">${esc(x.tipo || "Cobro")}, ${esc(money(x.monto))}</h3><p class="meta">${esc([o && o.nombre, cl && cl.nombre].filter(Boolean).join(" · ") || "Sin obra ni cliente")}</p>
    <div class="ledger" style="margin:12px 0">${fila(pag ? "Pagado el" : "Se espera el", fdate(pag ? x.fecha : x.vence))}${fila("Medio", x.medio)}${fila("Documento", [x.doc, x.documento].filter(Boolean).join(", "))}${x.porEmitir === "Sí" ? fila("Factura", "Por emitir") : ""}</div>
    ${x.notas ? `<details class="notas"><summary>Notas</summary><p>${esc(x.notas)}</p></details>` : ""}
    ${ctx.ro ? "" : `<div class="row2">${pag || anul ? "" : `<button class="btn btn-pri btn-big" data-pagarcobro>Marcar pagado</button>`}<button class="btn btn-big" data-editarcobro>Editar</button></div>`}${botonesEstado("cobros", x, ctx.ro)}</div>`, (sh, close) => {
    enlazarEstado(sh, ctx, "cobros", x, close);
    const e = sh.querySelector("[data-editarcobro]"); if (e) e.onclick = () => editar(ctx, "cobros", x);
    const p = sh.querySelector("[data-pagarcobro]"); if (p) p.onclick = () => {
      const medios = (SCH.cobros.fields.find(f => f.k === "medio") || {}).o || ["Transferencia"];
      openForm(ctx, { titulo: "Cobro pagado", guardar: "Marcar pagado", values: { fecha: ctx.today, medio: x.medio || "Transferencia", documento: x.documento || "" }, fields: [
        { k: "fecha", l: "Fecha del pago", t: "date", req: 1 }, { k: "medio", l: "Medio", t: "select", o: medios },
        { k: "documento", l: "N° de factura o boleta (opcional)", t: "text", full: 1 }],
        onSave: async out => { const viejo = { ...x }, pago = pagarCobro(x, out, ctx.today); await ctx.store.set("cobros", x.id, pago); await aplicar(ctx, efectosCobro(ctx.S, { ...x, ...pago })); setTimeout(() => ctx.toast("Cobro marcado como pagado", deshacer(ctx, () => ctx.store.set("cobros", x.id, viejo, false))), 50); } });
    };
  });
}
