import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { renta, comisionFlow, pagoFijo, MESES_DINERO } from "../../nueva/js/calc/dinero.js";

const T = "2026-12-08";
test("renta: tasa Pro Pyme 12,5 % hasta 2027 y saldo F22 = impuesto anual − PPM", () => {
  const S = { cobros: [{ id: "c", estado: "Pagado", monto: 1190000, doc: "Factura", fecha: "2026-03-10" }], gastos: [], obras: [], config: [{ id: "contabilidad", ppm: 0.125 }] };
  const M = makeMotor(S, { today: T });
  const R = renta(M, "2026-03");
  assert.equal(R.rt, 12.5);
  const A = M.misAnio("2026", "2026-03"), acc = A[A.length - 1].acc;
  assert.equal(R.acc, acc); assert.equal(R.impY, Math.max(0, Math.round(acc * 12.5 / 100)));
  assert.equal(R.ppmY, A.reduce((s, x) => s + (x.k.ppm || 0), 0));
  assert.equal(R.saldo, R.impY - R.ppmY);
  assert.equal(R.impM, Math.max(0, Math.round(M.misMes("2026-03").gan * 12.5 / 100)));
});
test("comisión de Flow: factura por recibir al porcentaje configurado + IVA", () => {
  const S = { cobros: [{ id: "c1", estado: "Pagado", monto: 100000, medio: "Flow (tarjeta)", fecha: "2026-12-01", obraId: "o1" }], gastos: [], config: [{ id: "renta", flowPct: 3.19 }] };
  const M = makeMotor(S, { today: T });
  assert.deepEqual(M.flowPend().map(x => x.id), ["c1"]);
  const g = comisionFlow(M, S.cobros[0], T);
  assert.equal(g.total, Math.round(100000 * 3.19 / 100 * 1.19)); assert.equal(g.proveedor, "Flow"); assert.equal(g.comisionDe, "c1");
  assert.equal(g.porRecibir, "Sí"); assert.equal(g.documento, "Factura"); assert.equal(g.obraId, "o1"); assert.equal(g.fecha, "2026-12-01");
  assert.equal(g.monto, M.gastoNum(g).neto);
});
test("pago de gasto fijo: monto completo, fecha de hoy y enlazado al fijo", () => {
  const f = { id: "f1", nombre: "Arriendo", monto: 450000, documento: "Factura", categoria: "Administración", frecuencia: "Mensual" };
  const M = makeMotor({ fijos: [f], gastos: [] }, { today: T });
  const g = pagoFijo(M, f, "2026-12", T);
  assert.equal(g.fijoId, "f1"); assert.equal(g.total, 450000); assert.equal(g.fecha, T); assert.equal(g.categoria, "Administración");
  assert.match(g.descripcion, /Arriendo/);
});
test("meses del selector: desde el primer movimiento hasta el mes actual", () => {
  assert.deepEqual(MESES_DINERO({ cobros: [{ fecha: "2026-10-05" }], gastos: [{ fecha: "2026-11-01" }] }, T), ["2026-12", "2026-11", "2026-10"]);
});

import { misMesCaja, misAnioCaja } from "../../nueva/js/calc/dinero.js";
test("misMesCaja: cada pago cuenta como venta el mes en que entra y los gastos el mes en que se pagan (opción A, 10-12-2026)", () => {
  const S = { obras: [
      { id: "oP", nombre: "Obra sin factura", estado: "Programada", neto: 3000000, conIva: "No" },
      { id: "oJ", nombre: "Obra con factura", estado: "Terminada", neto: 2000000, conIva: "Sí", termino: "2026-12-05" }],
    cobros: [
      { id: "c1", obraId: "oP", estado: "Pagado", monto: 1800000, fecha: "2026-12-08" },                       // anticipo sin factura: neto completo
      { id: "c2", obraId: "oJ", estado: "Pagado", monto: 1428000, fecha: "2026-11-20" },                        // anticipo con factura en noviembre
      { id: "c3", obraId: "oJ", estado: "Pagado", monto: 952000, fecha: "2026-12-06" },                         // saldo con factura en diciembre
      { id: "c4", obraId: "oJ", estado: "Pendiente", monto: 100000, vence: "2026-12-30" },                      // pendiente: no cuenta
      { id: "c5", clienteId: "cl", estado: "Pagado", monto: 178500, fecha: "2026-12-07", doc: "Factura", tipo: "Visita técnica" }],
    gastos: [
      { id: "g1", obraId: "oJ", categoria: "Materiales", documento: "Factura", total: 119000, fecha: "2026-11-21" },
      { id: "g2", obraId: "oP", categoria: "Materiales", documento: "Sin documento", total: 50000, fecha: "2026-12-09" },
      { id: "g3", obraId: "oP", categoria: "Materiales", documento: "Salida de bodega", total: 30000, fecha: "2026-12-09" },   // no es un pago
      { id: "g4", categoria: "Transporte y combustible", documento: "Boleta", total: 70000, fecha: "2026-12-09" }],
    clientes: [{ id: "cl", nombre: "Cliente Visita" }], cotizaciones: [], agenda: [], config: [], fijos: [], ventas: [] };
  const M = makeMotor(S, { today: "2026-12-10" }), orig = M.misMes;
  const d = misMesCaja(M, "2026-12", orig), n = misMesCaja(M, "2026-11", orig);
  assert.equal(d.ventas, 1800000 + 800000 + 150000); assert.equal(d.cd, 50000); assert.equal(d.cg, 70000);
  assert.equal(d.mb, d.ventas - d.cd); assert.equal(d.gan, d.mb - d.cg); assert.equal(Math.round(d.ganp * 1000), Math.round(d.gan / d.ventas * 1000));
  assert.deepEqual(d.OB.map(o => [o.id, o.venta, o.costo]), [["oJ", 800000, 0], ["oP", 1800000, 50000]]);
  assert.equal(d.V.length, 3); assert.equal(d.dir.length, 1); assert.equal(d.V.find(v => v.id === "c5").quien, "Cliente Visita");
  assert.equal(n.ventas, 1200000); assert.equal(n.cd, 100000);
  const A = misAnioCaja(M, "2026", "2026-12", orig);
  assert.equal(A.length, 12); assert.equal(A[11].acc, A.reduce((s, x) => s + x.gan, 0)); assert.equal(A[10].gan, n.gan);
});

test("misMesCaja: cada obra trae su ganancia (venta − costo) y un gasto con fecha futura aún no está pagado (12-12-2026)", () => {
  const S = { obras: [
      { id: "oA", nombre: "Obra con anticipo", estado: "Programada", neto: 3000000, conIva: "No" },
      { id: "oB", nombre: "Obra sin pagos aún", estado: "Programada", neto: 1575000, conIva: "Sí" }],
    cobros: [{ id: "c1", obraId: "oA", estado: "Pagado", monto: 1800000, fecha: "2026-12-09" }],
    gastos: [
      { id: "g1", obraId: "oA", categoria: "Materiales", documento: "Sin documento", total: 285504, fecha: "2026-12-10" },
      { id: "g2", obraId: "oA", categoria: "Mano de obra", documento: "Sin documento", total: 600000, fecha: "2026-12-18" },   // agendado: no pagado al 12-12
      { id: "g3", obraId: "oB", categoria: "Mano de obra", documento: "Sin documento", total: 300000, fecha: "2026-12-22" }],  // agendado: no pagado al 12-12
    clientes: [], cotizaciones: [], agenda: [], config: [], fijos: [], ventas: [] };
  const M = makeMotor(S, { today: "2026-12-12" }), orig = M.misMes;
  const d = misMesCaja(M, "2026-12", orig, "2026-12-12");
  assert.equal(d.cd, 285504);
  assert.deepEqual(d.OB.map(o => [o.id, o.venta, o.costo, o.gan]), [["oA", 1800000, 285504, 1514496]]);
  assert.deepEqual(d.agendados.map(g => g.id), ["g2", "g3"]); assert.equal(d.cdAgendado, 900000);
  const fin = misMesCaja(M, "2026-12", orig, "2026-12-31");
  assert.equal(fin.cd, 285504 + 600000 + 300000); assert.equal(fin.agendados.length, 0);
  assert.equal(fin.OB.find(o => o.id === "oB").gan, -300000);
});

import { cajaHoy } from "../../nueva/js/calc/dinero.js";
test("cajaHoy: un gasto con fecha futura no baja la caja de hoy; sale en la proyección el día que se paga (12-12-2026)", () => {
  const S = { obras: [{ id: "oA", nombre: "Obra A", estado: "Programada", neto: 3000000, conIva: "No" }],
    cobros: [{ id: "c1", obraId: "oA", tipo: "Anticipo", estado: "Pagado", monto: 1800000, fecha: "2026-12-09" },
             { id: "c0", estado: "Pagado", monto: 500000, fecha: "2026-11-20" }],
    gastos: [{ id: "g1", obraId: "oA", proveedor: "Lusso", categoria: "Materiales", documento: "Sin documento", total: 285504, fecha: "2026-12-10" },
             { id: "g2", obraId: "oA", categoria: "Mano de obra", documento: "Sin documento", total: 600000, fecha: "2026-12-18" },
             { id: "gb", obraId: "oA", categoria: "Materiales", documento: "Salida de bodega", total: 99999, fecha: "2026-12-10" }],
    movcaja: [{ id: "m1", tipo: "Retiro de utilidades", monto: 100000, fecha: "2026-12-05" }],
    ventas: [], clientes: [], cotizaciones: [], agenda: [], config: [], fijos: [] };
  const M = makeMotor(S, { today: "2026-12-12" });
  assert.equal(M.proyCaja().caja, 500000 + 1800000 - 285504 - 100000 - 600000);   // el motor original resta el gasto del 18
  const P = cajaHoy(M, M.proyCaja, "2026-12-12");
  assert.equal(P.caja, 500000 + 1800000 - 285504 - 100000);
  assert.equal(P.movs.reduce((s, x) => s + (x.tipo === "ent" ? x.m : -x.m), 0), P.caja);   // los movimientos suman la caja
  assert.deepEqual(P.movs.map(x => x.id).sort(), ["c0", "c1", "g1", "m1"]);
  const ag = P.B[0].L.find(x => x.id === "g2");
  assert.ok(ag && ag.tipo === "sal" && ag.m === 600000 && ag.f === "2026-12-18");
  assert.equal(P.B[0].sal, P.B[0].L.filter(x => x.tipo === "sal").reduce((s, x) => s + x.m, 0));
  assert.equal(P.B[2].fin, P.caja + P.B.reduce((s, b) => s + b.ent - b.sal, 0));
  const sin = cajaHoy(M, M.proyCaja, "2026-12-31");   // sin gastos futuros, igual al motor
  assert.equal(sin.caja, makeMotor(S, { today: "2026-12-31" }).proyCaja().caja);
});
