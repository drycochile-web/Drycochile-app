/* Dinero: impuesto a la renta (Pro Pyme General), comisión de Flow y pago de gastos fijos, con las reglas de la app actual. */
import { money } from "../util.js";
import { obraPrevista, diaPrevisto } from "./previstos.js";

/** Igual que rentaCard de la app actual: mes y acumulado del año. */
export function renta(M, m) {
  const y = m.slice(0, 4), rt = M.idpcRate(y), A = M.misAnio(y, m), r = M.misMes(m);
  const acc = A.length ? A[A.length - 1].acc : 0, ppmY = A.reduce((s, x) => s + ((x.k && x.k.ppm) || 0), 0);
  const impY = Math.max(0, Math.round(acc * rt / 100)), impM = Math.max(0, Math.round(r.gan * rt / 100));
  return { rt, gan: r.gan, impM, despues: r.gan - impM, acc, impY, ppmY, saldo: impY - ppmY, A };
}

/** Igual que la acción «Registrar comisión» de la app actual. */
export function comisionFlow(M, cobro, today) {
  const pct = M.flowRate(), total = Math.round(+cobro.monto * pct / 100 * 1.19);
  const g = { documento: "Factura", fecha: cobro.fecha || today, total, ivaManual: null, folio: null, porRecibir: "Sí", proveedor: "Flow", categoria: "Otros", obraId: cobro.obraId || null, comisionDe: cobro.id, ret: 0,
    descripcion: "Comisión de Flow por el cobro de " + money(cobro.monto) + ". Estimada al " + String(pct).replace(".", ",") + " % + IVA: ajústala con la liquidación de Flow." };
  const k = M.gastoNum(g); g.monto = k.neto; g.iva = k.iva; g.ret = k.ret;
  return g;
}

/** Gasto que registra el pago de un gasto fijo. La fecha es hoy (la app no propone otras fechas). */
export function pagoFijo(M, f, m, today) {
  const g = { fijoId: f.id, descripcion: (f.nombre || "Gasto fijo") + ", " + M.mesLabel(m, true), categoria: f.categoria || "Administración", documento: f.documento || "Factura", total: Math.round(+f.monto || 0), proveedor: f.proveedor || null, fecha: today, porRecibir: "No", ivaManual: null, obraId: null, obraOrigenId: null };
  const k = M.gastoNum(g); g.monto = k.neto; g.iva = k.iva; g.ret = k.ret;
  return g;
}

/** Meses con movimientos, del actual hacia atrás. */
export function MESES_DINERO(S, today) {
  const fs = [...(S.cobros || []), ...(S.gastos || [])].map(x => String(x.fecha || "").slice(0, 7)).filter(x => /^\d{4}-\d{2}$/.test(x));
  const ini = fs.length ? fs.sort()[0] : today.slice(0, 7), out = [];
  let [y, mo] = today.slice(0, 7).split("-").map(Number);
  while (true) { const k = `${y}-${String(mo).padStart(2, "0")}`; out.push(k); if (k <= ini || out.length > 60) break; mo--; if (!mo) { mo = 12; y--; } }
  return out;
}

/* ---------- Mis números por caja (opción A elegida por Nicolás el 10-12-2026) ----------
   Cada pago de un cobro cuenta como venta (neto) el mes en que entra, sea de una obra terminada o no, con o sin factura.
   Los gastos cuentan el mes en que se pagan: los de una obra son costos directos; los demás, gastos generales.
   «Salida de bodega» y «Saldo de otra obra» no son pagos y no cuentan. La venta de productos y los gastos generales
   (con fijos anuales y estimados) se toman tal como los calcula el motor. orig = misMes del motor. */
const IVA_V = 0.19;
function cobroNeto(S, x) {
  const o = x.obraId && (S.obras || []).find(y => y.id === x.obraId);
  const doc = x.doc || (o && o.conIva === "No" ? "Sin documento" : "Factura"), t = Math.round(+x.monto || 0);
  if (x.tipo === "IVA" && doc !== "Sin documento") return { neto: 0, iva: t, total: t, doc };
  if (x.ivaAparte === "Sí" || doc === "Sin documento") return { neto: t, iva: 0, total: t, doc };
  const n = Math.round(t / (1 + IVA_V)); return { neto: n, iva: t - n, total: t, doc };
}
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/* Un gasto con fecha posterior a hoy está agendado, no pagado: no cuenta todavía y se informa aparte (12-12-2026). */
export function misMesCaja(M, m, orig, hoy = hoyLocal()) {
  const S = M.S, r0 = orig(m), obra = id => (S.obras || []).find(o => o.id === id);
  const cli = id => ((S.clientes || []).find(c => c.id === id) || {}).nombre || "";
  const V = [];
  for (const x of S.cobros || []) {
    if (x.estado === "Pendiente" || String(x.fecha || "").slice(0, 7) !== m) continue;
    const n = cobroNeto(S, x), o = x.obraId && obra(x.obraId);
    V.push({ c: "cobros", id: x.id, fecha: x.fecha, doc: n.doc, folio: x.documento || "", quien: o ? o.nombre || "Obra" : cli(x.clienteId) || "Sin obra ni cliente", det: x.tipo || "", neto: n.neto, iva: n.iva, total: n.total, obraId: o ? o.id : null });
  }
  (r0.OV || []).filter(v => v.c === "ventas").forEach(v => V.push(v));
  V.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const deObra = (S.gastos || []).filter(g => String(g.fecha || "").slice(0, 7) === m && g.obraId && obra(g.obraId) && g.documento !== "Salida de bodega" && g.documento !== "Saldo de otra obra");
  const agendados = deObra.filter(g => String(g.fecha) > hoy);
  const dir = deObra.filter(g => String(g.fecha) <= hoy)
    .map(g => { const k = M.gastoNum(g), o = obra(g.obraId); return { c: "gastos", id: g.id, fecha: g.fecha, doc: k.doc, quien: g.proveedor || g.descripcion || g.categoria || "Gasto", det: [o.nombre, g.categoria].filter(Boolean).join(" · "), cat: g.categoria || "Otros", obra: o.id, neto: k.neto, iva: k.iva, total: k.total }; })
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const OBm = new Map();
  const ob = id => { if (!OBm.has(id)) { const o = obra(id); OBm.set(id, { id, nombre: o.nombre || "Obra", venta: 0, costo: 0, G: [] }); } return OBm.get(id); };
  V.filter(v => v.obraId).forEach(v => { ob(v.obraId).venta += v.neto; });
  dir.forEach(g => { const x = ob(g.obra); x.costo += g.neto; x.G.push(g); });
  const OB = [...OBm.values()].map(o => ({ ...o, gan: o.venta - o.costo })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const sum = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0);
  const ventas = sum(V, v => v.neto), cd = sum(dir, g => g.neto), cg = r0.cg, mb = ventas - cd, gan = mb - cg;
  const conDoc = sum(V.filter(v => v.doc !== "Sin documento"), v => v.neto);
  return { ...r0, m, V, OV: V.filter(v => !v.obraId), OB, dir, ventas, cd, cg, mb, gan, mbp: ventas ? mb / ventas : 0, ganp: ventas ? gan / ventas : 0, conDoc, sinDoc: ventas - conDoc, porCaja: true,
    agendados, cdAgendado: sum(agendados, g => M.gastoNum(g).neto) };
}
export function misAnioCaja(M, y, hasta, orig, hoy) {
  const out = []; let acc = 0;
  for (let i = 1; i <= 12; i++) { const m = y + "-" + String(i).padStart(2, "0"); if (m > hasta) break; const r = misMesCaja(M, m, orig, hoy); acc += r.gan; r.acc = acc; out.push(r); }
  return out;
}

/* ---------- Caja disponible hoy (12-12-2026) ----------
   La caja de hoy suma solo lo que ya pasó: cobros pagados, ventas pagadas, gastos y movimientos de caja con fecha hasta hoy.
   Un gasto con fecha futura está agendado: no baja la caja de hoy y sale en la proyección el día que se paga.
   movs = cada movimiento que suma la caja de hoy, para mostrar de dónde sale el monto. origProy = proyCaja del motor. */
const MOV_ENT = { "Aporte del dueño": 1, "Ajuste de caja (suma)": 1 };
const MOV_SAL = { "Retiro de utilidades": 1, "Pago de impuestos (F29)": 1, "Ajuste de caja (resta)": 1 };
function cajaItems(M) {
  const S = M.S, nom = (col, id) => ((S[col] || []).find(x => x.id === id) || {}).nombre || "";
  const I = [];
  for (const x of S.cobros || []) if (M.pagado(x) && x.fecha) I.push({ c: "cobros", id: x.id, f: x.fecha, tipo: "ent", m: Math.round(+x.monto || 0), q: nom("obras", x.obraId) || nom("clientes", x.clienteId) || "Cobro", d: x.tipo || "Cobro" });
  for (const v of S.ventas || []) if (v.estado !== "Pendiente de pago" && v.fecha) I.push({ c: "ventas", id: v.id, f: v.fecha, tipo: "ent", m: Math.round((+v.cantidad || 0) * (+v.precioUnit || 0) + (+v.despacho || 0)), q: v.producto || nom("clientes", v.clienteId) || "Venta", d: "Venta" });
  for (const g of S.gastos || []) if (g.fecha && g.documento !== "Saldo de otra obra" && g.documento !== "Salida de bodega") I.push({ c: "gastos", id: g.id, f: g.fecha, tipo: "sal", m: Math.round(M.gastoNum(g).total || 0), q: g.proveedor || g.categoria || "Gasto", d: [g.categoria, nom("obras", g.obraId)].filter(Boolean).join(", ") });
  for (const x of S.movcaja || []) if (x.fecha && (MOV_ENT[x.tipo] || MOV_SAL[x.tipo])) I.push({ c: "movcaja", id: x.id, f: x.fecha, tipo: MOV_ENT[x.tipo] ? "ent" : "sal", m: Math.round(+x.monto || 0), q: x.tipo, d: x.nota || "" });
  return I.filter(x => x.m > 0);
}
const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export function cajaHoy(M, origProy, hoy = hoyLocal()) {
  const P = origProy(), I = cajaItems(M), S = M.S;
  const movs = I.filter(x => x.f <= hoy).sort((a, b) => b.f.localeCompare(a.f));
  const caja = movs.reduce((s, x) => s + (x.tipo === "ent" ? x.m : -x.m), 0);
  const fut = I.filter(x => x.f > hoy).map(x => ({ ...x, q: (x.c === "gastos" ? "Gasto agendado · " : "") + x.q, o: [x.c, x.id] }));
  /* obras sin fecha con mes previsto (12-12-2026): sus cobros, costos previstos y gastos sin fecha caen en ese mes, no hoy */
  const obra = id => (S.obras || []).find(o => o.id === id), cob = id => (S.cobros || []).find(c => c.id === id);
  const prevDe = x => { if (!x.o) return null; if (x.o[0] === "obras") return obraPrevista(obra(x.o[1])) ? obra(x.o[1]) : null; if (x.o[0] === "cobros") { const c = cob(x.o[1]); return c && !c.vence && obraPrevista(obra(c.obraId)) ? obra(c.obraId) : null; } return null; };
  const E = (P.B || []).flatMap(b => b.L).map(x => { const o = prevDe(x); if (!o) return x;
    const fin = x.o[0] === "obras" ? /^Mano de obra/.test(x.q) : !/Anticipo/.test(cob(x.o[1]).tipo || ""); return { ...x, f: diaPrevisto(o, fin, hoy) }; });
  const ya = new Set(E.filter(x => x.o).map(x => x.o.join("/")));
  for (const c of S.cobros || []) { const o = obra(c.obraId);
    if (!M.pagado(c) && !c.vence && obraPrevista(o) && !ya.has("cobros/" + c.id) && +c.monto > 0) E.push({ f: diaPrevisto(o, !/Anticipo/.test(c.tipo || ""), hoy), tipo: "ent", q: (c.tipo || "Cobro") + " · " + (o.nombre || "Obra"), m: Math.round(+c.monto), o: ["cobros", c.id] }); }
  for (const g of S.gastos || []) { const o = obra(g.obraId);
    if (g.fecha || !o || o.estado === "Terminada" || g.documento === "Saldo de otra obra" || g.documento === "Salida de bodega") continue;
    const f = obraPrevista(o) ? diaPrevisto(o, g.categoria === "Mano de obra", hoy) : o.inicio && o.inicio > hoy ? o.inicio : hoy;
    E.push({ f, tipo: "sal", q: "Gasto sin fecha · " + (g.proveedor || g.categoria || "Gasto") + ", " + (o.nombre || "Obra"), m: Math.round(M.gastoNum(g).total || 0), o: ["gastos", g.id], id: g.id }); }
  let acc = caja;
  const B = (P.B || []).map((b, i) => {
    const a = i ? masDias(hoy, b.r[0]) : hoy, z = masDias(hoy, b.r[1]);
    const L = [...E.filter(x => x.m > 0 && x.f >= a && x.f <= z), ...fut.filter(x => (i ? x.f >= a : x.f > hoy) && x.f <= z)].sort((x, y) => x.f.localeCompare(y.f));
    const ent = L.filter(x => x.tipo === "ent").reduce((s, x) => s + x.m, 0), sal = L.filter(x => x.tipo === "sal").reduce((s, x) => s + x.m, 0);
    acc += ent - sal; return { ...b, L, ent, sal, fin: acc };
  });
  return { ...P, caja, B, movs };
}

/* ---------- Próximos pagos (30-12-2026) ----------
   Cada pago pendiente que todavía no vence, uno por uno y con su fecha. Antes una obra con una parte por vencer mostraba solo
   el total, sin fecha y al final de la pantalla; y si ya debía una parte, el resto no aparecía en ninguna lista.
   cuando: «fecha» (la del cobro), «inicio» o «termino» (las de la obra, si el cobro no tiene fecha), «mes» (solo mes previsto) o vacío. */
export function proximosCobros(M, hoy) {
  const S = M.S, out = [], pend = x => x.estado === "Pendiente" && +x.monto > 0;
  const nom = (c, id) => ((S[c] || []).find(y => y.id === id) || {}).nombre || "";
  for (const x of M.porCobrarRes()) {
    if (x.c === "cobros") {
      if (x.exig > 0) continue;
      const c = S.cobros.find(y => y.id === x.id) || {};
      out.push({ c: "cobros", id: x.id, quien: x.quien, tipo: c.tipo || "Cobro", monto: x.monto, f: c.vence || "", cuando: c.vence ? "fecha" : "", mes: "" }); continue;
    }
    if (x.ter) continue;
    const o = S.obras.find(y => y.id === x.id), P = S.cobros.filter(c => c.obraId === o.id && pend(c));
    if (!P.length) { out.push({ c: "obras", id: o.id, quien: x.quien, tipo: "Sin pagos registrados", monto: x.monto, f: "", cuando: "", mes: "" }); continue; }
    for (const c of P) {
      if (c.vence && c.vence <= hoy) continue;
      const ini = /Anticipo/.test(c.tipo || ""), fo = ini ? o.inicio : o.termino, mes = obraPrevista(o) ? o.mesPrevisto : "";
      out.push({ c: "cobros", id: c.id, quien: o.nombre || nom("clientes", c.clienteId) || "Obra", tipo: c.tipo || "Cobro", monto: Math.round(+c.monto),
        f: c.vence || fo || "", cuando: c.vence ? "fecha" : fo ? (ini ? "inicio" : "termino") : mes ? "mes" : "", mes: c.vence || fo ? "" : mes });
    }
  }
  const k = x => x.f ? "0" + x.f : x.mes ? "1" + x.mes : "2";
  return out.sort((a, b) => k(a).localeCompare(k(b)) || a.quien.localeCompare(b.quien, "es"));
}
/** Totales de la pantalla Cobros: lo que ya se debe, lo que se espera en 30 días y todo lo pendiente. */
export function totalPorCobrar(M, hoy) {
  const sum = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0), R = M.porCobrarRes(), z = masDias(hoy, 30);
  return { ahora: sum(R, x => x.exig), d30: sum(proximosCobros(M, hoy).filter(x => x.f && x.f <= z), x => x.monto), total: sum(R, x => x.monto) };
}
