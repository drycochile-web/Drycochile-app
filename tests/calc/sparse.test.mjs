import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";

function noNaN(v, path = "$") {
  if (typeof v === "number") assert.ok(!Number.isNaN(v), `NaN en ${path}`);
  else if (Array.isArray(v)) v.forEach((x, i) => noNaN(x, `${path}[${i}]`));
  else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => noNaN(x, `${path}.${k}`));
}
const S = {
  obras: [{ id: "o1", nombre: "Obra sin datos", estado: "En curso" }],
  gastos: [{ id: "g1", total: 11900, documento: "Factura", categoria: "Materiales" }],
  cobros: [{ id: "c1", estado: "Pendiente", monto: 100000 }],
  cotizaciones: [], clientes: [], agenda: [], config: [], fijos: [], movcaja: [], ventas: [], productos: [],
};
test("datos incompletos no producen NaN", () => {
  const M = makeMotor(structuredClone(S), { today: "2026-12-08" });
  noNaN(M.obraCalc(S.obras[0])); noNaN(M.obraRes(S.obras[0]));
  noNaN(M.porCobrarRes()); noNaN(M.cobTramos()); noNaN(M.proyCaja());
  noNaN(M.misMes("2026-12")); noNaN(M.contaMes("2026-12"));
});
test("mes sin movimientos da ceros", () => {
  const M = makeMotor(structuredClone(S), { today: "2026-12-08" });
  const r = M.misMes("2026-01");
  assert.equal(r.ventas, 0); assert.equal(r.gan, 0);
});
test("colecciones ausentes no rompen", () => {
  const M = makeMotor({}, { today: "2026-12-08" });
  noNaN(M.misMes("2026-12")); noNaN(M.proyCaja());
});
