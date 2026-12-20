/* Mejoras B, C y H aprobadas por Nicolás (20-12-2026).
   B: un cobro, gasto o pedido «Anulado» conserva su monto pero no cuenta en caja, por cobrar, contabilidad ni F29.
      Una actividad descartada (o con estado «Cancelada») sale del calendario y de pendientes.
   C: un gasto previsto (previsto: true o estado «Previsto») no cuenta hasta que se confirma con fecha, monto y documento.
   H: tipos de cobro con lista cerrada y un solo formato en el registro de cambios. */

export const ANULADO = "Anulado";
export const TIPOS_COBRO = ["Anticipo", "Estado de pago", "Saldo final", "Visita técnica", "Otro"];

export const esAnulado = x => !!x && x.estado === ANULADO;
export const esPrevisto = g => !!g && !esAnulado(g) && (g.previsto === true || g.previsto === "Sí" || g.estado === "Previsto");
/** Cuenta en caja, por cobrar, contabilidad y F29. */
export const cuenta = x => !esAnulado(x) && !esPrevisto(x);
export const descartada = a => !!a && (a.descartada === true || a.estado === "Cancelada");

/** Los datos como los ven los cálculos y las pantallas: sin anulados, sin gastos previstos y sin actividades descartadas.
    No copia los registros: cada colección filtrada es una lista nueva con los mismos objetos. */
export function vista(S) {
  const v = { ...(S || {}) };
  for (const c of ["cobros", "gastos", "pedidos"]) if (Array.isArray(v[c])) v[c] = v[c].filter(cuenta);
  if (Array.isArray(v.agenda)) v.agenda = v.agenda.filter(a => !descartada(a));
  return v;
}

/** Fecha y hora de Santiago en el formato de las notas: [DD-MM HH:MM]. */
export function sello(ahora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(ahora).map(x => [x.type, x.value]));
  return `[${p.day}-${p.month} ${p.hour}:${p.minute}]`;
}
/** Agrega una línea a las notas sin borrar lo que había. */
export function conNota(notas, texto, ahora) {
  const linea = `${sello(ahora)} ${texto}`;
  return notas ? `${String(notas).trimEnd()}\n${linea}` : linea;
}

/** Cambios para anular: guarda el estado anterior para poder reactivarlo y anota el motivo. */
export function anular(x, motivo, ahora) {
  const m = String(motivo || "").trim();
  if (!m) return { error: "Escribe el motivo" };
  if (esAnulado(x)) return { error: "Ya está anulado" };
  return { patch: { estado: ANULADO, estadoAntes: x.estado ?? null, anuladoEl: sello(ahora).slice(1, -1), notas: conNota(x.notas, "Anulado: " + m, ahora) } };
}
/** Vuelve al estado que tenía antes de anularlo. */
export function reactivar(x, ahora) {
  if (!esAnulado(x)) return null;
  return { estado: x.estadoAntes ?? null, estadoAntes: null, anuladoEl: null, notas: conNota(x.notas, "Reactivado", ahora) };
}

/** Confirmar un gasto previsto: pasa a real con la fecha, el monto, el documento y el folio que escribe la persona. */
export function confirmarGasto(g, { fecha, total, documento, folio }, gastoNum, ahora) {
  if (!esPrevisto(g)) return { error: "Este gasto ya está confirmado" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ""))) return { error: "Falta la fecha del pago" };
  if (!(+total > 0)) return { error: "Falta el monto real" };
  if (!documento) return { error: "Falta el documento" };
  const base = { ...g, fecha, total: Math.round(+total), documento, folio: folio || null, ivaManual: null };
  const k = gastoNum(base);
  const antes = Math.round(+g.total || 0);
  const patch = { previsto: false, fecha, total: base.total, documento, folio: base.folio, ivaManual: null, monto: k.neto, iva: k.iva, ret: k.ret,
    notas: conNota(g.notas, "Confirmado" + (antes && antes !== base.total ? ` (previsto ${antes.toLocaleString("es-CL").replace(/,/g, ".")})` : ""), ahora) };
  if (g.estado === "Previsto") patch.estado = null;
  return { patch };
}

/** Operación del registro de cambios con un solo nombre: alta, edicion o baja. Los registros viejos se leen sin reescribirlos. */
export function opCambio(op) {
  const o = String(op || "").toLowerCase();
  if (o === "editar" || o === "cambio" || o === "edición" || o === "edicion") return "edicion";
  if (o === "crear" || o === "creacion" || o === "creación" || o === "alta") return "alta";
  if (o === "eliminar" || o === "borrar" || o === "baja") return "baja";
  return o || "edicion";
}
/** Un registro de «cambios» en el formato único, venga del formato nuevo o de uno anterior. */
export function leerCambio(x) {
  if (!x) return null;
  const t = +x.t || +x.fecha || +x.actualizado || 0;
  return { id: x.id, t, u: x.u || "", op: opCambio(x.op), c: x.c || x.coleccion || "", ref: x.ref || (Array.isArray(x.ids) ? x.ids.join(", ") : ""), nombre: x.nombre || "", det: x.det || x.detalle || "" };
}
