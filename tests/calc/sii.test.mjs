import test from "node:test";
import assert from "node:assert/strict";
import { parseRCV, cuadrar, gastoDesdeSII } from "../../nueva/js/calc/sii.js";

const COMPRAS = `Nro;Tipo Doc;Tipo Compra;RUT Proveedor;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Fecha Acuse;Monto Exento;Monto Neto;Monto IVA Recuperable;Monto Iva No Recuperable;Codigo IVA No Rec.;Monto Total
1;33;Del Giro;76123456-7;Proveedor Uno SpA;73398;04/11/2026;04/11/2026 10:00:00;;0;213402;40546;0;;253948
2;33;Del Giro;77111222-3;Proveedor Dos Ltda;555;10/11/2026;10/11/2026 11:00:00;;0;100000;19000;0;;119000
3;61;Del Giro;77111222-3;Proveedor Dos Ltda;556;12/11/2026;12/11/2026 11:00:00;;0;10000;1900;0;;11900`;
const VENTAS = `Nro,Tipo Doc,Tipo Venta,Rut cliente,Razon Social,Folio,Fecha Docto,Fecha Recepcion,Fecha Acuse Recibo,Fecha Reclamo,Monto Exento,Monto Neto,Monto IVA,Monto total
1,33,Del Giro,11111111-1,Cliente,13,2026-11-02,,,,0,300000,57000,357000`;

test("lee el detalle de compras del RCV (punto y coma, fechas dd/mm/aaaa)", () => {
  const r = parseRCV(COMPRAS);
  assert.equal(r.tipo, "compras"); assert.equal(r.docs.length, 3);
  assert.deepEqual(r.docs[0], { tipoDoc: "33", rut: "76123456-7", razon: "Proveedor Uno SpA", folio: "73398", fecha: "2026-11-04", exento: 0, neto: 213402, iva: 40546, total: 253948 });
  assert.equal(r.docs[2].tipoDoc, "61");
});
test("lee el detalle de ventas (coma, fechas aaaa-mm-dd)", () => {
  const r = parseRCV(VENTAS);
  assert.equal(r.tipo, "ventas"); assert.equal(r.docs[0].folio, "13"); assert.equal(r.docs[0].total, 357000);
});
test("archivo que no es del RCV", () => {
  assert.equal(parseRCV("hola;mundo\n1;2").docs.length, 0);
});
test("cuadrar: coincide por folio, diferencias de monto y faltantes de cada lado", () => {
  const sii = parseRCV(COMPRAS).docs;
  const app = [
    { id: "g1", doc: "Factura", folio: "73398", total: 253948, quien: "MUK", fecha: "2026-11-04" },
    { id: "g2", doc: "Factura", folio: "555", total: 118000, quien: "Dos", fecha: "2026-11-10" },
    { id: "g3", doc: "Factura", folio: "999", total: 50000, quien: "Tres", fecha: "2026-11-20" },
    { id: "g4", doc: "Boleta", folio: "", total: 10000, quien: "Sodimac", fecha: "2026-11-21" },
  ];
  const R = cuadrar(sii, app);
  assert.deepEqual(R.ok.map(x => x.app.id), ["g1"]);
  assert.deepEqual(R.diferencias.map(x => [x.app.id, x.sii.total - x.app.total]), [["g2", 1000]]);
  assert.deepEqual(R.faltanEnApp.map(x => x.folio), ["556"]);
  assert.deepEqual(R.faltanEnSII.map(x => x.id), ["g3"]);
});
test("folio de la app con texto se compara por sus dígitos", () => {
  const R = cuadrar(parseRCV(VENTAS).docs, [{ id: "v", doc: "Factura", folio: "Factura N° 13", total: 357000 }]);
  assert.equal(R.ok.length, 1);
});
test("gasto desde un documento del SII", () => {
  const g = gastoDesdeSII(parseRCV(COMPRAS).docs[1]);
  assert.deepEqual(g, { documento: "Factura", folio: "555", proveedor: "Proveedor Dos Ltda", fecha: "2026-11-10", total: 119000, categoria: "Materiales", descripcion: "Cargado desde el Registro de Compras del SII (RUT 77111222-3)" });
});
