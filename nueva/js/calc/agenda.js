/* Agenda: días de cada actividad, choques de horario y enlaces de acción. */
import { addDays, fdate } from "../util.js";

export const PLANTILLAS = {
  "Visita técnica": ["Medir m²", "Fotos del estado", "Revisar pendientes y desagües", "Identificar sistema a cotizar", "Anotar accesos y horario"],
  "Entrega": ["Recorrido con el cliente", "Acta de entrega firmada", "Cobro del saldo", "Fotos finales"],
};
const V_REGION = /(viña del mar|vina del mar|valparaíso|valparaiso|concón|concon|quilpué|quilpue|villa alemana|reñaca|renaca|quintero)/i;
const TRASLADO_MIN = 90;

/** "V" (Región de Valparaíso), "RM" (Santiago) o null si no hay dirección. */
export function region(dir) { const d = String(dir || "").trim(); return !d ? null : V_REGION.test(d) ? "V" : "RM"; }
const ARTICULO = { "Inicio de obra": "el", "Trabajo en obra": "el", "Seguimiento": "el" };

/** Una ocurrencia por cada día que ocupa la actividad dentro de [desde, hasta]. */
export function expandir(acts, desde, hasta) {
  const out = [];
  for (const a of acts) {
    if (!a || !a.fecha) continue;
    const fin = a.fechaFin && a.fechaFin > a.fecha ? a.fechaFin : a.fecha;
    let d = a.fecha < desde ? desde : a.fecha, n = 0;
    while (d <= fin && d <= hasta && n++ < 400) { out.push({ dia: d, act: a, primero: d === a.fecha, ultimo: d === fin }); d = addDays(d, 1); }
  }
  return out.sort((x, y) => x.dia.localeCompare(y.dia) || String(x.act.hora || "99").localeCompare(String(y.act.hora || "99")));
}

const min = h => { const [a, b] = String(h).split(":").map(Number); return a * 60 + (b || 0); };
function rango(a) { const i = min(a.hora); return [i, a.horaFin && min(a.horaFin) > i ? min(a.horaFin) : i + 60]; }

/** Pares de actividades del día que chocan por horario o por traslado entre regiones. */
export function conflictos(acts, fecha) {
  const L = expandir(acts, fecha, fecha).map(o => o.act).filter(a => a.hora && !a.hecho);
  const out = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const [a1, a2] = rango(L[i]), [b1, b2] = rango(L[j]);
    const cruce = a1 < b2 && b1 < a2;
    const gap = Math.max(b1 - a2, a1 - b2);
    const ri = region(L[i].direccion), rj = region(L[j].direccion);
    const traslado = ri && rj && ri !== rj && gap < TRASLADO_MIN;
    if (cruce || traslado) out.push([L[i].id, L[j].id]);
  }
  return out;
}

/* Mejora E (20-12-2026): al crear o mover una actividad con hora, avisa si ese día hay otra a menos de 90 minutos
   o una obra que inicia o se entrega. Solo avisa: se guarda igual y nunca propone otra fecha. */
const AVISO_MIN = 90;
export function choquesCerca(S, act, idPropio) {
  if (!act || !act.fecha || !act.hora) return [];
  const out = [], [a1, a2] = rango(act), vistos = new Set();
  const L = expandir(((S && S.agenda) || []).filter(a => a && a.id !== idPropio && !a.descartada && a.estado !== "Cancelada"), act.fecha, act.fecha).map(o => o.act);
  for (const a of L) {
    if (!a.hora) continue;
    const [b1, b2] = rango(a);
    if (Math.max(b1 - a2, a1 - b2) < AVISO_MIN) { out.push(`«${a.titulo || a.tipo || "Actividad"}» a las ${a.hora}`); if (a.obraId) vistos.add(a.obraId + "/" + a.tipo); }
  }
  for (const o of (S && S.obras) || []) {
    if (o.id === act.obraId) continue;
    if (o.inicio === act.fecha && !vistos.has(o.id + "/Inicio de obra")) out.push(`inicio de la obra «${o.nombre || "Obra"}»`);
    if (o.termino === act.fecha && !vistos.has(o.id + "/Entrega")) out.push(`entrega de la obra «${o.nombre || "Obra"}»`);
  }
  return out;
}
/** Texto del aviso, o "" si no hay choque. */
export function avisoChoque(S, act, idPropio) {
  const L = choquesCerca(S, act, idPropio);
  return L.length ? `Ojo: ese día también tienes ${L.slice(0, 3).join(", ")}${L.length > 3 ? ` y ${L.length - 3} más` : ""}. Se guardó igual.` : "";
}

function fono(t) {
  let d = String(t || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 9) d = "56" + d;
  if (d.length === 8) d = "569" + d;
  return d;
}
const gdate = (f, h) => f.replace(/-/g, "") + (h ? "T" + h.replace(":", "") + "00" : "");

export function enlaces(act, cliente) {
  const tel = fono(cliente && cliente.telefono);
  const dir = act.direccion || "";
  const nombre = cliente && cliente.nombre ? " " + String(cliente.nombre).split(" ")[0] : "";
  const tipo = String(act.tipo || "actividad").toLowerCase(), art = ARTICULO[act.tipo] || "la";
  const msg = `Hola${nombre}, le confirmo ${art} ${tipo} del ${fdate(act.fecha, true)}${act.hora ? " a las " + act.hora : ""}${dir ? " en " + dir : ""}. Saludos, Nicolás Vergara, DrycoChile`;
  let dates;
  if (act.hora) {
    const fin = act.horaFin && min(act.horaFin) > min(act.hora) ? act.horaFin : (() => { const m = min(act.hora) + 60; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); })();
    dates = gdate(act.fecha, act.hora) + "/" + gdate(act.fechaFin || act.fecha, fin);
  } else dates = gdate(act.fecha) + "/" + gdate(addDays(act.fechaFin || act.fecha, 1));
  const q = new URLSearchParams({ action: "TEMPLATE", text: act.titulo || "", dates, details: act.notas || "", location: dir, ctz: "America/Santiago" });
  return {
    tel: tel ? "tel:+" + tel : "",
    whatsapp: tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : "",
    maps: dir ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(dir) : "",
    waze: dir ? "https://waze.com/ul?q=" + encodeURIComponent(dir) : "",
    gcal: "https://calendar.google.com/calendar/render?" + q.toString().replace(/\+/g, "%20").replace(/dates=(\w+)%2F(\w+)/, "dates=$1/$2"),
  };
}
