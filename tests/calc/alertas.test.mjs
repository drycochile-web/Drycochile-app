import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { alertas, kpisHoy } from "../../nueva/js/calc/alertas.js";

const T = "2026-12-08";
function base() {
  return { obras: [], gastos: [], cobros: [], cotizaciones: [], agenda: [], clientes: [], config: [], fijos: [] };
}
function obraCon(pct, extra = {}) {
  const S = base();
  S.obras.push({ id: "o1", nombre: "Obra A", estado: "En curso", costoPrevisto: 1000000, ...extra });
  if (pct) S.gastos.push({ id: "g1", obraId: "o1", total: pct * 10000, monto: pct * 10000, documento: "Sin documento", categoria: "Materiales", fecha: T });
  return S;
}
const tipos = (S) => alertas(makeMotor(S, { today: T }), T).map(a => a.tipo + ":" + a.nivel);

test("obra al 84 % no alerta", () => assert.ok(!tipos(obraCon(84)).some(x => x.startsWith("obraCosto"))));
test("obra al 85 % alerta warn", () => assert.ok(tipos(obraCon(85)).includes("obraCosto:warn")));
test("obra al 100 % alerta warn", () => assert.ok(tipos(obraCon(100)).includes("obraCosto:warn")));
test("obra al 101 % alerta bad", () => assert.ok(tipos(obraCon(101)).includes("obraCosto:bad")));
test("obra terminada no alerta por costo", () => assert.ok(!tipos(obraCon(120, { estado: "Terminada" })).some(x => x.startsWith("obraCosto"))));
test("obra en curso sin costo previsto alerta warn", () => {
  const S = base(); S.obras.push({ id: "o2", nombre: "Obra B", estado: "Programada" });
  assert.ok(tipos(S).includes("faltaPrevisto:warn"));
});
function cot(dias) { const S = base(); S.cotizaciones.push({ id: "c1", numero: 1398, estado: "Enviada", fecha: new Date(Date.UTC(2026, 11, 8 - dias)).toISOString().slice(0, 10), cliente: "Cliente A", neto: 1260000 }); return S; }
test("cotización con 6 días no alerta", () => assert.ok(!tipos(cot(6)).some(x => x.startsWith("cotFria"))));
test("cotización con 7 días alerta info", () => assert.ok(tipos(cot(7)).includes("cotFria:info")));
test("cotización con 39 días alerta", () => assert.ok(tipos(cot(39)).includes("cotFria:info")));
test("cotización con 40 días no alerta (pasa a vencida)", () => assert.ok(!tipos(cot(40)).some(x => x.startsWith("cotFria"))));
test("visita hecha sin marcar cobro en 21 días alerta", () => {
  const S = base(); S.agenda.push({ id: "a1", titulo: "Visita X", tipo: "Visita técnica", fecha: "2026-12-05", hecho: true });
  S.agenda.push({ id: "a2", titulo: "Visita vieja", tipo: "Visita técnica", fecha: "2026-11-10", hecho: true });
  S.agenda.push({ id: "a3", titulo: "Visita cobrada", tipo: "Visita técnica", fecha: "2026-12-06", hecho: true, cobroVisita: "Sí" });
  const A = alertas(makeMotor(S, { today: T }), T).filter(a => a.tipo === "cobroVisita");
  assert.deepEqual(A.map(a => a.id), ["a1"]);
});
test("gastos de materiales sin obra se agrupan en una alerta", () => {
  const S = base();
  S.gastos.push({ id: "g1", total: 1000, monto: 840, documento: "Factura", categoria: "Materiales", fecha: T });
  S.gastos.push({ id: "g2", total: 1000, monto: 1000, documento: "Boleta de honorarios", categoria: "Mano de obra", fecha: T });
  S.gastos.push({ id: "g3", total: 1000, monto: 840, documento: "Factura", categoria: "Transporte y combustible", fecha: T });
  const A = alertas(makeMotor(S, { today: T }), T).filter(a => a.tipo === "gastoSinObra");
  assert.equal(A.length, 1); assert.match(A[0].titulo, /2 gastos/);
});
test("orden: bad, warn, info", () => {
  const S = obraCon(120); S.obras.push({ id: "o3", nombre: "Obra C", estado: "Programada" });
  S.cotizaciones.push({ id: "c1", numero: 1, estado: "Enviada", fecha: "2026-11-28" });
  const n = alertas(makeMotor(S, { today: T }), T).map(a => a.nivel);
  assert.deepEqual(n, [...n].sort((a, b) => "bwi".indexOf(a[0]) - "bwi".indexOf(b[0])));
});
test("estado incompleto no rompe", () => {
  assert.doesNotThrow(() => alertas(makeMotor({}, { today: T }), T));
  const k = kpisHoy(makeMotor({}, { today: T }), T);
  for (const v of Object.values(k)) assert.ok(Number.isFinite(v));
});
test("obra con costo previsto y sin nombre no muestra undefined", () => {
  const S = obraCon(110, { nombre: undefined });
  const A = alertas(makeMotor(S, { today: T }), T);
  assert.ok(A.length && A.every(a => !/undefined/.test(a.titulo + a.detalle)), JSON.stringify(A));
});
test("solicitudes nuevas: garantía y filtración activa primero, como la app actual", () => {
  const S = base();
  S.solicitudes = [
    { id: "s1", nombre: "Normal", estado: "Nueva", fecha: "2026-12-07" },
    { id: "s2", nombre: "Filtra", estado: "Nueva", urgencia: "Tengo una filtración activa", fecha: "2026-12-06" },
    { id: "s3", nombre: "Garantía", estado: "Por cotizar", mensaje: "REPORTE EN GARANTÍA", fecha: "2026-12-05" },
    { id: "s4", nombre: "Ya contactada", estado: "En contacto", fecha: "2026-12-04" },
    { id: "s5", nombre: "Sin estado", fecha: "2026-12-08" },
  ];
  const A = alertas(makeMotor(S, { today: T }), T).filter(a => a.tipo === "solicitud");
  assert.deepEqual(A.map(a => a.id), ["s3", "s2", "s5", "s1"]);
  assert.equal(A[0].nivel, "bad"); assert.equal(A[1].nivel, "bad"); assert.equal(A[2].nivel, "warn");
  assert.match(A[0].titulo, /Garantía/);
});

test("pedido de materiales sin pagar en obra activa alerta warn; pagado u obra terminada no", async () => {
  const { CATEGORIA } = await import("../../nueva/js/calc/alertas.js");
  const S = base(); S.obras.push({ id: "o9", nombre: "Obra Pedido", estado: "Programada", costoPrevisto: 100 });
  S.pedidos = [{ id: "p1", obraId: "o9", estado: "Borrador" }];
  const a = alertas(makeMotor(S, { today: T }), T).find(x => x.tipo === "pedido");
  assert.deepEqual(a && { nivel: a.nivel, titulo: a.titulo, ruta: a.ruta, id: a.id }, { nivel: "warn", titulo: "Pedido de materiales sin pagar · Obra Pedido", ruta: "#obras/o9", id: "o9" });
  S.pedidos[0].estado = "Pagado"; assert.ok(!tipos(S).some(x => x.startsWith("pedido")));
  S.pedidos[0].estado = "Borrador"; S.obras[0].estado = "Terminada"; assert.ok(!tipos(S).some(x => x.startsWith("pedido")));
  assert.equal(CATEGORIA.pedido, "obras");
});
