/* Alertas y cifras de la pestaña Hoy. Usa el motor (mismas reglas que la app actual). */
import { addDays, money } from "../util.js";

const ORD = { bad: 0, warn: 1, info: 2 };
const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5);
const ACTIVA = { "Programada": 1, "En curso": 1 };

/* mismo criterio que la app actual (solTipo / solPrio) */
export const solTipo = r => r.tipoCaso || (/REPORTE EN GARANT/i.test((r.mensaje || "") + " " + (r.origen || "")) ? "Garantía (postventa)" : (/activa/i.test(r.urgencia || "") ? "Filtración activa" : ""));
const solPrio = r => { const t = solTipo(r); return t === "Garantía (postventa)" ? 2 : t === "Filtración activa" ? 1 : 0; };

export function alertas(M, today) {
  const S = M.S, out = [];
  const add = (nivel, tipo, titulo, detalle, ruta, id) => out.push({ nivel, tipo, titulo, detalle: detalle || "", ruta: ruta || "", id: id || "" });

  const nuevas = (S.solicitudes || []).filter(x => !x.estado || x.estado === "Nueva" || x.estado === "Por cotizar")
    .sort((a, b) => solPrio(b) - solPrio(a) || ((b.fecha || "") + (b.hora || "")).localeCompare((a.fecha || "") + (a.hora || "")));
  for (const s of nuevas) {
    const t = solTipo(s);
    add(t ? "bad" : "warn", "solicitud", (t ? t + ": " : "Solicitud nueva: ") + (s.nombre || "sin nombre"), [s.comuna, [].concat(s.servicios || []).join(", "), s.canal || s.origen, s.fecha ? s.fecha.split("-").reverse().join("-") : ""].filter(Boolean).join(", "), "#comercial/solicitudes/" + s.id, s.id);
  }

  for (const o of S.obras) {
    if (o.estado === "Terminada") continue;
    const p = M.costoPrev(o);
    if (!p || !(p.tot > 0)) {
      if (ACTIVA[o.estado]) add("warn", "faltaPrevisto", `Falta el costo previsto de ${o.nombre || "una obra"}`, "Escríbelo para controlar el gasto", "#obras/" + o.id, o.id);
      continue;
    }
    const r = M.costoReal(o), pct = r.tot / p.tot, nom = o.nombre || "Una obra";
    if (pct > 1) add("bad", "obraCosto", `${nom} va en ${Math.round(pct * 100)} % del costo previsto`, `Se pasó en ${money(r.tot - p.tot)}`, "#obras/" + o.id, o.id);
    else if (pct >= 0.85) add("warn", "obraCosto", `${nom} va en ${Math.round(pct * 100)} % del costo previsto`, `Quedan ${money(p.tot - r.tot)}`, "#obras/" + o.id, o.id);
  }

  for (const [, L] of M.cobTramos()) for (const x of L) {
    if (x.dias > 60) add("bad", "cobro", `${x.quien} debe ${money(x.exig)} hace ${x.dias} días`, x.det, "#dinero/cobros", x.id);
    else if (x.dias > 30) add("warn", "cobro", `${x.quien} debe ${money(x.exig)} hace ${x.dias} días`, x.det, "#dinero/cobros", x.id);
  }

  const cots = S.cotizaciones.slice().sort((x, y) => (+y.neto || 0) - (+x.neto || 0));
  for (const c of cots) {
    if (c.estado !== "Enviada" || !c.fecha) continue;
    const d = dias(c.fecha, today);
    if (d >= 7 && d < 40) add("info", "cotFria", `Cotización ${c.numero || ""} lleva ${d} días sin respuesta`.replace("  ", " "), [c.cliente, c.neto ? money(c.neto) + " neto" : ""].filter(Boolean).join(", "), "#cotizaciones/" + c.id, c.id);
  }

  const desde = addDays(today, -21);
  for (const a of S.agenda) {
    if (a.tipo !== "Visita técnica" || !a.hecho || !a.fecha || a.fecha < desde || a.fecha > today) continue;
    if (!a.cobroVisita || a.cobroVisita === "Sin definir") add("info", "cobroVisita", "¿Cobraste la visita?", a.titulo || "", "#agenda/" + a.id, a.id);
  }

  const sinObra = S.gastos.filter(g => !g.obraId && (g.categoria === "Materiales" || g.categoria === "Mano de obra"));
  if (sinObra.length) add("info", "gastoSinObra", `${sinObra.length} ${sinObra.length === 1 ? "gasto" : "gastos"} de materiales o mano de obra sin obra`, "Asígnalos para que el costo de cada obra sea real", "#dinero/gastos");

  return out.sort((a, b) => ORD[a.nivel] - ORD[b.nivel]);
}

export function kpisHoy(M, today) {
  const P = M.proyCaja(), m = today.slice(0, 7);
  const porCobrar = M.porCobrarRes().reduce((s, x) => s + (+x.exig || 0), 0);
  const porPagar = (P.B && P.B[0] && +P.B[0].sal) || 0;
  return { caja: +P.caja || 0, porCobrar, porPagar, gananciaMes: +M.misMes(m).gan || 0 };
}
