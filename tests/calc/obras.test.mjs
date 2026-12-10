import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { partidas, adicional, ordenarObras } from "../../nueva/js/calc/obras.js";

const T = "2026-12-08";
function S0(obra, gastos = []) { return { obras: [obra], gastos, cobros: [], cotizaciones: [], agenda: [], clientes: [], config: [], fotos: [] }; }
const g = (id, cat, monto) => ({ id, obraId: "o1", categoria: cat, monto, total: monto, documento: "Sin documento", fecha: T });

test("partidas: previsto y real por materiales y mano de obra", () => {
  const S = S0({ id: "o1", nombre: "A", estado: "En curso", costoPrevisto: 1000000, moPrevista: 400000 }, [g("g1", "Materiales", 300000), g("g2", "Mano de obra", 200000), g("g3", "Transporte y combustible", 50000)]);
  const p = partidas(makeMotor(S, { today: T }), S.obras[0]);
  assert.deepEqual(p.prev, { mat: 600000, mo: 400000, tot: 1000000 });
  assert.equal(p.real.mo, 200000); assert.equal(p.real.mat, 350000); assert.equal(p.real.tot, 550000);
  assert.equal(p.nivel, "ok"); assert.equal(Math.round(p.pct * 100), 55);
});
test("partidas: semáforo 85 % y más de 100 %", () => {
  const m = pct => { const S = S0({ id: "o1", nombre: "A", estado: "En curso", costoPrevisto: 100000 }, [g("g1", "Materiales", pct * 1000)]); return partidas(makeMotor(S, { today: T }), S.obras[0]).nivel; };
  assert.equal(m(84), "ok"); assert.equal(m(85), "warn"); assert.equal(m(100), "warn"); assert.equal(m(101), "bad");
});
test("partidas: sin costo previsto", () => {
  const S = S0({ id: "o1", nombre: "A", estado: "En curso" });
  const p = partidas(makeMotor(S, { today: T }), S.obras[0]);
  assert.equal(p.prev, null); assert.equal(p.nivel, "sin"); assert.equal(p.real.tot, 0);
});
test("adicional suma al neto y queda registrado", () => {
  const o = { id: "o1", neto: 1000000, adicionales: [{ desc: "Antes", neto: 1, fecha: "2026-12-01" }] };
  const p = adicional(o, { desc: "Sello extra", neto: 150000, fecha: T });
  assert.equal(p.neto, 1150000); assert.equal(p.adicionales.length, 2); assert.deepEqual(p.adicionales[1], { desc: "Sello extra", neto: 150000, fecha: T });
});
test("adicional vacío o cero no cambia nada", () => {
  assert.equal(adicional({ id: "o1", neto: 1 }, { desc: "x", neto: 0, fecha: T }), null);
  assert.equal(adicional({ id: "o1", neto: 1 }, { desc: "x", neto: null, fecha: T }), null);
});
test("ordenar: en curso, programadas, pausadas y al final terminadas", () => {
  const L = [{ id: "t", estado: "Terminada" }, { id: "p", estado: "Programada", inicio: "2026-12-20" }, { id: "c", estado: "En curso" }, { id: "z", estado: "Pausada" }, { id: "p0", estado: "Programada", inicio: "2026-12-10" }];
  assert.deepEqual(ordenarObras(L).map(o => o.id), ["c", "p0", "p", "z", "t"]);
});
test("cierre de la app actual disponible en el motor", () => {
  const S = S0({ id: "o1", nombre: "A", estado: "Terminada", cierre: { informe: T } });
  const e = makeMotor(S, { today: T }).cierreEst(S.obras[0]);
  assert.equal(e.tot, 7); assert.ok(e.it.find(x => x.k === "informe").ok);
});

import { previstoAnticipo, previstosPorSincronizar } from "../../nueva/js/calc/obras.js";
test("previstoAnticipo: el costo previsto es el neto del anticipo", () => {
  assert.equal(previstoAnticipo({ neto: 3000000, anticipoPct: 60 }), 1800000);
  assert.equal(previstoAnticipo({ neto: 2376000, anticipoPct: 60 }), 1425600);
  assert.equal(previstoAnticipo({ neto: 1000001, anticipoPct: 50 }), 500001);
  assert.equal(previstoAnticipo({ neto: 1000000 }), 600000);          // sin porcentaje guardado: 60 %, como al aceptar
  assert.equal(previstoAnticipo({ neto: 1000000, anticipoPct: 0 }), null);   // sin anticipo no hay regla
  assert.equal(previstoAnticipo({ anticipoPct: 60 }), null);
});
test("previstosPorSincronizar: obras no terminadas cuyo previsto no es el anticipo; la mano de obra no puede quedar mayor", () => {
  const S = { obras: [
    { id: "a", estado: "Programada", neto: 3000000, anticipoPct: 60, costoPrevisto: 1498328, moPrevista: 550000 },
    { id: "b", estado: "En curso", neto: 1000000, anticipoPct: 60, costoPrevisto: 600000 },
    { id: "c", estado: "Terminada", neto: 900000, anticipoPct: 60, costoPrevisto: null },
    { id: "d", estado: "Pausada", neto: 11360000, anticipoPct: 60, costoPrevisto: 7630477, moPrevista: 7000000 },
    { id: "e", estado: "Programada", costoPrevisto: 500000 },
  ] };
  assert.deepEqual(previstosPorSincronizar(S), [
    { id: "a", data: { costoPrevisto: 1800000 } },
    { id: "d", data: { costoPrevisto: 6816000, moPrevista: null } },
  ]);
});
