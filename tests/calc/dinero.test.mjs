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
