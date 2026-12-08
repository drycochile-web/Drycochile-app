/* Excel (.xlsx) sin librerías externas: lo justo de la API de SheetJS que usa la exportación de la app anterior
   (utils.aoa_to_sheet, encode_cell, decode_range, book_new, book_append_sheet y write). Funciona sin señal. */
const encode_col = c => { let s = ""; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
const decode_col = s => { let c = 0; for (const ch of s) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
const encode_cell = ({ r, c }) => encode_col(c) + (r + 1);
const decode_cell = a => { const m = /^([A-Z]+)(\d+)$/.exec(a); return { c: decode_col(m[1]), r: +m[2] - 1 }; };
const decode_range = ref => { const [a, b] = ref.split(":"); return { s: decode_cell(a), e: decode_cell(b || a) }; };

function aoa_to_sheet(aoa) {
  const ws = {}; let R = 0, C = 0;
  aoa.forEach((row, r) => (row || []).forEach((v, c) => {
    if (v == null || v === "") return;
    ws[encode_cell({ r, c })] = typeof v === "number" && isFinite(v) ? { v, t: "n" } : { v: String(v), t: "s" };
    if (r > R) R = r; if (c > C) C = c;
  }));
  ws["!ref"] = "A1:" + encode_cell({ r: Math.max(R, aoa.length - 1, 0), c: C });
  return ws;
}
const book_new = () => ({ SheetNames: [], Sheets: {} });
function book_append_sheet(wb, ws, name) { name = String(name || "Hoja" + (wb.SheetNames.length + 1)).replace(/[\\/?*[\]:]/g, " ").slice(0, 31); wb.SheetNames.push(name); wb.Sheets[name] = ws; }

const x = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
function sheetXml(ws, fmtIdx) {
  const rows = {};
  for (const k of Object.keys(ws)) { if (k[0] === "!") continue; const { r } = decode_cell(k); (rows[r] = rows[r] || []).push(k); }
  const cols = ws["!cols"] ? `<cols>${ws["!cols"].map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${(c && c.wch) || 10}" customWidth="1"/>`).join("")}</cols>` : "";
  const data = Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => `<row r="${r + 1}">${rows[r].sort((a, b) => decode_cell(a).c - decode_cell(b).c).map(k => {
    const cell = ws[k], st = cell.z ? ` s="${fmtIdx[cell.z]}"` : "";
    return cell.t === "n" ? `<c r="${k}"${st}><v>${cell.v}</v></c>` : `<c r="${k}" t="inlineStr"${st}><is><t xml:space="preserve">${x(cell.v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="${ws["!ref"]}"/>${cols}<sheetData>${data}</sheetData>${ws["!autofilter"] ? `<autoFilter ref="${ws["!autofilter"].ref}"/>` : ""}</worksheet>`;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files) {   /* ZIP sin compresión (método 0): lo abren Excel, Numbers y Google Sheets */
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    parts.push(new Uint8Array(h.buffer), n, d);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), n); off += 30 + n.length + d.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

function write(wb) {
  const fmts = [], fmtIdx = {};
  for (const n of wb.SheetNames) for (const k of Object.keys(wb.Sheets[n])) { const z = k[0] !== "!" && wb.Sheets[n][k].z; if (z && !(z in fmtIdx)) { fmts.push(z); fmtIdx[z] = fmts.length; } }
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((z, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(z)}"/>`).join("")}</numFmts>` : ""}<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${fmts.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${fmts.map((_, i) => `<xf numFmtId="${164 + i}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const N = wb.SheetNames;
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${N.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${N.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${N.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${N.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", styles],
    ...N.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(wb.Sheets[n], fmtIdx)]),
  ]);
}

export const XLSX = { utils: { aoa_to_sheet, encode_cell, decode_cell, decode_range, encode_col, book_new, book_append_sheet }, write };
