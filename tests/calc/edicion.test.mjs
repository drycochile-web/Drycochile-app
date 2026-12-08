import test from "node:test";
import assert from "node:assert/strict";
import { reglas, iniciarObra, terminarObra, efectosObra, alEliminar, saldoFalta, pagarCobro } from "../../nueva/js/calc/edicion.js";
import { makeMotor } from "../../nueva/js/calc/motor.js";

const HOY = "2026-12-08";
const base = () => ({ obras: [{ id: "o1", nombre: "Obra Uno", clienteId: "c1", estado: "Programada", neto: 1000000, conIva: "Sí", direccion: "Calle 1", comuna: "Ñuñoa" }],
  cobros: [{ id: "k1", obraId: "o1", estado: "Pagado", monto: 714000, doc: "Factura", fecha: "2026-12-01" }], gastos: [], agenda: [], clientes: [{ id: "c1", nombre: "Ana" }], cotizaciones: [], materiales: [], config: [], ventas: [], fijos: [], movcaja: [], productos: [] });
const M = S => makeMotor(S, { today: HOY });

test("cobro: pendiente no lleva fecha de pago; pagado sin fecha queda con hoy; exige obra o cliente", () => {
  const g = M(base()).gastoNum;
  assert.equal(reglas("cobros", { clienteId: "c1", estado: "Pendiente", fecha: HOY, monto: 1 }, { today: HOY, gastoNum: g }).out.fecha, null);
  assert.equal(reglas("cobros", { obraId: "o1", estado: "Pagado", fecha: null, monto: 1 }, { today: HOY, gastoNum: g }).out.fecha, HOY);
  assert.match(reglas("cobros", { estado: "Pagado", monto: 1 }, { today: HOY, gastoNum: g }).error, /obra|cliente/i);
  assert.equal(reglas("cobros", { obraId: "o1", estado: "Pagado", fdoc: "2026-12-02", porEmitir: "Sí" }, { today: HOY, gastoNum: g }).out.porEmitir, "No");
});
test("gasto: recalcula neto, IVA y retención; mano de obra va sin documento", () => {
  const g = M(base()).gastoNum;
  const r = reglas("gastos", { documento: "Factura", total: 119000, categoria: "Materiales", fecha: HOY }, { today: HOY, gastoNum: g }).out;
  assert.equal(r.monto, 100000); assert.equal(r.iva, 19000); assert.equal(r.obraOrigenId, null);
  const mo = reglas("gastos", { documento: "Factura", total: 50000, categoria: "Mano de obra", folio: "9", fecha: HOY }, { today: HOY, gastoNum: g }).out;
  assert.equal(mo.documento, "Sin documento"); assert.equal(mo.folio, null); assert.equal(mo.monto, 50000);
  assert.match(reglas("gastos", { documento: "Salida de bodega", total: 1, fecha: HOY }, { today: HOY, gastoNum: g }).error, /obra/i);
});
test("obra terminada desde el formulario queda con avance 100 y fecha de término", () => {
  const r = reglas("obras", { nombre: "X", estado: "Terminada", avance: 40, termino: null }, { today: HOY }).out;
  assert.equal(r.avance, 100); assert.equal(r.termino, HOY);
});
test("iniciar obra: pasa a En curso con inicio hoy si no tenía o era futuro", () => {
  assert.deepEqual(iniciarObra({ estado: "Programada", inicio: "2026-12-20" }, HOY), { estado: "En curso", inicio: HOY });
  assert.deepEqual(iniciarObra({ estado: "Programada", inicio: "2026-12-01" }, HOY), { estado: "En curso" });
  assert.equal(iniciarObra({ estado: "En curso" }, HOY), null);
});
test("terminar obra: Terminada, 100 %, término hoy y cobro pendiente por el saldo sin registrar", () => {
  const S = base(), r = terminarObra(M(S), S.obras[0], HOY);
  assert.deepEqual(r.patch, { estado: "Terminada", avance: 100, termino: HOY });
  assert.equal(saldoFalta(M(S), S.obras[0]), 1190000 - 714000);
  assert.equal(r.cobro.monto, 476000); assert.equal(r.cobro.estado, "Pendiente"); assert.equal(r.cobro.tipo, "Saldo final"); assert.equal(r.cobro.doc, "Factura"); assert.equal(r.cobro.vence, HOY);
  S.cobros.push({ id: "k2", obraId: "o1", estado: "Pendiente", monto: 476000 });
  assert.equal(terminarObra(M(S), S.obras[0], HOY).cobro, null, "si el saldo ya está como cobro pendiente no se duplica");
});
test("guardar una obra agenda su inicio y su entrega, y al terminar cierra lo pendiente", () => {
  const S = base(); S.agenda.push({ id: "a1", obraId: "o1", tipo: "Inicio de obra", fecha: "2026-12-10", hecho: false }, { id: "a2", obraId: "o1", tipo: "Seguimiento", titulo: "Llamar", fecha: "2026-12-11", hecho: false });
  S.cobros.push({ id: "k3", obraId: "o1", estado: "Pendiente", monto: 10 });
  const o = { ...S.obras[0], inicio: "2026-12-12", termino: "2026-12-20", estado: "Programada" };
  const E = efectosObra(S, "o1", o, HOY);
  assert.deepEqual(E.find(x => x.id === "a1"), { op: "set", c: "agenda", id: "a1", data: { fecha: "2026-12-12" } });
  const ent = E.find(x => x.op === "add"); assert.equal(ent.data.tipo, "Entrega"); assert.equal(ent.data.fecha, "2026-12-20"); assert.equal(ent.data.obraId, "o1"); assert.equal(ent.data.hecho, false);
  const T = efectosObra(S, "o1", { ...o, estado: "Terminada" }, HOY);
  assert.ok(T.some(x => x.c === "cobros" && x.id === "k3" && x.data.vence === "2026-12-20"));
  assert.ok(T.some(x => x.c === "agenda" && x.id === "a2" && x.data.hecho === true));
});
test("eliminar una obra se lleva sus cobros pendientes y su agenda pendiente; no toca lo pagado ni lo hecho", () => {
  const S = base(); S.cobros.push({ id: "k3", obraId: "o1", estado: "Pendiente", monto: 10 }); S.agenda.push({ id: "a1", obraId: "o1", hecho: false }, { id: "a2", obraId: "o1", hecho: true });
  const E = alEliminar(M(S), "obras", S.obras[0]);
  assert.deepEqual(E.map(x => x.c + "/" + x.id).sort(), ["agenda/a1", "cobros/k3"]);
});
test("eliminar una salida de bodega devuelve el material al stock", () => {
  const S = base(); S.materiales.push({ id: "m1", stock: 3 });
  assert.deepEqual(alEliminar(M(S), "gastos", { id: "g1", documento: "Salida de bodega", materialId: "m1", cantidad: 2 }), [{ op: "set", c: "materiales", id: "m1", data: { stock: 5 } }]);
});
test("un cliente con cotizaciones, obras o cobros no se puede eliminar", () => {
  const S = base(); S.cotizaciones.push({ id: "q1", clienteId: "c1" });
  assert.match(alEliminar(M(S), "clientes", S.clientes[0]).error, /1 obra.*1 cotización|1 cotización.*1 obra/);
  assert.deepEqual(alEliminar(M(S), "clientes", { id: "c9" }), []);
});
test("marcar un cobro como pagado deja fecha, medio y documento", () => {
  assert.deepEqual(pagarCobro({ estado: "Pendiente", medio: "Transferencia" }, { fecha: null, medio: "Efectivo", documento: "Factura N° 30" }, HOY), { estado: "Pagado", fecha: HOY, medio: "Efectivo", documento: "Factura N° 30" });
  assert.deepEqual(pagarCobro({ estado: "Pendiente", documento: "Factura N° 9" }, { fecha: "2026-12-07", medio: "Transferencia", documento: null }, HOY), { estado: "Pagado", fecha: "2026-12-07", medio: "Transferencia" });
});
