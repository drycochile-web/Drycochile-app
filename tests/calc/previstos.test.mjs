import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { previstos } from "../../nueva/js/calc/previstos.js";
import { cajaHoy } from "../../nueva/js/calc/dinero.js";

/* Proyectos sin fecha exacta aparecen en el mes previsto (pedido de Nicolás, 12-12-2026). */
const base = () => ({
  obras: [
    { id: "oS", nombre: "Obra Stefan", clienteId: "st", estado: "Programada", neto: 2475000, conIva: "Sí", inicio: null, termino: null, mesPrevisto: "2027-01", costoPrevisto: 1300000 },
    { id: "oP", nombre: "Obra con fecha", estado: "Programada", neto: 100000, inicio: "2026-12-15", termino: "2026-12-18", mesPrevisto: "2027-01" },
    { id: "oT", nombre: "Terminada", estado: "Terminada", mesPrevisto: "2027-01" }],
  cotizaciones: [
    { id: "c1", numero: 1330, clienteId: "ev", estado: "Aceptada", servicio: "Terrazas", mesPrevisto: "2027-02" },
    { id: "c2", numero: 1387, clienteId: "ro", estado: "Enviada", mesPrevisto: "2027-02" },
    { id: "c3", numero: 1, estado: "Rechazada", mesPrevisto: "2027-02" },
    { id: "c4", numero: 2, estado: "Aceptada", mesPrevisto: "2027-01" }],
  clientes: [{ id: "st", nombre: "Stefan" }, { id: "ev", nombre: "Evelyn" }, { id: "ro", nombre: "Rodolfo" }],
  cobros: [
    { id: "a1", obraId: "oS", tipo: "Anticipo", estado: "Pendiente", monto: 1767150 },
    { id: "s1", obraId: "oS", tipo: "Saldo", estado: "Pendiente", monto: 1178100 }],
  gastos: [{ id: "g1", obraId: "oS", categoria: "Mano de obra", documento: "Sin documento", total: 400000, fecha: null },
           { id: "g2", obraId: "oS", categoria: "Materiales", documento: "Factura", total: 150000, fecha: null }],
  ventas: [], agenda: [], config: [], fijos: [], movcaja: [] });

test("previstos: obras sin inicio y cotizaciones sin obra, con mes previsto, por mes", () => {
  const S = base(); S.obras.push({ id: "o4", cotizacionId: "c4", estado: "Programada", inicio: "2027-01-10" });
  const P = previstos(S);
  assert.deepEqual(P.map(x => [x.c, x.id, x.mes]), [["obras", "oS", "2027-01"], ["cotizaciones", "c1", "2027-02"], ["cotizaciones", "c2", "2027-02"]]);
  assert.equal(P[0].ir, "#obras/oS"); assert.equal(P[1].ir, "#comercial/cotizaciones/c1"); assert.equal(P[1].d, "Evelyn");
});

test("cajaHoy: cobros y gastos de una obra sin fecha caen en su mes previsto, no hoy", () => {
  const S = base(), M = makeMotor(S, { today: "2026-12-12" }), P = cajaHoy(M, M.proyCaja, "2026-12-12");
  const L = P.B.flatMap(b => b.L), f = id => (L.find(x => x.o && x.o[1] === id || x.id === id) || {}).f;
  assert.equal(f("a1"), "2027-01-01");                 // anticipo al comienzo del mes previsto
  assert.equal(f("s1"), "2027-01-28");                 // saldo al final del mes previsto
  assert.equal(f("g1"), "2027-01-28");                 // mano de obra sin fecha, al final
  assert.equal(f("g2"), "2027-01-01");                 // materiales sin fecha, al comienzo
  assert.ok(!L.some(x => x.o && x.o[0] === "obras" && x.o[1] === "oS" && x.f === "2026-12-12"), "nada de la obra queda para hoy");
  assert.equal(P.B[2].fin, P.caja + P.B.reduce((s, b) => s + b.ent - b.sal, 0));
  P.B.forEach(b => assert.equal(b.sal, b.L.filter(x => x.tipo === "sal").reduce((s, x) => s + x.m, 0)));
});
