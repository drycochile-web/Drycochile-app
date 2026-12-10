/* Pedidos de materiales por obra: lista sugerida, totales, texto para el proveedor, control de costo y compra al pagar.
   Cálculo puro (sin pantalla). Los precios del catálogo van con IVA; el costo previsto de la obra es neto. */
const IVA = 1.19;
const ACTIVA = { "Programada": 1, "En curso": 1 };
const SIN_PROV = "Sin proveedor";

/** Número desde lo que escribe la persona: «2,5», «$12.500», 3. Vacío o inválido → 0. */
function num(v) {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  let s = String(v ?? "").replace(/[$\s]/g, "");
  if (!s) return 0;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");   /* miles con punto */
  s = s.replace(",", ".");
  const n = Number(s);
  return isFinite(n) ? n : 0;
}
const fmt = n => String(Math.round(n * 100) / 100).replace(".", ",");
const esMl = m => /^ml$/i.test(String(m.rendUnidad || "").trim());

export function sistemasPedido(S) {
  const set = new Set();
  for (const m of S.materiales || []) if (m.sistema && m.sistema !== "General") set.add(m.sistema);
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

export function numLinea(l) {
  const cantidad = Math.max(0, num(l && l.cantidad)), precio = Math.max(0, num(l && l.precio));
  return { cantidad, precio, subtotal: cantidad * precio };
}
export function totalPedido(p) {
  return Math.round(((p && p.lineas) || []).reduce((s, l) => s + numLinea(l).subtotal, 0));
}

/** Borradores sugeridos, uno por proveedor. Materiales del sistema y, si hay metros lineales, los «General» que rinden por ml. */
export function sugerirPedidos(S, { obraId, sistema, m2, ml, merma }) {
  const M2 = Math.max(0, num(m2)), ML = Math.max(0, num(ml)), f = 1 + Math.max(0, num(merma)) / 100;
  const mats = (S.materiales || []).filter(m => m.sistema === sistema || (ML > 0 && m.sistema === "General" && esMl(m) && num(m.rendimiento) > 0));
  const grupos = new Map();
  for (const m of mats) {
    const rend = num(m.rendimiento), base = esMl(m) ? ML : M2;
    const necesaria = rend > 0 ? Math.ceil(Math.round(base * f / rend * 1e6) / 1e6) : null;
    const bodega = Math.max(0, num(m.stock));
    const linea = { materialId: m.id, nombre: m.nombre || "", unidad: m.unidad || "", necesaria, bodega, cantidad: necesaria == null ? 0 : Math.max(0, necesaria - bodega), precio: Math.round(num(m.precio)) };
    const prov = String(m.proveedor || "").trim() || SIN_PROV;
    if (!grupos.has(prov)) grupos.set(prov, []);
    grupos.get(prov).push(linea);
  }
  return [...grupos.entries()]
    .filter(([, L]) => L.some(l => l.cantidad > 0 || l.necesaria == null))   /* todo cubierto por la bodega: no hay nada que pedir */
    .sort(([a], [b]) => (a === SIN_PROV) - (b === SIN_PROV) || a.localeCompare(b, "es"))
    .map(([proveedor, lineas]) => {
      const p = { obraId, proveedor, estado: "Borrador", sistema, lineas: lineas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")) };
      p.total = totalPedido(p);
      return p;
    });
}

export function nombreProveedor(s) {
  const t = String(s || "").split(/ \(| · /)[0].trim();
  return t || SIN_PROV;
}
export function telProveedor(s) {
  const m = String(s || "").match(/\+?56[\s\d]{8,13}|\b9[\s\d]{8,10}\b/);
  if (!m) return "";
  let d = m[0].replace(/\D/g, "");
  if (d.length === 9 && d[0] === "9") d = "56" + d;
  return /^569\d{8}$/.test(d) ? d : "";
}

export function textoProveedor(p, obra) {
  const L = (p.lineas || []).filter(l => numLinea(l).cantidad > 0).map(l => `• ${fmt(numLinea(l).cantidad)} ${[l.unidad, l.nombre].filter(Boolean).join(" ")}`);
  const dir = [obra && obra.direccion, obra && obra.comuna].filter(Boolean).join(", ");
  return ["Hola, te escribe Nicolás Vergara de Drycochile. Necesito estos materiales:", ...L, dir ? `Entrega en ${dir}.` : "", "¡Gracias!"].filter(Boolean).join("\n");
}

/** Costo de materiales previsto contra lo comprado más lo pedido sin compra todavía (neto). */
export function controlPedidos(M, o, pedidos) {
  const p = M.costoPrev(o), r = M.costoReal(o);
  const prev = p && p.tot > 0 ? Math.round(p.mat || 0) : 0, real = Math.round(r.mat || 0);
  const enPedidos = Math.round((pedidos || []).filter(x => x.obraId === o.id && !x.gastoId).reduce((s, x) => s + totalPedido(x), 0) / IVA);
  const total = real + enPedidos;
  if (!(prev > 0)) return { prev: 0, real, enPedidos, total, pct: null, nivel: "sin" };
  const pct = total / prev;
  return { prev, real, enPedidos, total, pct, nivel: pct > 1 ? "bad" : pct >= 0.85 ? "warn" : "ok" };
}

export function compraDePedido(p, pago, obra) {
  const det = (p.lineas || []).filter(l => numLinea(l).cantidad > 0).map(l => `${fmt(numLinea(l).cantidad)} ${[l.unidad, l.nombre].filter(Boolean).join(" ")}`).join(", ");
  return { total: pago.total, documento: pago.documento, fecha: pago.fecha, folio: pago.folio ?? null, porRecibir: pago.porRecibir || "No",
    categoria: "Materiales", obraId: (obra && obra.id) || p.obraId, proveedor: nombreProveedor(p.proveedor), pedidoId: p.id,
    ivaManual: null, obraOrigenId: null, descripcion: ("Pedido de materiales: " + det).slice(0, 300) };
}

export function sobranteOps(S, sobrantes) {
  const out = [];
  for (const [id, v] of Object.entries(sobrantes || {})) {
    const q = Math.max(0, num(v)), m = (S.materiales || []).find(x => x.id === id);
    if (m && q > 0) out.push({ c: "materiales", id, data: { stock: Math.round((num(m.stock) + q) * 100) / 100 } });
  }
  return out;
}

export function pedidosSinPagar(S) {
  const out = [];
  for (const o of S.obras || []) {
    if (!ACTIVA[o.estado]) continue;
    const n = (S.pedidos || []).filter(p => p.obraId === o.id && p.estado === "Borrador").length;
    if (n) out.push({ obra: o, n });
  }
  return out;
}
