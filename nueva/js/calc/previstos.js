/* Proyectos con mes previsto y sin fecha exacta (pedido de Nicolás, 12-12-2026).
   Una obra sin inicio, o una cotización que aún no tiene obra, con «mesPrevisto» (AAAA-MM) aparece en ese mes
   para tenerla en cuenta: en la agenda, en la lista de obras y en la proyección de caja. */
export const MES_RE = /^\d{4}-\d{2}$/;
export function obraPrevista(o) { return !!o && o.estado !== "Terminada" && !o.inicio && MES_RE.test(o.mesPrevisto || ""); }
export function previstos(S) {
  const cli = id => ((S.clientes || []).find(c => c.id === id) || {}).nombre || "";
  const obraDe = c => (S.obras || []).find(o => o.cotizacionId === c.id || (o.cotizaciones || []).includes(c.id));
  const out = [];
  for (const o of S.obras || []) if (obraPrevista(o)) out.push({ c: "obras", id: o.id, mes: o.mesPrevisto, t: o.nombre || "Obra", d: cli(o.clienteId), ir: "#obras/" + o.id });
  for (const c of S.cotizaciones || []) if (MES_RE.test(c.mesPrevisto || "") && c.estado !== "Rechazada" && !obraDe(c))
    out.push({ c: "cotizaciones", id: c.id, mes: c.mesPrevisto, t: "COT " + (c.numero || "") + (c.servicio ? ", " + c.servicio : ""), d: cli(c.clienteId) || c.cliente || "", ir: "#comercial/cotizaciones/" + c.id });
  const ord = { obras: 0, cotizaciones: 1 };
  return out.sort((a, b) => a.mes.localeCompare(b.mes) || ord[a.c] - ord[b.c] || a.t.localeCompare(b.t, "es"));
}
/* día del mes previsto en que cae un movimiento: lo de inicio el 1, lo de término el 28; nunca antes de hoy */
export function diaPrevisto(o, alFinal, hoy) { const f = o.mesPrevisto + (alFinal ? "-28" : "-01"); return f < hoy ? hoy : f; }
