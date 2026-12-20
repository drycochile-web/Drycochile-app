import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { vista, esAnulado, esPrevisto, cuenta, anular, reactivar, confirmarGasto, opCambio, leerCambio, sello, conNota, TIPOS_COBRO } from "../../nueva/js/calc/estados.js";
import { siguienteCot, reservarCot } from "../../nueva/js/calc/correlativo.js";
import { sumarMeses, garantia, revisionAnual, revisionDe, mesesGarantia } from "../../nueva/js/calc/cierre.js";
import { margenObra, costoCot, puedeEnviar } from "../../nueva/js/calc/costos.js";
import { choquesCerca, avisoChoque } from "../../nueva/js/calc/agenda.js";
import { efectosObra } from "../../nueva/js/calc/edicion.js";
import { cajaHoy } from "../../nueva/js/calc/dinero.js";

/* Mejoras A–H aprobadas por Nicolás el 20-12-2026. Datos inventados (repo público). */
const HOY = "2026-12-20";
const AHORA = new Date("2026-12-20T21:50:00Z");   /* 18:50 en Santiago */
const base = () => ({
  obras: [{ id: "o1", nombre: "Obra Uno", clienteId: "k1", estado: "En curso", neto: 1000000, conIva: "Sí", inicio: "2026-12-10" }],
  cotizaciones: [{ id: "cot-1428", numero: "1428", estado: "Enviada" }, { id: "x9", numero: "1429", estado: "Borrador" }],
  clientes: [{ id: "k1", nombre: "Cliente Uno" }],
  cobros: [
    { id: "c1", obraId: "o1", estado: "Pagado", fecha: "2026-12-10", monto: 500000, tipo: "Anticipo", doc: "Factura" },
    { id: "c2", obraId: "o1", estado: "Anulado", estadoAntes: "Pendiente", monto: 300000, tipo: "Saldo final" }],
  gastos: [
    { id: "g1", obraId: "o1", documento: "Factura", total: 119000, monto: 100000, iva: 19000, fecha: "2026-12-12", categoria: "Materiales" },
    { id: "g2", obraId: "o1", documento: "Factura", total: 238000, monto: 200000, iva: 38000, fecha: "2026-12-12", categoria: "Materiales", estado: "Anulado" },
    { id: "g3", obraId: "o1", documento: "Sin documento", total: 300000, fecha: null, categoria: "Mano de obra", previsto: true, fechaPrevista: "2026-12-22" }],
  pedidos: [{ id: "p1", obraId: "o1", estado: "Anulado" }, { id: "p2", obraId: "o1", estado: "Borrador" }],
  agenda: [
    { id: "a1", titulo: "Visita A", fecha: "2026-12-21", hora: "10:00", hecho: false },
    { id: "a2", titulo: "Visita B", fecha: "2026-12-21", hora: "13:00", hecho: false },
    { id: "a3", titulo: "Cancelada", fecha: "2026-12-21", hora: "10:30", hecho: true, descartada: true }],
  config: [{ id: "correlativo", siguiente: 1430 }, { id: "numeracion", siguiente: 1405, enDesuso: true }],
  ventas: [], fijos: [], movcaja: [] });

test("B y C: la vista de cálculo deja fuera anulados, gastos previstos y actividades descartadas", () => {
  const V = vista(base());
  assert.deepEqual(V.cobros.map(x => x.id), ["c1"]);
  assert.deepEqual(V.gastos.map(x => x.id), ["g1"]);
  assert.deepEqual(V.pedidos.map(x => x.id), ["p2"]);
  assert.deepEqual(V.agenda.map(x => x.id), ["a1", "a2"]);
  assert.ok(esAnulado({ estado: "Anulado" }) && !cuenta({ estado: "Anulado" }));
  assert.ok(esPrevisto({ previsto: true }) && esPrevisto({ estado: "Previsto" }) && esPrevisto({ previsto: "Sí" }) && !esPrevisto({ previsto: false }));
});

test("B: un cobro anulado no suma por cobrar ni caja; un gasto anulado no cuenta como costo ni en el libro de compras", () => {
  const S = base(), M = makeMotor(vista(S), { today: HOY });
  assert.equal(M.obraCalc(S.obras[0]).gastos, 100000, "solo el gasto confirmado y no anulado");
  assert.equal(M.contaMes("2026-12").C.length, 1, "el gasto anulado no va al libro de compras ni al F29");
  assert.equal(M.porCobrarRes().filter(x => x.id === "c2").length, 0);
});

test("B: anular pide motivo, conserva el monto y se puede reactivar", () => {
  const x = { id: "c9", estado: "Pendiente", monto: 1000, notas: "antes" };
  assert.ok(anular(x, " ", AHORA).error);
  const { patch } = anular(x, "Cliente desistió", AHORA);
  assert.equal(patch.estado, "Anulado"); assert.equal(patch.estadoAntes, "Pendiente"); assert.equal(patch.monto, undefined, "no toca el monto");
  assert.equal(patch.notas, "antes\n[20-12 18:50] Anulado: Cliente desistió");
  const r = reactivar({ ...x, ...patch }, AHORA);
  assert.equal(r.estado, "Pendiente"); assert.equal(r.estadoAntes, null);
  assert.equal(sello(AHORA), "[20-12 18:50]");
  assert.equal(conNota("", "x", AHORA), "[20-12 18:50] x");
});

test("C: confirmar un gasto previsto pide fecha, monto y documento, y calcula neto e IVA", () => {
  const S = base(), M = makeMotor(vista(S), { today: HOY }), g = S.gastos[2];
  assert.ok(confirmarGasto(g, { fecha: "", total: 1, documento: "Factura" }, M.gastoNum, AHORA).error, "no propone fecha");
  assert.ok(confirmarGasto(g, { fecha: HOY, total: 0, documento: "Factura" }, M.gastoNum, AHORA).error);
  const { patch } = confirmarGasto(g, { fecha: HOY, total: 357000, documento: "Factura", folio: "77" }, M.gastoNum, AHORA);
  assert.equal(patch.previsto, false); assert.equal(patch.fecha, HOY); assert.equal(patch.monto, 300000); assert.equal(patch.iva, 57000);
  assert.match(patch.notas, /Confirmado \(previsto 300\.000\)/);
  assert.ok(confirmarGasto({ ...g, previsto: false }, { fecha: HOY, total: 1, documento: "Factura" }, M.gastoNum, AHORA).error, "uno ya confirmado no se vuelve a confirmar");
});

test("C: un gasto previsto no baja la caja ni se suma dos veces: la proyección ya trae el costo previsto de la obra", () => {
  const S = base(); S.obras[0].costoPrevisto = 600000; S.obras[0].moPrevista = 300000;
  const M = makeMotor(vista(S), { today: HOY });
  const r = cajaHoy(M, M.proyCaja, HOY);
  assert.equal(r.caja, 500000 - 119000);
  const L = r.B.flatMap(b => b.L);
  assert.equal(L.some(x => x.o && x.o[1] === "g3"), false, "el previsto no aparece como gasto aparte");
  const mo = L.find(x => /^Mano de obra prevista/.test(x.q));
  assert.equal(mo.m, 300000, "la mano de obra prevista completa sigue en la proyección");
});

test("A: el número sale de «correlativo», salta los usados y reserva el siguiente", () => {
  const S = base();
  assert.equal(siguienteCot(S), 1430);
  S.cotizaciones.push({ id: "cot-1430", numero: "1430" });
  assert.equal(siguienteCot(S), 1431, "salta un cot-N que ya existe");
  const r = reservarCot(S, "1431");
  assert.deepEqual([r.numero, r.id, r.config.siguiente, r.aviso], ["1431", "cot-1431", 1432, ""]);
  const d = reservarCot(S, "1428");
  assert.equal(d.numero, "1431"); assert.match(d.aviso, /COT 1428 ya existe/);
  const x = reservarCot(S, "1429");
  assert.equal(x.numero, "1431", "un numero usado en el campo número también cuenta");
});

test("D: garantía de 24 meses (48 Impelast) y revisión preventiva a 12 meses pendiente", () => {
  const S = base(), o = S.obras[0];
  assert.equal(sumarMeses("2026-12-31", 2), "2027-02-28");
  assert.deepEqual(garantia(o, "2026-12-20", S), { garantia: 24, garantiaDesde: "2026-12-20", garantiaVence: "2028-12-20" });
  assert.equal(mesesGarantia({ ...o, sistema: "Impelast" }, S), 48);
  const r = revisionAnual(o, "2026-12-20");
  assert.equal(r.fecha, "2027-12-20"); assert.equal(r.hecho, false); assert.equal(r.obraId, "o1");
});

test("D: al terminar, efectosObra deja garantía y crea la revisión pendiente sin marcarla hecha", () => {
  const S = base(), o = { ...S.obras[0], estado: "Terminada", termino: "2026-12-18" };
  const ops = efectosObra(S, "o1", o, HOY, { terminada: true });
  const rev = ops.find(x => x.op === "add" && x.c === "agenda" && x.data.revisionAnual);
  assert.ok(rev); assert.equal(rev.data.hecho, false); assert.equal(rev.data.fecha, "2027-12-18");
  const gar = ops.find(x => x.op === "set" && x.c === "obras");
  assert.deepEqual(gar.data, { garantia: 24, garantiaDesde: "2026-12-18", garantiaVence: "2028-12-18" });
  /* con la revisión ya creada (pendiente), volver a guardar la obra terminada no la marca hecha ni la duplica */
  S.agenda.push({ id: "rv", ...rev.data });
  const ops2 = efectosObra(S, "o1", { ...o, garantiaDesde: "2026-12-18" }, HOY);
  assert.equal(ops2.some(x => x.id === "rv"), false);
  assert.equal(ops2.some(x => x.op === "add" && x.data && x.data.revisionAnual), false);
  assert.ok(revisionDe(S, "o1"));
});

test("E: avisa choques a menos de 90 minutos y obras que inician o se entregan ese día", () => {
  const S = base();
  S.obras.push({ id: "o2", nombre: "Obra Dos", inicio: "2026-12-21" });
  const L = choquesCerca(S, { fecha: "2026-12-21", hora: "11:45" }, null);
  assert.deepEqual(L, ["«Visita A» a las 10:00", "«Visita B» a las 13:00", "inicio de la obra «Obra Dos»"]);
  assert.deepEqual(choquesCerca(S, { fecha: "2026-12-21", hora: "16:00" }, null), ["inicio de la obra «Obra Dos»"]);
  assert.deepEqual(choquesCerca(S, { fecha: "2026-12-21", hora: "10:00" }, "a1").includes("«Visita A» a las 10:00"), false, "no choca consigo misma");
  assert.equal(choquesCerca(S, { fecha: "2026-12-21" }, null).length, 0, "sin hora no avisa");
  assert.match(avisoChoque(S, { fecha: "2026-12-21", hora: "11:45" }), /^Ojo: ese día también tienes/);
});

test("F: costo real manual o suma de gastos confirmados; cotización Enviada exige costo previsto", () => {
  const S = base(), M = makeMotor(vista(S), { today: HOY }), o = S.obras[0];
  const a = margenObra(o, M);
  assert.equal(a.costo, 100000); assert.equal(a.manual, false);
  const b = margenObra({ ...o, costoReal: 400000 }, M);
  assert.equal(b.costo, 400000); assert.equal(b.manual, true); assert.equal(b.gan, b.venta - 400000);
  assert.equal(costoCot({ simMat: 10, simMo: 5 }), 15);
  assert.ok(puedeEnviar({ estado: "Enviada" }));
  assert.equal(puedeEnviar({ estado: "Enviada", costoPrevisto: 7606083 }), null);
  assert.equal(puedeEnviar({ estado: "Borrador" }), null);
});

test("H: tipos de cobro cerrados y registro de cambios en un solo formato", () => {
  assert.deepEqual(TIPOS_COBRO, ["Anticipo", "Estado de pago", "Saldo final", "Visita técnica", "Otro"]);
  assert.equal(opCambio("editar"), "edicion"); assert.equal(opCambio("cambio"), "edicion"); assert.equal(opCambio("crear"), "alta"); assert.equal(opCambio("creacion"), "alta"); assert.equal(opCambio("baja"), "baja");
  const v = leerCambio({ id: "x", fecha: 5, coleccion: "cotizaciones", ids: ["cot-1", "sol-2"], detalle: "algo" });
  assert.deepEqual(v, { id: "x", t: 5, u: "", op: "edicion", c: "cotizaciones", ref: "cot-1, sol-2", nombre: "", det: "algo" });
});
