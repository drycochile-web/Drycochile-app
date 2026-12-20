/* Mejora F (20-12-2026): costo real de la obra y costo previsto de las cotizaciones.
   «costoPrevisto» de la obra sigue como hoy (neto total del anticipo). «costoReal» es neto: si no se escribe, es la suma de los gastos confirmados.
   Una cotización solo pasa a «Enviada» si tiene costo previsto. */

/** Costo real, ganancia y margen de una obra. M es el motor (sus gastos ya vienen sin anulados ni previstos). */
export function margenObra(o, M) {
  const r = M.obraRes(o), manual = o.costoReal != null && o.costoReal !== "" && isFinite(+o.costoReal);
  const costo = manual ? Math.round(+o.costoReal) : r.costo, venta = r.venta, gan = venta - costo;
  return { venta, costo, gan, margen: venta ? gan / venta : 0, manual, calculado: r.costo };
}

/** Costo previsto de una cotización: el escrito o, si no, materiales + mano de obra de «Costos y margen». */
export function costoCot(c) {
  if (!c) return 0;
  if (+c.costoPrevisto > 0) return Math.round(+c.costoPrevisto);
  const m = +c.simMat || 0, mo = +c.simMo || 0;
  return m + mo > 0 ? Math.round(m + mo) : 0;
}
export const MSG_SIN_COSTO = "Falta el costo previsto: escríbelo (o calcúlalo en Costos y margen) para pasar la cotización a «Enviada»";
/** Error si se quiere dejar «Enviada» sin costo previsto; null si se puede. */
export function puedeEnviar(c) { return c && c.estado === "Enviada" && !costoCot(c) ? MSG_SIN_COSTO : null; }
