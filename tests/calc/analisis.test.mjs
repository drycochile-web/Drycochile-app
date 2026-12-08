import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { rentabilidad, duplicados } from "../../nueva/js/calc/analisis.js";

const base = () => ({ agenda: [], clientes: [], cotizaciones: [], obras: [], gastos: [], cobros: [], solicitudes: [], fijos: [], movcaja: [], config: [], productos: [], ventas: [], cuadraturas: [] });

test("rentabilidad agrupa obras por servicio, comuna y origen con neto, gastos, ganancia y margen", () => {
  const S = base();
  S.clientes.push({ id: "c1", nombre: "Cliente Uno", origen: "Formulario web" }, { id: "c2", nombre: "Cliente Dos" });
  S.solicitudes.push({ id: "s2", clienteId: "c2", origen: "WhatsApp" });
  S.obras.push({ id: "o1", clienteId: "c1", servicio: "Terrazas", comuna: "Ñuñoa", neto: 1000000, estado: "Terminada" },
               { id: "o2", clienteId: "c2", servicio: "Terrazas", comuna: "Las Condes", neto: 500000, estado: "Terminada" },
               { id: "o3", clienteId: "c2", servicio: "Cubiertas", comuna: "Las Condes", neto: 2000000, estado: "En curso" });
  S.gastos.push({ id: "g1", obraId: "o1", monto: 400000 }, { id: "g2", obraId: "o2", monto: 300000 }, { id: "g3", obraId: "o3", monto: 100000 });
  const M = makeMotor(S, { today: "2026-12-08" });
  const R = rentabilidad(S, M);  // solo obras terminadas
  const t = R.servicio.find(x => x.k === "Terrazas");
  assert.deepEqual([t.n, t.neto, t.gastos, t.ganancia], [2, 1500000, 700000, 800000]);
  assert.equal(Math.round(t.margen * 1000), 533);
  assert.equal(R.servicio.find(x => x.k === "Cubiertas"), undefined);
  assert.equal(R.comuna.find(x => x.k === "Ñuñoa").ganancia, 600000);
  assert.equal(R.origen.find(x => x.k === "Formulario web").n, 1);
  assert.equal(R.origen.find(x => x.k === "WhatsApp").ganancia, 200000);
  assert.equal(R.total.n, 2);
  const T = rentabilidad(S, M, { todas: true });
  assert.equal(T.total.n, 3);
});

test("rentabilidad ordena por ganancia y deja «Sin dato» cuando falta el campo", () => {
  const S = base();
  S.obras.push({ id: "o1", neto: 100, estado: "Terminada" }, { id: "o2", servicio: "Losas", neto: 900, estado: "Terminada" });
  const R = rentabilidad(S, makeMotor(S, { today: "2026-12-08" }));
  assert.deepEqual(R.servicio.map(x => x.k), ["Losas", "Sin dato"]);
});

test("duplicados: clientes con el mismo teléfono, correo o nombre", () => {
  const S = base();
  S.clientes.push({ id: "a", nombre: "María Pérez", telefono: "+56 9 1111 2222" }, { id: "b", nombre: "maria perez", telefono: "" },
                  { id: "c", nombre: "Otro Nombre", telefono: "911112222" }, { id: "d", nombre: "Sin Relación", email: "x@y.cl" },
                  { id: "e", nombre: "Distinto", email: "X@Y.cl " });
  const D = duplicados(S);
  const grupos = D.clientes.map(g => g.ids.slice().sort().join(","));
  assert.ok(grupos.includes("a,b,c"), grupos);
  assert.ok(grupos.includes("d,e"), grupos);
  assert.equal(D.clientes.length, 2);
});

test("duplicados: solicitudes del mismo teléfono o correo a 14 días o menos", () => {
  const S = base();
  S.solicitudes.push({ id: "s1", nombre: "Ana", telefono: "+56 9 3333 4444", fecha: "2026-12-01" },
                     { id: "s2", nombre: "Ana B", telefono: "933334444", fecha: "2026-12-10" },
                     { id: "s3", nombre: "Ana C", telefono: "933334444", fecha: "2027-02-01" },
                     { id: "s4", nombre: "Pedro", email: "p@q.cl", fecha: "2026-12-05" });
  const D = duplicados(S);
  assert.deepEqual(D.solicitudes.map(g => g.ids.slice().sort().join(",")), ["s1,s2"]);
});

test("duplicados: una persona y su comunidad o empresa pueden compartir teléfono o correo sin ser duplicado", () => {
  const S = base();
  S.clientes.push({ id: "p", nombre: "Persona Contacto", tipo: "Persona", telefono: "+56 9 5555 6666", email: "adm@x.cl" },
                  { id: "q", nombre: "Comunidad Prueba", tipo: "Comunidad / edificio", telefono: "955556666", email: "adm@x.cl" },
                  { id: "r", nombre: "Empresa Prueba", tipo: "Empresa", email: "adm@x.cl" });
  assert.deepEqual(duplicados(S).clientes.map(g => g.ids.slice().sort().join(",")), ["q,r"]);
});
