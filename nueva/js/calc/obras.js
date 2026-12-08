/* Obras: presupuesto contra gasto real (reglas de la app actual) y adicionales. */
const ORDEN = { "En curso": 0, "Programada": 1, "Pausada": 2, "Terminada": 3 };

/** Previsto y real por partida. Nivel: ok (<85 %), warn (85–100 %), bad (>100 %), sin (sin previsto). */
export function partidas(M, o) {
  const p = M.costoPrev(o), r = M.costoReal(o), res = M.obraRes(o);
  const prev = p && p.tot > 0 ? { mat: Math.round(p.mat || 0), mo: Math.round(p.mo || 0), tot: Math.round(p.tot) } : null;
  const real = { mat: Math.round(r.mat), mo: Math.round(r.mo), tot: Math.round(r.tot), cat: res.cat || {} };
  if (!prev) return { prev, real, pct: null, nivel: "sin" };
  const pct = real.tot / prev.tot;
  return { prev, real, pct, nivel: pct > 1 ? "bad" : pct >= 0.85 ? "warn" : "ok" };
}

/** Cambio a guardar en la obra al agregar un adicional aprobado por el cliente, o null si no hay monto. */
export function adicional(o, { desc, neto, fecha }) {
  const n = Math.round(+neto || 0);
  if (!(n > 0)) return null;
  return { neto: Math.round(+o.neto || 0) + n, adicionales: [...(o.adicionales || []), { desc: desc || "Adicional", neto: n, fecha }] };
}

export function ordenarObras(L) {
  return L.slice().sort((a, b) => (ORDEN[a.estado] ?? 4) - (ORDEN[b.estado] ?? 4) || String(a.inicio || "9999").localeCompare(String(b.inicio || "9999")) || String(a.nombre || "").localeCompare(String(b.nombre || "")));
}
