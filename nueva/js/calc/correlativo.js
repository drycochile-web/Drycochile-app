/* Mejora A (20-12-2026): el número de cotización sale solo de config «correlativo» (campo «siguiente»).
   Al crear una cotización, incluso en borrador, se relee el correlativo, se reserva el número y se sube «siguiente».
   Antes de guardar se valida que «cot-N» no exista; si existe, se toma el siguiente libre y se avisa. */
const num = v => parseInt(String(v ?? "").replace(/\D/g, ""), 10) || 0;

/** Números ya usados: por su campo «numero» y por su id «cot-N». */
export function usados(S) {
  const u = new Set();
  for (const c of (S && S.cotizaciones) || []) {
    const n = num(c.numero); if (n) u.add(n);
    const m = /^cot-(\d+)$/.exec(String(c.id || "")); if (m) u.add(+m[1]);
  }
  return u;
}
const cfgDe = S => ((S && S.config) || []).find(x => x.id === "correlativo") || null;

/** Número que se propone para una cotización nueva. */
export function siguienteCot(S) {
  const u = usados(S), cfg = cfgDe(S);
  let n = cfg && +cfg.siguiente > 0 ? +cfg.siguiente : (u.size ? Math.max(...u) + 1 : 1);
  while (u.has(n)) n++;
  return n;
}

/** Reserva el número pedido (o el siguiente libre si ya existe). Devuelve el id «cot-N», lo que va a config y el aviso. */
export function reservarCot(S, pedido) {
  const u = usados(S), cfg = cfgDe(S), sig = cfg && +cfg.siguiente > 0 ? +cfg.siguiente : 0;
  const p = num(pedido);
  let n = p || siguienteCot(S), aviso = "";
  if (u.has(n)) {
    let k = Math.max(n, sig); while (u.has(k)) k++;
    aviso = `La COT ${n} ya existe: esta quedó como COT ${k}`;
    n = k;
  }
  return { numero: String(n), id: "cot-" + n, config: { siguiente: Math.max(sig, n + 1) }, aviso };
}
