/* Anular, reactivar y confirmar (mejoras B y C aprobadas por Nicolás el 20-12-2026).
   Anular conserva el monto, pide el motivo y lo anota en notas; se puede reactivar. Confirmar pasa un gasto previsto a real. */
import { esc, money, fdate } from "../util.js";
import { SCH } from "../sch.js";
import { openForm } from "./forms.js";
import { anular, reactivar, confirmarGasto, esAnulado, esPrevisto } from "../calc/estados.js";

const NOMBRE = { cobros: "Cobro", gastos: "Gasto", pedidos: "Pedido" };
const nog = ctx => () => ctx.toast("No se pudo guardar. Revisa tu conexión.");

/** Botones para la hoja o el formulario de un cobro, gasto o pedido. */
export function botonesEstado(c, x, ro) {
  if (ro || !x || !x.id) return "";
  const b = [];
  if (c === "gastos" && esPrevisto(x)) b.push(`<button type="button" class="btn btn-big btn-pri" data-confirmargasto>Confirmar gasto</button>`);
  b.push(esAnulado(x) ? `<button type="button" class="btn btn-big" data-reactivar>Reactivar</button>` : `<button type="button" class="btn btn-big" data-anular>Anular</button>`);
  return `<div class="row2" style="margin-top:10px">${b.join("")}</div>`;
}
/** Enlaza los botones de botonesEstado dentro de una hoja. */
export function enlazarEstado(sh, ctx, c, x, close) {
  const on = (sel, fn) => { const el = sh.querySelector(sel); if (el) el.onclick = () => { if (close) close(); fn(); }; };
  on("[data-anular]", () => formAnular(ctx, c, x));
  on("[data-reactivar]", () => reactivarReg(ctx, c, x));
  on("[data-confirmargasto]", () => formConfirmar(ctx, x));
}

export function formAnular(ctx, c, x) {
  openForm(ctx, {
    titulo: `Anular ${(NOMBRE[c] || "registro").toLowerCase()}`, guardar: "Anular",
    extra: `<p class="meta" style="margin-top:8px">Queda guardado con su monto, pero no cuenta en caja, por cobrar, contabilidad ni F29. Puedes reactivarlo cuando quieras.</p>`,
    fields: [{ k: "motivo", l: "Motivo", t: "area", req: 1, full: 1 }],
    onSave: async out => {
      const r = anular(x, out.motivo);
      if (r.error) return r.error;
      const viejo = { ...x };
      await ctx.store.set(c, x.id, r.patch);
      setTimeout(() => ctx.toast(`${NOMBRE[c] || "Registro"} anulado`, ["Deshacer", () => ctx.store.set(c, x.id, viejo, false).catch(nog(ctx))]), 60);
    },
  });
}

export function reactivarReg(ctx, c, x) {
  const p = reactivar(x); if (!p) return;
  const viejo = { ...x };
  ctx.store.set(c, x.id, p).then(() => ctx.toast(`${NOMBRE[c] || "Registro"} reactivado`, ["Deshacer", () => ctx.store.set(c, x.id, viejo, false).catch(nog(ctx))]), nog(ctx));
}

/** Confirmar un gasto previsto: fecha, monto real, documento y folio. La fecha no se propone. */
export function formConfirmar(ctx, g) {
  const docs = ((SCH.gastos.fields.find(f => f.k === "documento") || {}).o || ["Factura", "Boleta", "Boleta de honorarios", "Sin documento"]).filter(d => d !== "Saldo de otra obra" && d !== "Salida de bodega");
  openForm(ctx, {
    titulo: "Confirmar gasto", guardar: "Confirmar",
    extra: `<p class="meta" style="margin-top:8px">Previsto: ${esc(money(g.total))}${g.fechaPrevista ? ", para el " + esc(fdate(g.fechaPrevista)) : ""}. Al confirmarlo entra a caja, contabilidad y F29.</p>`,
    values: { total: g.total, documento: g.documento || "Factura", folio: g.folio || "" },
    fields: [
      { k: "fecha", l: "Fecha del pago", t: "date", req: 1 },
      { k: "total", l: "Monto real (total del documento)", t: "money", req: 1 },
      { k: "documento", l: "Documento", t: "select", o: docs },
      { k: "folio", l: "N° de documento", t: "text" },
    ],
    onSave: async out => {
      const r = confirmarGasto(g, out, ctx.motor.gastoNum);
      if (r.error) return r.error;
      const viejo = { ...g };
      await ctx.store.set("gastos", g.id, r.patch);
      setTimeout(() => ctx.toast("Gasto confirmado", ["Deshacer", () => ctx.store.set("gastos", g.id, viejo, false).catch(nog(ctx))]), 60);
    },
  });
}

/** Filas de gastos previstos (para Dinero y la ficha de la obra). */
export function filasPrevistos(L, $m, obraNom) {
  return L.map(g => `<div class="item" role="button" tabindex="0" data-gastoprev="${esc(g.id)}"><div class="mark warn"></div><div class="body"><div class="t">${esc(g.proveedor || g.categoria || "Gasto")}</div><div class="d">${esc(["Previsto", g.fechaPrevista ? "para el " + fdate(g.fechaPrevista) : "sin fecha", g.categoria, obraNom ? obraNom(g.obraId) : ""].filter(Boolean).join(", "))}</div></div><b class="act num">${$m(g.total)}</b></div>`).join("");
}
/** Filas de cobros o gastos anulados. */
export function filasAnulados(c, L, $m, quien) {
  return L.map(x => `<div class="item" role="button" tabindex="0" data-anulado="${esc(c)}/${esc(x.id)}"><div class="mark"></div><div class="body"><div class="t">${esc(quien(x))}</div><div class="d">${esc(["Anulado", x.anuladoEl ? "el " + x.anuladoEl : "", x.tipo || x.categoria].filter(Boolean).join(", "))}</div></div><b class="act num" style="text-decoration:line-through">${$m(c === "gastos" ? x.total : x.monto)}</b></div>`).join("");
}
