import test from "node:test";
import assert from "node:assert/strict";
import { aceptacion, paquete, obraDe } from "../../nueva/js/calc/comercial.js";

const T = "2026-12-08";
const S = {
  clientes: [{ id: "cl", nombre: "Cliente Prueba", direccion: "Calle Falsa 1", comuna: "Ñuñoa" }],
  cotizaciones: [
    { id: "c1", numero: "9001", clienteId: "cl", neto: 1000000, servicio: "Terrazas", m2: 40, estado: "Enviada", paquete: "Edificio", pdf: { proyecto: "Terraza norte · Edificio", garantia: 24 } },
    { id: "c2", numero: "9002", clienteId: "cl", neto: 500000, servicio: "Terrazas", m2: 20, estado: "Enviada", paquete: "Edificio" },
    { id: "c3", numero: "9003", clienteId: "cl", neto: 300000, estado: "Enviada", notas: "Valor sin IVA" },
  ],
  obras: [], solicitudes: [{ id: "s1", cotizacionId: "c1", estado: "Cotizada" }, { id: "s2", cotizacionId: "c2", estado: "En contacto" }],
};
test("paquete: cotizaciones del mismo paquete sin obra", () => {
  assert.deepEqual(paquete(S, S.cotizaciones[0]).map(c => c.id), ["c1", "c2"]);
  assert.deepEqual(paquete(S, S.cotizaciones[2]).map(c => c.id), ["c3"]);
});
test("aceptación de un paquete: obra, cobros 60/40 que suman el total con IVA, tareas y solicitudes", () => {
  const A = aceptacion(S, [S.cotizaciones[0], S.cotizaciones[1]], { por: "Ana", medio: "WhatsApp", fecha: T, ant: 60, prev: 900000, mo: 300000, inicio: "" }, T);
  assert.equal(A.obra.nombre, "Edificio · Cliente Prueba".replace(" · Cliente Prueba", ""));
  assert.equal(A.obra.neto, 1500000); assert.equal(A.obra.conIva, "Sí"); assert.equal(A.obra.costoPrevisto, 900000); assert.equal(A.obra.moPrevista, 300000);
  assert.deepEqual(A.obra.cotizaciones, ["c1", "c2"]); assert.equal(A.obra.estado, "Programada"); assert.equal(A.obra.garantia, 24); assert.equal(A.obra.m2, 60);
  assert.equal(A.obra.direccion, "Calle Falsa 1"); assert.equal(A.obra.inicio, null);
  const tot = Math.round(1000000 * 1.19) + Math.round(500000 * 1.19);
  assert.deepEqual(A.cobros.map(c => c.tipo), ["Anticipo", "Saldo final"]);
  assert.equal(A.cobros[0].monto, Math.round(tot * 0.6)); assert.equal(A.cobros[0].monto + A.cobros[1].monto, tot);
  assert.equal(A.cobros[0].vence, T); assert.equal(A.cobros[1].vence, null); assert.equal(A.cobros[0].estado, "Pendiente"); assert.equal(A.cobros[0].doc, "Factura");
  assert.deepEqual(A.cots.map(c => [c.id, c.patch.estado, c.patch.aceptadaPor]), [["c1", "Aceptada", "Ana"], ["c2", "Aceptada", "Ana"]]);
  assert.deepEqual(A.agenda.map(a => a.tipo), ["Otro", "Compra de materiales"]);
  assert.deepEqual(A.solicitudes, [{ id: "s2", patch: { estado: "Cotizada" } }]);
});
test("aceptación sin IVA y con fecha de inicio escrita por el usuario", () => {
  const A = aceptacion(S, [S.cotizaciones[2]], { fecha: T, ant: 100, prev: 100000, inicio: "2027-01-10" }, T);
  assert.equal(A.obra.conIva, "No"); assert.equal(A.cobros.length, 1); assert.equal(A.cobros[0].monto, 300000); assert.equal(A.cobros[0].doc, "Sin documento");
  assert.equal(A.agenda.find(a => a.tipo === "Inicio de obra").fecha, "2027-01-10");
});
test("sin anticipo ni costo previsto no se acepta (con anticipo, el previsto es el anticipo)", () => {
  assert.throws(() => aceptacion(S, [S.cotizaciones[0]], { fecha: T, ant: 0, prev: 0 }, T), /costo previsto/);
});
test("obraDe encuentra la obra por cotización", () => {
  assert.equal(obraDe({ obras: [{ id: "o", cotizacionId: "x" }, { id: "p", cotizaciones: ["y"] }] }, "y").id, "p");
});

test("aceptación: el costo previsto es siempre el neto del anticipo, no el que se escriba", () => {
  const A = aceptacion(S, [S.cotizaciones[2]], { por: "Ana", medio: "WhatsApp", fecha: T, ant: 50, prev: 123, mo: 0, inicio: "" }, T);
  assert.equal(A.obra.costoPrevisto, 150000); assert.equal(A.obra.anticipoPct, 50);
  const B = aceptacion(S, [S.cotizaciones[2]], { por: "Ana", fecha: T, ant: 0, prev: 200000, mo: 0, inicio: "" }, T);
  assert.equal(B.obra.costoPrevisto, 200000);   // sin anticipo se usa el escrito
});
