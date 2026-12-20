/* Editar, cerrar y eliminar registros con las mismas reglas de la app anterior
   (readForm, obraAgenda, finObra, mkSaldo y el borrado de index.html). Solo calcula: las vistas guardan. */

/** Reglas al guardar el formulario de una colección. Devuelve { out } o { error }. */
export function reglas(c, datos, { today, gastoNum } = {}) {
  const out = { ...datos };
  if (c === "cobros") {
    if (out.fdoc) out.porEmitir = "No";
    if (!out.obraId && !out.clienteId && !out.cotizacionId) return { error: "Elige la obra o, si no hay obra, el cliente" };
    if (out.estado === "Pendiente") out.fecha = out.fecha && out.fecha !== today ? out.fecha : null;
    else if (!out.fecha) out.fecha = today;
  }
  if (c === "obras" && out.estado === "Terminada") { out.avance = 100; if (!out.termino) out.termino = today; }
  if (c === "ventas" && out.estado === "Entregada") out.estado = "Pagada";
  if (c === "gastos") {
    if (out.documento === "Saldo de otra obra") {
      if (!out.obraId || !out.obraOrigenId) return { error: "Elige la obra donde usas el saldo y la obra de donde sale" };
      if (out.obraId === out.obraOrigenId) return { error: "La obra de origen debe ser distinta" };
      out.porRecibir = "No"; out.folio = null;
    } else out.obraOrigenId = null;
    if (out.documento === "Salida de bodega") { if (!out.obraId) return { error: "Elige la obra donde usas el material de bodega" }; out.porRecibir = "No"; out.folio = null; }
    if (out.categoria === "Mano de obra" && (out.documento === "Factura" || out.documento === "Boleta")) { out.documento = "Sin documento"; out.folio = null; out.porRecibir = "No"; }
    if (out.documento !== "Factura") out.ivaManual = null;
    if (!(out.total > 0)) return { error: "El monto debe ser mayor que cero" };
    const k = gastoNum(out); out.monto = k.neto; out.iva = k.iva; out.ret = k.ret;
  }
  return { out };
}

/** Iniciar una obra programada: En curso, con inicio hoy si no tenía fecha o era futura. */
export function iniciarObra(o, today) {
  if (o.estado !== "Programada") return null;
  const p = { estado: "En curso" };
  if (!o.inicio || o.inicio > today) p.inicio = today;
  return p;
}

/** Lo que falta por cobrar de una obra y todavía no está registrado como cobro pendiente. */
export function saldoFalta(M, o) {
  const pend = (M.S.cobros || []).filter(x => x.obraId === o.id && !M.pagado(x)).reduce((s, x) => s + (+x.monto || 0), 0);
  return Math.max(0, M.obraCalc(o).porCobrar - pend);
}

/** Terminar una obra: Terminada, 100 %, término hoy; si queda saldo sin registrar, el cobro pendiente «Saldo final». */
export function terminarObra(M, o, today) {
  if (o.estado === "Terminada") return null;
  const patch = { estado: "Terminada", avance: 100 };
  if (!o.termino || o.termino > today) patch.termino = today;
  const f = saldoFalta(M, o);
  const ag = (M.S.agenda || []).filter(a => a.obraId === o.id && !a.hecho && /cobr/i.test((a.titulo || "") + (a.notas || ""))).sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""))[0];
  const cobro = f ? { obraId: o.id, clienteId: o.clienteId || null, estado: "Pendiente", doc: o.conIva === "No" ? "Sin documento" : "Factura", monto: f, documento: null, fecha: null, vence: ag ? ag.fecha : today, tipo: "Saldo final", medio: "Transferencia", notas: "Saldo creado al terminar la obra." } : null;
  return { patch, cobro };
}

/** Al guardar una obra: su inicio y su entrega quedan en la agenda; terminada, sus cobros toman fecha y lo pendiente se cierra. */
export function efectosObra(S, oid, o, today, { terminada = false } = {}) {
  const ops = [], ag = (S.agenda || []).filter(a => a.obraId === oid);
  [["inicio", "Inicio de obra", "Inicio · "], ["termino", "Entrega", "Entrega · "]].forEach(([k, tipo, pre]) => {
    const f = o[k]; if (!f) return;
    const ex = ag.find(a => a.tipo === tipo);
    if (ex) { if (ex.fecha !== f && !ex.hecho) ops.push({ op: "set", c: "agenda", id: ex.id, data: { fecha: f } }); }
    else ops.push({ op: "add", c: "agenda", data: { titulo: pre + (o.nombre || ""), tipo, fecha: f, hora: null, clienteId: o.clienteId || null, obraId: oid, direccion: [o.direccion, o.comuna].filter(Boolean).join(", ") || null, notas: k === "termino" ? "Recorrido de entrega, acta y cobro del saldo." : null, hecho: o.estado === "Terminada" || (k === "inicio" && o.estado === "En curso") } });
  });
  if (o.estado === "Terminada") (S.cobros || []).filter(x => x.obraId === oid && x.estado !== "Pagado" && !x.vence).forEach(x => ops.push({ op: "set", c: "cobros", id: x.id, data: { vence: o.termino || today } }));
  /* la revisión preventiva anual es futura: terminar la obra no la marca hecha (mejora D, 20-12-2026) */
  const futura = a => a.revisionAnual === true || String(a.titulo || "").startsWith(REVISION) || (a.tipo === "Revisión de obra" && a.fecha > (o.termino || today));
  if (o.estado === "Terminada" || o.estado === "En curso") ag.filter(a => !a.hecho && !futura(a) && (o.estado === "Terminada" || a.tipo === "Inicio de obra" || /^Coordinar inicio/.test(a.titulo || ""))).forEach(a => ops.push({ op: "set", c: "agenda", id: a.id, data: { hecho: true } }));
  /* al pasar a Terminada: garantía desde la entrega (24 meses; 48 Impelast) y revisión preventiva a 12 meses, pendiente */
  if (terminada && o.estado === "Terminada" && o.termino) {
    if (!o.garantiaDesde) ops.push({ op: "set", c: "obras", id: oid, data: garantia(o, o.termino, S) });
    if (!revisionDe(S, oid)) ops.push({ op: "add", c: "agenda", data: revisionAnual({ ...o, id: oid }, o.termino) });
  }
  return ops;
}

import { addDays, weekday } from "../util.js";
import { REVISION, garantia, revisionDe, revisionAnual } from "./cierre.js";
const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
/** Qué más cambia al eliminar un registro (lista de operaciones), o { error } si no se debe eliminar. */
export function alEliminar(M, c, x) {
  const S = M.S;
  if (c === "obras") return [
    ...(S.cobros || []).filter(k => k.obraId === x.id && !M.pagado(k)).map(k => ({ op: "remove", c: "cobros", id: k.id })),
    ...(S.agenda || []).filter(a => a.obraId === x.id && !a.hecho).map(a => ({ op: "remove", c: "agenda", id: a.id }))];
  if (c === "gastos") {
    const m = x.documento === "Salida de bodega" && (S.materiales || []).find(y => y.id === x.materialId);
    return m && +x.cantidad > 0 ? [{ op: "set", c: "materiales", id: m.id, data: { stock: (+m.stock || 0) + (+x.cantidad) } }] : [];
  }
  if (c === "clientes") {
    const n = k => (S[k] || []).filter(y => y.clienteId === x.id).length, o = n("obras"), q = n("cotizaciones"), k = n("cobros");
    const usa = [o && pl(o, "obra", "obras"), q && pl(q, "cotización", "cotizaciones"), k && pl(k, "cobro", "cobros")].filter(Boolean);
    if (usa.length) return { error: `No se puede eliminar: tiene ${usa.join(", ")}. Elimina o reasigna eso primero.` };
  }
  return [];
}

/** Marcar un cobro pendiente como pagado. */
export function pagarCobro(cobro, { fecha, medio, documento }, today) {
  const p = { estado: "Pagado", fecha: fecha || today, medio: medio || cobro.medio || "Transferencia" };
  if (documento) p.documento = documento;
  return p;
}

/* Actualización automática (pedido de Nicolás, 09-12-2026): reemplazo, cobro pagado y obra pausada. */
const fechaCl = f => f.split("-").reverse().join("-");
const textoCot = c => [c.descripcion, c.notas, c.pdf && c.pdf.sector, c.pdf && c.pdf.proyecto, c.pdf && c.pdf.observaciones].filter(Boolean).join(" ");

/** Números de COT que esta cotización dice reemplazar («Reemplaza las COT 1343 y 1344», «reemplaza la COT 1343»). */
export function numerosReemplazo(c) {
  const out = [], re = /\breemplaza\b\s+(?:a\s+)?(?:las?\s+)?COT\s*(\d+(?:\s*(?:,|\by\b|\be\b)\s*(?:la\s+)?(?:COT\s*)?\d+)*)/gi;
  let m; const t = textoCot(c);
  while ((m = re.exec(t))) (m[1].match(/\d{3,}/g) || []).forEach(n => out.includes(n) || out.push(n));
  return out;
}

/** Al guardar una cotización que reemplaza a otras del mismo cliente, esas quedan «Reemplazada por la COT N» y sin seguimiento. */
export function reemplazadas(S, id, c, today) {
  const nums = numerosReemplazo(c); if (!nums.length) return [];
  return (S.cotizaciones || []).filter(q => q.id !== id && nums.includes(String(q.numero)) && String(q.numero) !== String(c.numero)
      && (!c.clienteId || q.clienteId === c.clienteId) && !["Aceptada", "Rechazada"].includes(q.estado))
    .map(q => ({ op: "set", c: "cotizaciones", id: q.id, data: { estado: "Rechazada", motivoRechazo: `Reemplazada por la COT ${c.numero}`, seguimiento: null,
      notas: (q.notas ? q.notas + "\n" : "") + `${fechaCl(today)}: reemplazada por la COT ${c.numero}. Seguimiento detenido.` } }));
}

const TAREA_COBRO = /cobr|anticipo|saldo|transferencia/i;
/** Al quedar pagado un cobro de una obra, se cierran sus tareas de cobro: todas si no queda nada pendiente, si no solo las de ese tipo. */
export function efectosCobro(S, k) {
  if (!k || k.estado !== "Pagado" || !k.obraId) return [];
  const quedan = (S.cobros || []).some(x => x.obraId === k.obraId && x.id !== k.id && x.estado !== "Pagado");
  const tipo = /anticipo/i.test(k.tipo || "") ? /anticipo|transferencia/i : /saldo/i.test(k.tipo || "") ? /saldo|40\s*%/i : TAREA_COBRO;
  return (S.agenda || []).filter(a => a.obraId === k.obraId && !a.hecho && TAREA_COBRO.test(a.titulo || "") && (!quedan || tipo.test(a.titulo || "")))
    .map(a => ({ op: "set", c: "agenda", id: a.id, data: { hecho: true } }));
}

/** Tareas atrasadas (antes de hoy y no hechas), sin las de obras pausadas. */
export function atrasadas(S, today) {
  const pausa = new Set((S.obras || []).filter(o => o.estado === "Pausada").map(o => o.id));
  return (S.agenda || []).filter(a => a.fecha && a.fecha < today && !a.hecho && !(a.obraId && pausa.has(a.obraId))).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* Agendar una obra activa (pedido de Nicolás, 09-12-2026): inicio, hora y plazo en días hábiles. */
/** Último día de un trabajo de «dias» días hábiles que parte en «inicio» (no cuenta sábados ni domingos). */
export function diasHabilesFin(inicio, dias) {
  let d = inicio, n = 1;
  while (n < (+dias || 1)) { d = addDays(d, 1); const w = weekday(d); if (w !== 0 && w !== 6) n++; }
  return d;
}
/** Plazo en días hábiles escrito en la cotización, o null. */
export function plazoCot(c) {
  const m = /plazo\s+(?:m[aá]ximo\s+(?:de\s+)?)?(\d+)\s+d[ií]as?\s+h[aá]biles/i.exec([c && c.descripcion, c && c.notas, c && c.pdf && c.pdf.plazo].filter(Boolean).join(" "));
  return m ? +m[1] : null;
}
/** Operaciones para agendar la obra: inicio y término en la obra, y en la agenda el inicio (con hora) y la entrega. */
export function agendarObra(S, o, { inicio, hora, dias }, today) {
  if (!inicio) return { error: "Elige el día de inicio" };
  const patch = { inicio, termino: diasHabilesFin(inicio, dias) };
  const ops = [{ op: "set", c: "obras", id: o.id, data: patch }, ...efectosObra(S, o.id, { ...o, ...patch }, today)];
  const ex = (S.agenda || []).find(a => a.obraId === o.id && a.tipo === "Inicio de obra");
  for (const op of ops) if (op.c === "agenda" && op.op === "add" && op.data.tipo === "Inicio de obra") { op.data.hora = hora || null; op.data.hecho = false; }
  if (ex && !ex.hecho && (hora || null) !== (ex.hora || null)) ops.push({ op: "set", c: "agenda", id: ex.id, data: { hora: hora || null } });
  return ops;
}
