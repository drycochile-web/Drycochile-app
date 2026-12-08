/* Dinero: impuesto a la renta (Pro Pyme General), comisión de Flow y pago de gastos fijos, con las reglas de la app actual. */
import { money } from "../util.js";

/** Igual que rentaCard de la app actual: mes y acumulado del año. */
export function renta(M, m) {
  const y = m.slice(0, 4), rt = M.idpcRate(y), A = M.misAnio(y, m), r = M.misMes(m);
  const acc = A.length ? A[A.length - 1].acc : 0, ppmY = A.reduce((s, x) => s + ((x.k && x.k.ppm) || 0), 0);
  const impY = Math.max(0, Math.round(acc * rt / 100)), impM = Math.max(0, Math.round(r.gan * rt / 100));
  return { rt, gan: r.gan, impM, despues: r.gan - impM, acc, impY, ppmY, saldo: impY - ppmY, A };
}

/** Igual que la acción «Registrar comisión» de la app actual. */
export function comisionFlow(M, cobro, today) {
  const pct = M.flowRate(), total = Math.round(+cobro.monto * pct / 100 * 1.19);
  const g = { documento: "Factura", fecha: cobro.fecha || today, total, ivaManual: null, folio: null, porRecibir: "Sí", proveedor: "Flow", categoria: "Otros", obraId: cobro.obraId || null, comisionDe: cobro.id, ret: 0,
    descripcion: "Comisión de Flow por el cobro de " + money(cobro.monto) + ". Estimada al " + String(pct).replace(".", ",") + " % + IVA: ajústala con la liquidación de Flow." };
  const k = M.gastoNum(g); g.monto = k.neto; g.iva = k.iva; g.ret = k.ret;
  return g;
}

/** Gasto que registra el pago de un gasto fijo. La fecha es hoy (la app no propone otras fechas). */
export function pagoFijo(M, f, m, today) {
  const g = { fijoId: f.id, descripcion: (f.nombre || "Gasto fijo") + ", " + M.mesLabel(m, true), categoria: f.categoria || "Administración", documento: f.documento || "Factura", total: Math.round(+f.monto || 0), proveedor: f.proveedor || null, fecha: today, porRecibir: "No", ivaManual: null, obraId: null, obraOrigenId: null };
  const k = M.gastoNum(g); g.monto = k.neto; g.iva = k.iva; g.ret = k.ret;
  return g;
}

/** Meses con movimientos, del actual hacia atrás. */
export function MESES_DINERO(S, today) {
  const fs = [...(S.cobros || []), ...(S.gastos || [])].map(x => String(x.fecha || "").slice(0, 7)).filter(x => /^\d{4}-\d{2}$/.test(x));
  const ini = fs.length ? fs.sort()[0] : today.slice(0, 7), out = [];
  let [y, mo] = today.slice(0, 7).split("-").map(Number);
  while (true) { const k = `${y}-${String(mo).padStart(2, "0")}`; out.push(k); if (k <= ini || out.length > 60) break; mo--; if (!mo) { mo = 12; y--; } }
  return out;
}
