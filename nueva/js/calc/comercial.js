/* Comercial: aceptar un proyecto igual que la app actual (aceptOK): obra, cobros por hitos, tareas y solicitudes. */
import { previstoAnticipo } from "./obras.js";
const IVA = 0.19;
const sinIvaCot = c => { const p = c.pdf || {}; return p.iva === "No" || /sin IVA/i.test(c.notas || ""); };
export function obraDe(S, cotId) { return (S.obras || []).find(o => o.cotizacionId === cotId || (o.cotizaciones || []).includes(cotId)) || null; }
/** La cotización y las de su mismo paquete que aún no tienen obra. */
export function paquete(S, c) {
  const L = c.paquete ? (S.cotizaciones || []).filter(x => x.paquete === c.paquete && !obraDe(S, x.id)) : [c];
  return L.includes(c) ? L : [c, ...L];
}
/** Documentos a guardar al aceptar. a = {por, rut, medio, fecha, ant, pg, prev, mo, inicio}. */
export function aceptacion(S, L, a, today) {
  const mo = Math.round(+a.mo || 0);
  const c0 = L[0], cl = (S.clientes || []).find(x => x.id === c0.clienteId) || null, p0 = c0.pdf || {}, pc = p0.cliente || {};
  const neto = L.reduce((s, x) => s + (+x.neto || 0), 0), total = L.reduce((s, x) => s + Math.round((+x.neto || 0) * (sinIvaCot(x) ? 1 : 1 + IVA)), 0), sinIva = L.every(sinIvaCot);
  let ant = Math.max(0, Math.min(100, +a.ant || 0));
  const hit = a.pg && a.pg.length > 1 ? a.pg.map(x => ({ p: +x.p, t: x.t })) : ant > 0 && ant < 100 ? [{ p: ant, t: "Anticipo" }, { p: 100 - ant, t: "Saldo final" }] : [{ p: 100, t: ant >= 100 ? "Anticipo" : "Saldo final" }];
  if (a.pg && a.pg.length > 1) ant = +a.pg[0].p;
  /* el costo previsto es siempre el neto del anticipo (regla de Nicolás); sin anticipo, el que se escriba */
  const prev = previstoAnticipo({ neto, anticipoPct: ant }) || Math.round(+a.prev || 0);
  if (!(prev > 0)) throw new Error("Escribe el costo previsto de la obra");
  const paq = L.length > 1 && c0.paquete;
  const nombre = (paq ? c0.paquete : String(p0.proyecto || c0.servicio || "Obra").split(" · ")[0]) + (cl && !paq ? " · " + cl.nombre : "");
  const dir = pc.direccion || (cl && cl.direccion) || null, com = pc.comuna || (cl && cl.comuna) || null, nums = L.map(x => x.numero).join(", ");
  const fecha = a.fecha || today, m2 = L.reduce((s, x) => s + (+x.m2 || 0), 0);
  const cots = L.filter(x => x.estado !== "Aceptada").map(x => ({ id: x.id, patch: { estado: "Aceptada", motivoRechazo: null, aceptadaEl: fecha, aceptadaPor: a.por || null, aceptadaRut: a.rut || null, aceptadaMedio: a.medio || null } }));
  const obra = { nombre, clienteId: c0.clienteId || null, cotizacionId: c0.id, cotizaciones: L.map(x => x.id), servicio: c0.servicio || null, m2: m2 || null, neto, conIva: sinIva ? "No" : "Sí", anticipoPct: ant, costoPrevisto: prev, moPrevista: mo > 0 ? mo : null, estado: "Programada", avance: 0, garantia: +p0.garantia || 24, inicio: a.inicio || null, termino: null, direccion: dir, comuna: com, equipo: [],
    notas: "COT " + nums + (a.por ? " aceptada por " + a.por : "") + (a.medio ? " (" + a.medio + ")" : "") + " el " + fecha.split("-").reverse().join("-") + "." };
  let acc = 0;
  const cobros = hit.map((h, ix) => { const mt = ix === hit.length - 1 ? total - acc : Math.round(total * h.p / 100); acc += mt;
    return { clienteId: c0.clienteId || null, estado: "Pendiente", tipo: h.t, doc: sinIva ? "Sin documento" : "Factura", monto: mt, vence: ix === 0 ? today : null, fecha: null, medio: "Transferencia", documento: null,
      notas: h.p + " % de la COT " + nums + (ix === 0 && hit.length > 1 ? " al aceptar" : ix < hit.length - 1 ? " contra acta de avance firmada por el supervisor" : " al término de la obra") }; });
  const lugar = [dir, com].filter(Boolean).join(", ") || null;
  const agenda = [
    { titulo: "Coordinar inicio · " + nombre, tipo: "Otro", fecha: today, hora: null, clienteId: c0.clienteId || null, direccion: lugar, notas: "Confirmar la fecha de inicio y registrar el anticipo cuando llegue.", hecho: false },
    { titulo: "Compra de materiales · " + nombre, tipo: "Compra de materiales", fecha: today, hora: null, clienteId: c0.clienteId || null, direccion: null, notas: "Cubicar y comprar los materiales de la COT " + nums + " antes del inicio.", hecho: false },
  ];
  if (a.inicio) agenda.push({ titulo: "Inicio · " + nombre, tipo: "Inicio de obra", fecha: a.inicio, hora: null, clienteId: c0.clienteId || null, direccion: lugar, notas: null, hecho: false });
  const solicitudes = L.map(x => (S.solicitudes || []).find(s => s.cotizacionId === x.id)).filter(s => s && s.estado !== "Cotizada").map(s => ({ id: s.id, patch: { estado: "Cotizada" } }));
  return { cots, obra, cobros, agenda, solicitudes, total, neto };
}

/** Visita técnica cobrada (cotización marcada soloVisita): sus cobros y gastos, sin obra. */
export function visitaDe(S, c) {
  const num = String(c.numero || ""), re = num ? new RegExp("COT\\s*(N°\\s*)?" + num.replace(/[^\w]/g, "") + "\\b", "i") : null;
  const cobros = (S.cobros || []).filter(x => x.cotizacionId === c.id || (!x.cotizacionId && !x.obraId && x.clienteId === c.clienteId && x.tipo === "Visita técnica" && re && re.test(x.notas || "")));
  const gastos = (S.gastos || []).filter(g => g.cotizacionId === c.id).sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  return { cobros, gastos };
}
/** Cotización de visita técnica que corresponde a una actividad de la agenda (mismo cliente; si el título nombra la COT, esa). */
export function visitaDeActividad(S, a) {
  if (!a || a.tipo !== "Visita técnica" || !a.clienteId) return null;
  const L = (S.cotizaciones || []).filter(c => c.soloVisita === "Sí" && c.clienteId === a.clienteId && c.estado !== "Rechazada");
  return L.find(c => c.numero && new RegExp("\\b" + String(c.numero).replace(/[^\w]/g, "") + "\\b").test(a.titulo || "")) || L.sort((x, y) => (y.fecha || "").localeCompare(x.fecha || ""))[0] || null;
}
