/* Alertas y cifras de la pestaña Hoy. Usa el motor (mismas reglas que la app actual). */
import { addDays, money } from "../util.js";
import { obraDe } from "./comercial.js";
import { pedidosSinPagar } from "./pedidos.js";

const ORD = { bad: 0, warn: 1, info: 2 };
const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5);
const ACTIVA = { "Programada": 1, "En curso": 1 };

/* mismo criterio que la app actual (solTipo / solPrio) */
export const solTipo = r => r.tipoCaso || (/REPORTE EN GARANT/i.test((r.mensaje || "") + " " + (r.origen || "")) ? "Garantía (postventa)" : (/activa/i.test(r.urgencia || "") ? "Filtración activa" : ""));
const solPrio = r => { const t = solTipo(r); return t === "Garantía (postventa)" ? 2 : t === "Filtración activa" ? 1 : 0; };

/* Urgente: lo rojo, lo que vence en estos días (cotización por vencer, pronóstico de un inicio) y las solicitudes sin atender. */
export const esUrgente = a => a.nivel === "bad" || a.tipo === "cotVence" || a.tipo === "clima" || a.tipo === "solicitud";
/* categorías para filtrar los avisos de Hoy */
export const CATEGORIA = { solicitud: "solicitudes", cotVence: "cotizaciones", cotFria: "cotizaciones", opciones: "cotizaciones", sinObra: "obras", faltaPrevisto: "obras", obraCosto: "obras", clima: "obras", cierre: "obras", pedido: "obras", cobro: "cobros", cobroVisita: "cobros", flow: "cobros", factura: "gastos", fijo: "gastos", gastoSinObra: "gastos" };
export const cotValidez = c => +(c.validez || (c.pdf && c.pdf.validez) || 20);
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

  /* avisos que traía la app anterior (hoyExtra) */
  const nomCli = id => ((S.clientes || []).find(x => x.id === id) || {}).nombre || "Sin cliente";
  const venceCot = new Set();
  S.cotizaciones.filter(c => c.estado === "Enviada" && c.fecha).map(c => ({ c, v: addDays(c.fecha, cotValidez(c)) })).map(x => ({ ...x, d: dias(today, x.v) }))
    .filter(x => x.d <= 3 && x.d >= -7).sort((a, b) => a.d - b.d).forEach(({ c, v, d }) => { venceCot.add(c.id);
      add(d < 0 ? "bad" : "warn", "cotVence", `COT ${c.numero || ""}, ${nomCli(c.clienteId)}`, `${d < 0 ? "Venció" : "Vence"} el ${v.split("-").reverse().join("-")}${c.neto ? ", " + money(c.neto) + " neto" : ""}`, "#comercial/cotizaciones/" + c.id, c.id); });
  const pend = S.cotizaciones.filter(c => c.estado === "Aceptada" && +c.neto > 0 && !obraDe(S, c.id) && c.soloVisita !== "Sí"), paq = {};   /* una visita técnica cobrada no es obra */
  pend.forEach(c => (paq[c.paquete || c.id] = paq[c.paquete || c.id] || []).push(c));   /* un aviso por proyecto, como la app anterior */
  Object.entries(paq).forEach(([k, L]) => add("bad", "sinObra", `Proyecto aceptado sin obra: ${L[0].paquete || nomCli(L[0].clienteId)}`, "COT " + L.map(x => x.numero).join(", ") + ", " + money(L.reduce((s, x) => s + (+x.neto || 0), 0)) + " neto", "#comercial/cotizaciones/" + L[0].id, L[0].id));
  const vistos = {};
  S.cotizaciones.filter(c => c.opciones && c.estado === "Aceptada").forEach(c => { if (vistos[c.opciones]) return; vistos[c.opciones] = 1;
    const L = S.cotizaciones.filter(x => x.opciones === c.opciones && x.id !== c.id && (x.estado === "Enviada" || x.estado === "Borrador"));
    if (L.length) add("warn", "opciones", `Opciones no elegidas: ${c.opciones}`, `Se aceptó la COT ${c.numero}; siguen abiertas las COT ${L.map(x => x.numero).join(", ")}`, "#comercial/cotizaciones/" + c.id, c.id); });
  S.obras.filter(o => ACTIVA[o.estado] && o.inicio && o.inicio >= today && o.inicio <= addDays(today, 2) && o.climaOk !== o.inicio).forEach(o =>
    add("warn", "clima", `Pronóstico: ${o.nombre || "obra"}`, `Comienza el ${o.inicio.split("-").reverse().join("-")} y necesita día seco`, "#obras/" + o.id, o.id));
  (S.gastos || []).filter(g => g.porRecibir === "Sí").sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "")).forEach(g => { const k = M.gastoNum(g);
    add("info", "factura", `Factura por recibir: ${g.proveedor || g.descripcion || "Compra"}`, `${(g.fecha || "").split("-").reverse().join("-")}, ${money(k.total)}, IVA ${money(k.iva)}`, "#dinero/gastos", g.id); });
  const md = +today.slice(8, 10), mm = today.slice(0, 7);
  (S.fijos || []).forEach(f => { if (!M.fijoAplica(f, mm) || M.fijoGastos(f, mm).length) return; if (f.dia ? md < +f.dia : md < 25) return;
    add("warn", "fijo", `Gasto fijo por registrar: ${f.nombre || "Gasto fijo"}`, money(f.monto) + (f.dia ? ", se paga el día " + f.dia : ""), "#dinero/fijos", f.id); });
  M.flowPend().forEach(x => add("info", "flow", "Comisión de Flow por registrar", `Cobro de ${money(x.monto)} pagado con Flow`, "#dinero/cobros", x.id));
  S.obras.filter(o => o.estado === "Terminada" && o.termino && o.termino >= addDays(today, -60) && M.cierreEst(o).falta.length).sort((a, b) => (b.termino || "").localeCompare(a.termino || "")).forEach(o => { const e = M.cierreEst(o);
    add("info", "cierre", `Cierre de obra: ${o.nombre} (${e.n} de ${e.tot})`, "Falta: " + e.falta.map(x => x.l.charAt(0).toLowerCase() + x.l.slice(1)).join(", "), "#obras/" + o.id, o.id); });

  const cots = S.cotizaciones.slice().sort((x, y) => (+y.neto || 0) - (+x.neto || 0));
  for (const c of cots) {
    if (c.estado !== "Enviada" || !c.fecha || venceCot.has(c.id)) continue;
    const d = dias(c.fecha, today);
    if (d >= 7 && d < 40) add("info", "cotFria", `Cotización ${c.numero || ""} lleva ${d} días sin respuesta`.replace("  ", " "), [c.cliente, c.neto ? money(c.neto) + " neto" : ""].filter(Boolean).join(", "), "#comercial/cotizaciones/" + c.id, c.id);
  }

  const desde = addDays(today, -21);
  for (const a of S.agenda) {
    if (a.tipo !== "Visita técnica" || !a.hecho || a.descartada || !a.fecha || a.fecha < desde || a.fecha > today) continue;
    if (!a.cobroVisita || a.cobroVisita === "Sin definir") add("info", "cobroVisita", "¿Cobraste la visita?", a.titulo || "", "#agenda/" + a.id, a.id);
  }

  for (const { obra, n } of pedidosSinPagar(S)) add("warn", "pedido", `Pedido de materiales sin pagar · ${obra.nombre || "obra"}`, n === 1 ? "Confírmalo cuando lo pagues" : `${n} pedidos en borrador`, "#obras/" + obra.id, obra.id);

  const sinObra = S.gastos.filter(g => !g.obraId && !g.cotizacionId && (g.categoria === "Materiales" || g.categoria === "Mano de obra"));
  if (sinObra.length) add("info", "gastoSinObra", `${sinObra.length} ${sinObra.length === 1 ? "gasto" : "gastos"} de materiales o mano de obra sin obra`, "Asígnalos para que el costo de cada obra sea real", "#dinero/gastos");

  return out.sort((a, b) => ORD[a.nivel] - ORD[b.nivel]);
}

export function kpisHoy(M, today) {
  const P = M.proyCaja(), m = today.slice(0, 7);
  const porCobrar = M.porCobrarRes().reduce((s, x) => s + (+x.exig || 0), 0);
  const porPagar = (P.B && P.B[0] && +P.B[0].sal) || 0;
  return { caja: +P.caja || 0, porCobrar, porPagar, gananciaMes: +M.misMes(m).gan || 0 };
}
