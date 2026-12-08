/* SII: lee el detalle del Registro de Compras y Ventas (CSV descargado) y lo cuadra con lo registrado en la app. */
import { fold } from "../util.js";

const COL = {
  tipoDoc: h => /^tipo ?doc/.test(h),
  rut: h => /^rut/.test(h),
  razon: h => /razon social/.test(h),
  folio: h => /^folio/.test(h),
  fecha: h => /fecha (docto|documento|emision)/.test(h),
  exento: h => /monto exento/.test(h),
  neto: h => /monto neto/.test(h),
  iva: h => /monto iva( recuperable)?$/.test(h),
  total: h => /monto total/.test(h),
};
const num = v => { const s = String(v ?? "").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, ""); const n = parseFloat(s.replace(",", ".")); return Number.isFinite(n) ? Math.round(n) : 0; };
function fecha(v) {
  const s = String(v || "").trim().slice(0, 10);
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return s;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}
const digitos = f => String(f ?? "").replace(/\D/g, "").replace(/^0+/, "");

export function parseRCV(texto) {
  const lineas = String(texto || "").replace(/^﻿/, "").split(/\r?\n/).filter(l => l.trim());
  if (!lineas.length) return { tipo: null, docs: [] };
  const sep = (lineas[0].match(/;/g) || []).length >= (lineas[0].match(/,/g) || []).length ? ";" : ",";
  const head = lineas[0].split(sep).map(h => fold(h).replace(/[._]/g, " ").replace(/\s+/g, " ").trim());
  const idx = {};
  for (const [k, f] of Object.entries(COL)) idx[k] = head.findIndex(f);
  if (idx.folio < 0 || idx.total < 0) return { tipo: null, docs: [] };
  const tipo = head.some(h => /proveedor|compra/.test(h)) ? "compras" : head.some(h => /cliente|venta/.test(h)) ? "ventas" : null;
  const docs = lineas.slice(1).map(l => {
    const c = l.split(sep), g = k => (idx[k] >= 0 ? (c[idx[k]] ?? "").trim() : "");
    return { tipoDoc: g("tipoDoc"), rut: g("rut"), razon: g("razon"), folio: digitos(g("folio")), fecha: fecha(g("fecha")), exento: num(g("exento")), neto: num(g("neto")), iva: num(g("iva")), total: num(g("total")) };
  }).filter(d => d.folio);
  return { tipo, docs };
}

/** Cuadra los documentos del SII con los de la app (libro del mes: contaMes(m).C o .V). Solo cuentan los de la app con folio. */
export function cuadrar(sii, app) {
  const conFolio = app.filter(a => digitos(a.folio) && (a.doc === "Factura" || +a.iva > 0 || /factura/i.test(a.folio)));
  const usados = new Set(), ok = [], diferencias = [], faltanEnApp = [];
  for (const d of sii) {
    const a = conFolio.find(x => !usados.has(x.id) && digitos(x.folio) === d.folio);
    if (!a) { faltanEnApp.push(d); continue; }
    usados.add(a.id);
    (Math.abs((+a.total || 0) - d.total) <= 1 ? ok : diferencias).push({ sii: d, app: a });
  }
  return { ok, diferencias, faltanEnApp, faltanEnSII: conFolio.filter(a => !usados.has(a.id)) };
}

export function gastoDesdeSII(d) {
  return { documento: "Factura", folio: d.folio, proveedor: d.razon || null, fecha: d.fecha, total: d.total, categoria: "Materiales", descripcion: "Cargado desde el Registro de Compras del SII" + (d.rut ? ` (RUT ${d.rut})` : "") };
}
