/* Análisis: rentabilidad de obras por servicio, comuna y origen, y registros duplicados. Ganancia = neto − gastos (motor.obraCalc, igual que la app anterior). */
import { fold } from "../util.js";

const SIN = "Sin dato";
function origenDe(S, o) {
  const cli = (S.clientes || []).find(c => c.id === o.clienteId) || {};
  const sol = (S.solicitudes || []).find(s => s.clienteId && s.clienteId === o.clienteId && s.origen);
  return (sol && sol.origen) || cli.origen || SIN;
}
function agrupar(filas, key) {
  const m = new Map();
  for (const f of filas) {
    const k = String(f[key] || "").trim() || SIN, g = m.get(k) || { k, n: 0, neto: 0, gastos: 0, ganancia: 0 };
    g.n++; g.neto += f.neto; g.gastos += f.gastos; g.ganancia += f.ganancia; m.set(k, g);
  }
  return [...m.values()].map(g => ({ ...g, margen: g.neto ? g.ganancia / g.neto : 0 }))
    .sort((a, b) => (a.k === SIN) - (b.k === SIN) || b.ganancia - a.ganancia);
}
/* Por defecto solo obras terminadas (resultado final); { todas: true } incluye las en curso. */
export function rentabilidad(S, M, { todas = false } = {}) {
  const filas = (S.obras || []).filter(o => todas || o.estado === "Terminada").map(o => {
    const c = M.obraCalc(o);
    return { servicio: o.servicio, comuna: o.comuna, origen: origenDe(S, o), neto: +o.neto || 0, gastos: c.gastos, ganancia: c.ganancia };
  });
  const total = agrupar(filas.map(f => ({ ...f, t: "Total" })), "t")[0] || { k: "Total", n: 0, neto: 0, gastos: 0, ganancia: 0, margen: 0 };
  return { servicio: agrupar(filas, "servicio"), comuna: agrupar(filas, "comuna"), origen: agrupar(filas, "origen"), total };
}

const tel = t => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 8 ? d.slice(-8) : ""; };
const mail = e => String(e || "").trim().toLowerCase();
const nom = n => fold(n).replace(/\s+/g, " ").trim();
/* Une registros que comparten teléfono (8 últimos dígitos), correo o nombre (sin tildes ni mayúsculas). */
function grupos(L, claves) {
  const padre = L.map((_, i) => i), raiz = i => padre[i] === i ? i : (padre[i] = raiz(padre[i]));
  for (const [f, junto = () => true] of claves) {
    const vistos = new Map();
    L.forEach((x, i) => {
      const k = f(x); if (!k) return;
      for (const j of vistos.get(k) || []) if (junto(L[j], x)) padre[raiz(i)] = raiz(j);
      vistos.set(k, [...(vistos.get(k) || []), i]);
    });
  }
  const m = new Map();
  L.forEach((x, i) => { const r = raiz(i); m.set(r, [...(m.get(r) || []), x]); });
  return [...m.values()].filter(g => g.length > 1).map(g => ({ ids: g.map(x => x.id), nombres: g.map(x => x.nombre || "(sin nombre)") }));
}
const dias = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 864e5);
/* una persona y su comunidad o empresa suelen compartir teléfono o correo (la persona es el contacto): eso no es duplicado */
const persona = c => !c.tipo || /persona|particular/i.test(c.tipo);
const mismoTipo = (a, b) => persona(a) === persona(b);
const cerca = (a, b) => !a.fecha || !b.fecha || dias(a.fecha, b.fecha) <= 14;
export function duplicados(S) {
  return {
    clientes: grupos(S.clientes || [], [[c => tel(c.telefono), mismoTipo], [c => mail(c.email), mismoTipo], [c => nom(c.nombre)]]),
    solicitudes: grupos(S.solicitudes || [], [[s => tel(s.telefono), cerca], [s => mail(s.email), cerca]]),
  };
}
