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

/* Actualización automática: reemplazo, cobro pagado y obra pausada (pedido de Nicolás, 09-12-2026) */
import { reemplazadas, efectosCobro, atrasadas } from "../../nueva/js/calc/edicion.js";

const cots = () => ({ ...base(), cotizaciones: [
  { id: "q1", numero: "1343", clienteId: "c1", estado: "Enviada", seguimiento: "2026-12-02", notas: "Nota." },
  { id: "q2", numero: "1344", clienteId: "c1", estado: "Vencida", seguimiento: null },
  { id: "q3", numero: "1300", clienteId: "c1", estado: "Aceptada" },
  { id: "q4", numero: "1301", clienteId: "c9", estado: "Enviada" }] });

test("reemplazo: la COT que dice «Reemplaza las COT 1343 y 1344» deja esas dos como reemplazadas y sin seguimiento", () => {
  const ops = reemplazadas(cots(), "n1", { numero: "1405", clienteId: "c1", descripcion: "Propuesta unificada. Reemplaza las COT 1343 y 1344, con 10 % de descuento." }, HOY);
  assert.deepEqual(ops.map(o => o.id).sort(), ["q1", "q2"]);
  for (const o of ops) { assert.equal(o.op, "set"); assert.equal(o.c, "cotizaciones"); assert.equal(o.data.estado, "Rechazada"); assert.equal(o.data.seguimiento, null); assert.match(o.data.motivoRechazo, /Reemplazada por la COT 1405/); }
  assert.match(ops.find(o => o.id === "q1").data.notas, /^Nota\.\n08-12-2026: reemplazada por la COT 1405/);
});
test("reemplazo: también en el sector del PDF y con «reemplaza la COT»; no toca aceptadas, otros clientes ni a sí misma", () => {
  const S = cots();
  assert.deepEqual(reemplazadas(S, "n1", { numero: "1406", clienteId: "c1", pdf: { sector: "Terraza, 80 m² (reemplaza la COT 1343)." } }, HOY).map(o => o.id), ["q1"]);
  assert.deepEqual(reemplazadas(S, "n1", { numero: "1407", clienteId: "c1", descripcion: "Reemplaza la COT 1300 y la COT 1301" }, HOY), []);
  assert.deepEqual(reemplazadas(S, "q1", { numero: "1343", clienteId: "c1", notas: "Reemplazada por la COT 1405" }, HOY), []);
  assert.deepEqual(reemplazadas(S, "n1", { numero: "1408", clienteId: "c1", descripcion: "Terraza sin reemplazos" }, HOY), []);
});
test("cobro pagado: cierra las tareas de cobro de la obra; si queda otro pendiente, solo las de ese tipo", () => {
  const S = { ...base(), cobros: [{ id: "a", obraId: "o1", tipo: "Anticipo", estado: "Pagado" }, { id: "s", obraId: "o1", tipo: "Saldo final", estado: "Pendiente" }],
    agenda: [{ id: "t1", obraId: "o1", titulo: "Confirmar transferencia del anticipo", hecho: false }, { id: "t2", obraId: "o1", titulo: "Cobro 40 % saldo", hecho: false },
      { id: "t3", obraId: "o1", titulo: "Inicio de obra", hecho: false }, { id: "t4", obraId: "o2", titulo: "Cobro anticipo", hecho: false }] };
  assert.deepEqual(efectosCobro(S, S.cobros[0]).map(o => o.id), ["t1"]);
  S.cobros[1].estado = "Pagado";
  assert.deepEqual(efectosCobro(S, S.cobros[1]).map(o => o.id).sort(), ["t1", "t2"]);
  assert.ok(efectosCobro(S, S.cobros[1]).every(o => o.c === "agenda" && o.data.hecho === true));
  assert.deepEqual(efectosCobro(S, { ...S.cobros[1], estado: "Pendiente" }), []);
  assert.deepEqual(efectosCobro(S, { id: "v", tipo: "Visita técnica", estado: "Pagado", obraId: null }), []);
});
test("obra pausada: sus tareas vencidas no aparecen como atrasadas", () => {
  const S = { ...base(), obras: [{ id: "o1", estado: "Pausada" }, { id: "o2", estado: "En curso" }],
    agenda: [{ id: "a1", obraId: "o1", fecha: "2026-12-01", hecho: false }, { id: "a2", obraId: "o2", fecha: "2026-12-02", hecho: false },
      { id: "a3", obraId: null, fecha: "2026-11-30", hecho: false }, { id: "a4", obraId: "o2", fecha: "2026-12-03", hecho: true }, { id: "a5", obraId: "o2", fecha: HOY, hecho: false }] };
  assert.deepEqual(atrasadas(S, HOY).map(a => a.id), ["a3", "a2"]);
});

/* Agendar obras activas (pedido de Nicolás, 09-12-2026) */
import { diasHabilesFin, plazoCot, agendarObra } from "../../nueva/js/calc/edicion.js";

test("agendar: el término cuenta días hábiles desde el inicio (sin sábado ni domingo)", () => {
  assert.equal(diasHabilesFin("2026-12-15", 4), "2026-12-18");
  assert.equal(diasHabilesFin("2026-12-17", 4), "2026-12-22");
  assert.equal(diasHabilesFin("2026-12-15", 1), "2026-12-15");
});
test("agendar: el plazo sale de la cotización («Plazo 5 días hábiles», «Plazo máximo 3 días hábiles»)", () => {
  assert.equal(plazoCot({ descripcion: "Terraza 80 m². Plazo 5 días hábiles." }), 5);
  assert.equal(plazoCot({ descripcion: "Pasillos. Plazo máximo 3 días hábiles. Pago 60/40" }), 3);
  assert.equal(plazoCot({ descripcion: "Sin plazo" }), null);
});
test("agendar: guarda inicio y término, y deja el inicio en la agenda con la hora", () => {
  const S = base();
  const ops = agendarObra(S, S.obras[0], { inicio: "2026-12-15", hora: "09:00", dias: 4 }, HOY);
  const so = ops.find(o => o.c === "obras"); assert.deepEqual(so.data, { inicio: "2026-12-15", termino: "2026-12-18" });
  const ini = ops.find(o => o.c === "agenda" && o.data.tipo === "Inicio de obra");
  assert.equal(ini.op, "add"); assert.equal(ini.data.fecha, "2026-12-15"); assert.equal(ini.data.hora, "09:00"); assert.equal(ini.data.hecho, false);
  assert.equal(ops.find(o => o.c === "agenda" && o.data.tipo === "Entrega").data.fecha, "2026-12-18");
  S.agenda.push({ id: "ai", obraId: "o1", tipo: "Inicio de obra", fecha: "2026-12-10", hora: null, hecho: false });
  const re = agendarObra(S, S.obras[0], { inicio: "2026-12-16", hora: "10:30", dias: 2 }, HOY).filter(o => o.id === "ai");
  assert.deepEqual(Object.assign({}, ...re.map(o => o.data)), { fecha: "2026-12-16", hora: "10:30" });
  assert.equal(agendarObra(S, S.obras[0], { inicio: "", dias: 2 }, HOY).error.length > 0, true);
});
