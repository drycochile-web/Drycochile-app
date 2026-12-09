/* Pruebas del módulo «agenda → Google Calendar al instante» del Apps Script, con un calendario de mentira. */
/* calendario.gs es copia del bloque que está en el Apps Script «DrycoChile app» (versión 19). Si se cambia allá, se cambia acá primero y se prueba:
   node --test tests/servidor/*.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const SRC = fs.existsSync(new URL("./calendario.gs", import.meta.url)) ? fs.readFileSync(new URL("./calendario.gs", import.meta.url), "utf8") : "";
const p2 = n => ("0" + n).slice(-2);
const diaLocal = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
/* Santiago en diciembre: UTC-3 */
const stgo = s => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(s); return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 3, +m[5])); };
const hora = d => new Date(d.getTime() - 3 * 36e5).toISOString().slice(0, 16).replace("T", " ");

function mundo({ falla = false } = {}) {
  let n = 0; const evs = [], llamadas = [];
  const mk = o => { const e = { id: "ev" + (++n), ...o,
    getId() { return this.id; }, getDescription() { return this.description; }, getTitle() { return this.title; }, getLocation() { return this.location; },
    isAllDayEvent() { return this.dia; }, getStartTime() { return this.ini; }, getEndTime() { return this.fin; },
    setTitle(t) { llamadas.push("setTitle"); this.title = t; }, setLocation(l) { llamadas.push("setLocation"); this.location = l; }, setDescription(t) { llamadas.push("setDescription"); this.description = t; },
    setTime(a, b) { llamadas.push("setTime"); this.dia = false; this.ini = a; this.fin = b; },
    setAllDayDate(d) { llamadas.push("setAllDayDate"); this.dia = true; this.ini = stgo(diaLocal(d) + " 00:00"); this.fin = new Date(this.ini.getTime() + 864e5); },
    setAllDayDates(a, b) { llamadas.push("setAllDayDates"); this.dia = true; this.ini = stgo(diaLocal(a) + " 00:00"); this.fin = stgo(diaLocal(b) + " 00:00"); },
    deleteEvent() { llamadas.push("deleteEvent"); evs.splice(evs.indexOf(this), 1); } }; evs.push(e); return e; };
  const cal = {
    getEvents(a, b, op) { llamadas.push(op && op.search ? "buscar" : "listar"); return evs.filter(e => e.ini < b && e.fin > a && (!op || !op.search || (e.description || "").includes(op.search))); },
    createEvent(t, a, b, op) { llamadas.push("createEvent"); return mk({ title: t, ini: a, fin: b, dia: false, description: op.description, location: op.location }); },
    createAllDayEvent(t, a, b, op) { llamadas.push("createAllDayEvent"); if (!(b instanceof Date)) { op = b; b = null; } const i = stgo(diaLocal(a) + " 00:00"); return mk({ title: t, ini: i, fin: b ? stgo(diaLocal(b) + " 00:00") : new Date(i.getTime() + 864e5), dia: true, description: op.description, location: op.location }); },
  };
  const errores = [];
  const ctx = vm.createContext({ console: { error: m => errores.push(String(m)) }, Date, Math, String, JSON,
    Utilities: { parseDate: (s, tz, f) => { assert.equal(tz, "America/Santiago"); assert.equal(f, "yyyy-MM-dd HH:mm"); return stgo(s); } },
    CalendarApp: { getDefaultCalendar() { if (falla) throw new Error("sin permiso"); return cal; } } });
  vm.runInContext(SRC, ctx);
  return { ctx, evs, cal, mk, llamadas, errores, de: id => evs.filter(e => (e.description || "").includes("[app:" + id + "|")) };
}
const A = { titulo: "Visita técnica · Cliente", tipo: "Visita técnica", fecha: "2026-12-09", hora: "10:00", horaFin: "11:30", direccion: "Av. Ejemplo 100, Viña del Mar", notas: "Llevar medidor", hecho: false };

test("cuándo: con hora de término posterior usa esa hora", () => { const { ctx } = mundo(); assert.deepEqual({ ...ctx.calCuando_(A) }, { dia: false, ini: "2026-12-09 10:00", fin: "2026-12-09 11:30" }); });
test("cuándo: sin hora de término, o con una anterior, dura una hora", () => { const { ctx } = mundo();
  assert.equal(ctx.calCuando_({ ...A, horaFin: "" }).fin, "2026-12-09 11:00"); assert.equal(ctx.calCuando_({ ...A, horaFin: "09:00" }).fin, "2026-12-09 11:00"); });
test("cuándo: a las 23:30 termina a las 00:30 del día siguiente", () => { const { ctx } = mundo(); assert.equal(ctx.calCuando_({ ...A, hora: "23:30", horaFin: "" }).fin, "2026-12-10 00:30"); });
test("cuándo: la hora «9:00» vale como 09:00", () => { const { ctx } = mundo(); assert.equal(ctx.calCuando_({ ...A, hora: "9:00", horaFin: "" }).ini, "2026-12-09 09:00"); });
test("cuándo: sin hora es de día completo y termina el día siguiente", () => { const { ctx } = mundo(); assert.deepEqual({ ...ctx.calCuando_({ ...A, hora: "", horaFin: "" }) }, { dia: true, ini: "2026-12-09", fin: "2026-12-10" }); });
test("cuándo: trabajo de varios días sin hora llega hasta el día siguiente al último", () => { const { ctx } = mundo(); assert.equal(ctx.calCuando_({ ...A, hora: "", fechaFin: "2026-12-31" }).fin, "2027-01-01"); });
test("cuándo: varios días con hora termina el último día", () => { const { ctx } = mundo(); assert.equal(ctx.calCuando_({ ...A, fechaFin: "2026-12-11" }).fin, "2026-12-11 11:30"); });
test("cuándo: una fecha de término anterior al inicio no cuenta", () => { const { ctx } = mundo(); assert.equal(ctx.calCuando_({ ...A, fechaFin: "2026-12-01" }).fin, "2026-12-09 11:30"); });
test("cuándo: sin fecha válida no va al calendario", () => { const { ctx } = mundo(); for (const f of ["", null, undefined, "09-12-2026", "2026-13-40", "mañana"]) assert.equal(ctx.calCuando_({ ...A, fecha: f }), null, String(f)); assert.equal(ctx.calCuando_(null), null); });

test("texto: tipo, notas, enlace, firma y marca en la última línea", () => { const { ctx } = mundo();
  assert.equal(ctx.calTexto_("a1", A, "08-12-2026 20:41"), "Tipo: Visita técnica\n\nLlevar medidor\n\nVer en la app: https://app.drycochile.cl/nueva/#agenda\nSincronizado desde la app DrycoChile. Los cambios se hacen en la app.\n[app:a1|08-12-2026 20:41]"); });
test("texto: sin notas no deja el hueco, y sin sello usa «-»", () => { const { ctx } = mundo();
  assert.equal(ctx.calTexto_("a1", { ...A, notas: "" }, ""), "Tipo: Visita técnica\n\nVer en la app: https://app.drycochile.cl/nueva/#agenda\nSincronizado desde la app DrycoChile. Los cambios se hacen en la app.\n[app:a1|-]"); });
test("texto: las notas largas se cortan en 1.500 caracteres y terminan en «…»", () => { const { ctx } = mundo(); const t = ctx.calTexto_("a1", { ...A, notas: "x".repeat(4000) }, "s"); const n = t.split("\n\n")[1]; assert.equal(n.length, 1501); assert.ok(n.endsWith("…")); });
test("título: lo hecho lleva «✓ » delante", () => { const { ctx } = mundo(); assert.equal(ctx.calTitulo_({ ...A, hecho: true }), "✓ Visita técnica · Cliente"); assert.equal(ctx.calTitulo_(A), "Visita técnica · Cliente"); });

test("actividad nueva con hora: crea un evento a esa hora de Chile, con dirección y marca", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "08-12-2026 20:41");
  assert.equal(w.evs.length, 1); const e = w.evs[0]; assert.equal(e.title, A.titulo); assert.equal(e.dia, false); assert.equal(hora(e.ini), "2026-12-09 10:00"); assert.equal(hora(e.fin), "2026-12-09 11:30");
  assert.equal(e.location, A.direccion); assert.ok(e.description.endsWith("[app:a1|08-12-2026 20:41]")); assert.ok(!w.llamadas.includes("buscar"), "una actividad nueva no necesita la búsqueda amplia"); assert.deepEqual(w.errores, []); });
test("actividad nueva sin hora: evento de día completo en ese día", () => { const w = mundo(); w.ctx.calSync_("a1", null, { ...A, hora: "", horaFin: "" }, "s");
  const e = w.evs[0]; assert.equal(e.dia, true); assert.equal(hora(e.ini), "2026-12-09 00:00"); assert.equal(hora(e.fin), "2026-12-10 00:00"); });
test("varios días sin hora: de día completo hasta el último día inclusive", () => { const w = mundo(); w.ctx.calSync_("a1", null, { ...A, hora: "", fechaFin: "2026-12-11" }, "s");
  const e = w.evs[0]; assert.equal(hora(e.ini), "2026-12-09 00:00"); assert.equal(hora(e.fin), "2026-12-12 00:00"); });
test("cambio de fecha: mueve el mismo evento, sin duplicarlo, y deja el sello nuevo", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s1"); const id = w.evs[0].id;
  w.ctx.calSync_("a1", A, { ...A, fecha: "2026-12-15", hora: "15:00", horaFin: "" }, "s2");
  assert.equal(w.evs.length, 1); const e = w.evs[0]; assert.equal(e.id, id); assert.equal(hora(e.ini), "2026-12-15 15:00"); assert.equal(hora(e.fin), "2026-12-15 16:00"); assert.ok(e.description.endsWith("[app:a1|s2]")); assert.ok(!e.description.includes("s1")); });
test("marcar hecho: cambia solo el título y el sello", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s1"); w.llamadas.length = 0;
  w.ctx.calSync_("a1", A, { ...A, hecho: true }, "s2");
  assert.equal(w.evs[0].title, "✓ " + A.titulo); assert.deepEqual(w.llamadas.filter(x => x.startsWith("set")).sort(), ["setDescription", "setTitle"]); });
test("de con hora a día completo y de vuelta", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s1");
  w.ctx.calSync_("a1", A, { ...A, hora: "", horaFin: "" }, "s2"); assert.equal(w.evs.length, 1); assert.equal(w.evs[0].dia, true); assert.equal(hora(w.evs[0].ini), "2026-12-09 00:00");
  w.ctx.calSync_("a1", { ...A, hora: "" }, A, "s3"); assert.equal(w.evs.length, 1); assert.equal(w.evs[0].dia, false); assert.equal(hora(w.evs[0].ini), "2026-12-09 10:00"); });
test("guardar dos veces la misma actividad nueva no la duplica", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s1"); w.ctx.calSync_("a1", null, A, "s1"); assert.equal(w.evs.length, 1); });
test("si había dos eventos de la misma actividad, queda uno", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s1");
  w.cal.createEvent(A.titulo, stgo("2026-12-09 10:00"), stgo("2026-12-09 11:30"), { description: w.evs[0].description, location: "" }); assert.equal(w.evs.length, 2);
  w.ctx.calSync_("a1", A, A, "s2"); assert.equal(w.de("a1").length, 1); assert.ok(w.evs[0].description.endsWith("[app:a1|s2]")); });
test("no toca eventos ajenos ni los de otra actividad con id parecido", () => { const w = mundo();
  const mio = w.cal.createEvent("Dentista", stgo("2026-12-09 10:00"), stgo("2026-12-09 11:00"), { description: "personal", location: "" });
  w.ctx.calSync_("a10", null, { ...A, titulo: "Otra" }, "s"); w.ctx.calSync_("a1", null, A, "s");
  w.ctx.calSync_("a1", A, { ...A, fecha: "2026-12-20" }, "s2"); w.ctx.calBorrar_("a1", { ...A, fecha: "2026-12-20" });
  assert.ok(w.evs.includes(mio)); assert.equal(mio.title, "Dentista"); assert.equal(hora(mio.ini), "2026-12-09 10:00");
  assert.equal(w.de("a10").length, 1); assert.equal(hora(w.de("a10")[0].ini), "2026-12-09 10:00"); assert.equal(w.de("a1").length, 0); assert.equal(w.evs.length, 2); });
test("eliminar la actividad borra su evento", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s"); w.ctx.calBorrar_("a1", A); assert.equal(w.evs.length, 0); assert.deepEqual(w.errores, []); });
test("si el evento quedó en otra fecha, lo encuentra igual y no crea otro", () => { const w = mundo(); w.ctx.calSync_("a1", null, { ...A, fecha: "2026-11-02" }, "s0");
  w.ctx.calSync_("a1", { ...A, fecha: "2026-12-09" }, { ...A, fecha: "2026-12-16" }, "s2");
  assert.equal(w.evs.length, 1); assert.equal(hora(w.evs[0].ini), "2026-12-16 10:00"); assert.ok(w.llamadas.includes("buscar")); });
test("eliminar sin saber la fecha anterior también lo encuentra", () => { const w = mundo(); w.ctx.calSync_("a1", null, A, "s"); w.ctx.calBorrar_("a1", null); assert.equal(w.evs.length, 0); });
test("una actividad sin fecha válida no crea nada", () => { const w = mundo(); w.ctx.calSync_("a1", null, { ...A, fecha: "" }, "s"); assert.equal(w.evs.length, 0); assert.deepEqual(w.llamadas, []); });
test("si el calendario falla, no lanza error (guardar en la app sigue)", () => { const w = mundo({ falla: true });
  assert.doesNotThrow(() => { w.ctx.calSync_("a1", null, A, "s"); w.ctx.calBorrar_("a1", A); }); assert.equal(w.errores.length, 2); });
test("apagado con CAL.ACTIVO = false no hace nada", () => { const w = mundo(); vm.runInContext("CAL.ACTIVO = false", w.ctx); w.ctx.calSync_("a1", null, A, "s"); assert.equal(w.evs.length, 0); });
