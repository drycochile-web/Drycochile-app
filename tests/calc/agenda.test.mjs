import test from "node:test";
import assert from "node:assert/strict";
import { expandir, conflictos, enlaces, region, PLANTILLAS } from "../../nueva/js/calc/agenda.js";

test("actividad de varios días aparece en cada día, cruzando de mes", () => {
  const occ = expandir([{ id: "a", fecha: "2026-11-30", fechaFin: "2026-12-02" }], "2026-11-29", "2026-12-03");
  assert.deepEqual(occ.map(o => o.dia), ["2026-11-30", "2026-12-01", "2026-12-02"]);
});
test("expandir respeta el rango pedido", () => {
  const occ = expandir([{ id: "a", fecha: "2026-11-30", fechaFin: "2026-12-02" }], "2026-12-01", "2026-12-31");
  assert.deepEqual(occ.map(o => o.dia), ["2026-12-01", "2026-12-02"]);
});
test("semana del cambio de hora tiene 7 días", () => {
  const acts = Array.from({ length: 7 }, (_, i) => ({ id: "x" + i, fecha: `2027-0${i < 2 ? "3" : "4"}-${String(i < 2 ? 30 + i : i - 1).padStart(2, "0")}` }));
  assert.equal(expandir(acts, "2027-03-30", "2027-04-05").length, 7);
});
test("choque de horas", () => {
  const A = [{ id: "a", fecha: "2026-12-09", hora: "10:00", horaFin: "11:30" }, { id: "b", fecha: "2026-12-09", hora: "11:00" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), [["a", "b"]]);
});
test("sin hora de término dura 60 minutos", () => {
  const A = [{ id: "a", fecha: "2026-12-09", hora: "10:00" }, { id: "b", fecha: "2026-12-09", hora: "11:00" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), []);
});
test("Santiago y Viña con 60 minutos entre medio chocan", () => {
  const A = [{ id: "a", fecha: "2026-12-09", hora: "10:00", horaFin: "11:00", direccion: "Ñuñoa" }, { id: "b", fecha: "2026-12-09", hora: "12:00", direccion: "Calle 5, Viña del Mar" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), [["a", "b"]]);
});
test("Santiago y Viña con 90 minutos entre medio no chocan", () => {
  const A = [{ id: "a", fecha: "2026-12-09", hora: "10:00", horaFin: "11:00", direccion: "Ñuñoa" }, { id: "b", fecha: "2026-12-09", hora: "12:30", direccion: "Viña del Mar" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), []);
});
test("actividad sin hora no choca", () => {
  const A = [{ id: "a", fecha: "2026-12-09" }, { id: "b", fecha: "2026-12-09", hora: "10:00" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), []);
});
test("región por dirección", () => {
  assert.equal(region("Av. Libertad 1200, Viña del Mar"), "V");
  assert.equal(region("Reñaca"), "V");
  assert.equal(region("Las Condes"), "RM");
  assert.equal(region(""), null);
});
test("enlaces arman tel, mapas, WhatsApp y Google Calendar", () => {
  const e = enlaces({ titulo: "Visita técnica, Casa", tipo: "Visita técnica", fecha: "2026-12-09", hora: "15:30", horaFin: "16:30", direccion: "Av. Libertad 1200, Viña del Mar" }, { nombre: "Ana", telefono: "+56 9 5606 9678" });
  assert.equal(e.tel, "tel:+56956069678");
  assert.match(e.whatsapp, /^https:\/\/wa\.me\/56956069678\?text=/);
  assert.match(decodeURIComponent(e.whatsapp), /Hola Ana, le confirmo la visita técnica del miércoles 9 de diciembre a las 15:30 en Av\. Libertad 1200, Viña del Mar\. Saludos, Nicolás Vergara, DrycoChile/);
  assert.equal(e.maps, "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Av. Libertad 1200, Viña del Mar"));
  assert.equal(e.waze, "https://waze.com/ul?q=" + encodeURIComponent("Av. Libertad 1200, Viña del Mar"));
  assert.match(e.gcal, /dates=20261209T153000\/20261209T163000/);
  assert.match(e.gcal, /ctz=America%2FSantiago/);
});
test("teléfono de 9 dígitos sin código de país", () => {
  assert.equal(enlaces({ fecha: "2026-12-09" }, { telefono: "9 5606 9678" }).tel, "tel:+56956069678");
});
test("sin teléfono ni dirección los enlaces quedan vacíos", () => {
  const e = enlaces({ fecha: "2026-12-09" }, null);
  assert.equal(e.tel, ""); assert.equal(e.whatsapp, ""); assert.equal(e.maps, "");
});
test("plantilla de visita técnica", () => {
  assert.deepEqual(PLANTILLAS["Visita técnica"], ["Medir m²", "Fotos del estado", "Revisar pendientes y desagües", "Identificar sistema a cotizar", "Anotar accesos y horario"]);
  assert.deepEqual(PLANTILLAS["Entrega"], ["Recorrido con el cliente", "Acta de entrega firmada", "Cobro del saldo", "Fotos finales"]);
});

test("actividad sin dirección no genera choque por traslado", () => {
  const A = [{ id: "a", fecha: "2026-12-09", hora: "10:00", horaFin: "11:00" }, { id: "b", fecha: "2026-12-09", hora: "12:00", direccion: "Viña del Mar" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), []);
});
test("el WhatsApp usa el artículo correcto según el tipo", () => {
  const msg = t => decodeURIComponent(enlaces({ tipo: t, fecha: "2026-12-09" }, { nombre: "Ana", telefono: "912345678" }).whatsapp);
  assert.match(msg("Inicio de obra"), /le confirmo el inicio de obra del/);
  assert.match(msg("Trabajo en obra"), /le confirmo el trabajo en obra del/);
  assert.match(msg("Seguimiento"), /le confirmo el seguimiento del/);
  assert.match(msg("Visita técnica"), /le confirmo la visita técnica del/);
  assert.match(msg("Entrega"), /le confirmo la entrega del/);
  assert.match(msg("Compra de materiales"), /le confirmo la compra de materiales del/);
  assert.match(msg(undefined), /le confirmo la actividad del/);
});
test("conflictos en la ficha considera actividades de varios días", () => {
  const A = [{ id: "a", fecha: "2026-12-08", fechaFin: "2026-12-10", hora: "10:00", horaFin: "12:00" }, { id: "b", fecha: "2026-12-09", hora: "11:00" }];
  assert.deepEqual(conflictos(A, "2026-12-09"), [["a", "b"]]);
});
