/* Mejora D (20-12-2026): cierre de obra. Al pasar a «Terminada» se pide la fecha de entrega; desde ahí corre la garantía
   (24 meses, 48 si es Impelast) y queda agendada la «Revisión preventiva anual» a 12 meses, pendiente. */
export const REVISION = "Revisión preventiva anual";

/** Suma meses a una fecha AAAA-MM-DD; si el día no existe en el mes de destino, queda el último día de ese mes. */
export function sumarMeses(iso, n) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1)), ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, ult));
  return t.toISOString().slice(0, 10);
}

export function esImpelast(o, S) {
  const cot = ((S && S.cotizaciones) || []).filter(c => c.id === o.cotizacionId || (o.cotizaciones || []).includes(c.id));
  return [o.sistema, o.servicio, o.nombre, ...cot.flatMap(c => [c.sistema, c.servicio, c.descripcion, c.plantilla])].some(t => /impelast/i.test(String(t || "")));
}
export const mesesGarantia = (o, S) => esImpelast(o, S) ? 48 : 24;

/** Campos de garantía de una obra entregada en esa fecha. */
export function garantia(o, fecha, S) {
  const meses = mesesGarantia(o, S);
  return { garantia: meses, garantiaDesde: fecha, garantiaVence: sumarMeses(fecha, meses) };
}

/** La revisión preventiva anual de la obra, si ya existe (pendiente, hecha o descartada). */
export const revisionDe = (S, oid) => ((S && S.agenda) || []).find(a => a.obraId === oid && (String(a.titulo || "").startsWith(REVISION) || a.revisionAnual === true)) || null;

/** Actividad de la revisión a 12 meses de la entrega, siempre pendiente. */
export function revisionAnual(o, fecha) {
  return { titulo: `${REVISION} · ${o.nombre || "Obra"}`, tipo: "Revisión de obra", fecha: sumarMeses(fecha, 12), hora: null, clienteId: o.clienteId || null, obraId: o.id,
    direccion: [o.direccion, o.comuna].filter(Boolean).join(", ") || null, notas: "Revisión preventiva anual de la impermeabilización, agendada al terminar la obra.", hecho: false, revisionAnual: true };
}
