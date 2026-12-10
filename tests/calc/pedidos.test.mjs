import test from "node:test";
import assert from "node:assert/strict";
import { makeMotor } from "../../nueva/js/calc/motor.js";
import { sistemasPedido, sugerirPedidos, numLinea, totalPedido, nombreProveedor, telProveedor, textoProveedor, controlPedidos, compraDePedido, sobranteOps, pedidosSinPagar } from "../../nueva/js/calc/pedidos.js";

const T = "2026-12-08";
/* catálogo inventado (el repo es público) */
const MAT = [
  { id: "m-base", nombre: "Membrana Prueba", unidad: "tineta", precio: 100000, rendimiento: 15, rendUnidad: "m²", sistema: "Sistema Prueba", proveedor: "Proveedor Uno (Ana, +56 9 1234 5678)", stock: 1 },
  { id: "m-prim", nombre: "Imprimante Prueba", unidad: "unidad", precio: 50000, rendimiento: 50, rendUnidad: "m²", sistema: "Sistema Prueba", proveedor: "Proveedor Dos", stock: 5 },
  { id: "m-sin", nombre: "Aditivo Prueba", unidad: "kg", precio: 9000, rendimiento: null, sistema: "Sistema Prueba", proveedor: "", stock: 0 },
  { id: "m-sello", nombre: "Sellador Prueba", unidad: "cartucho", precio: 6000, rendimiento: 10, rendUnidad: "ml", sistema: "General", proveedor: "Proveedor Uno (Ana, +56 9 1234 5678)", stock: 2 },
  { id: "m-gen", nombre: "Gel General Prueba", unidad: "unidad", precio: 70000, rendimiento: 10, rendUnidad: "m²", sistema: "General", proveedor: "Proveedor Dos", stock: 0 },
  { id: "m-otro", nombre: "Otro Sistema", unidad: "unidad", precio: 1000, rendimiento: 10, rendUnidad: "m²", sistema: "Otro Sistema Prueba", proveedor: "", stock: 0 },
];
const OBRA = { id: "o1", nombre: "Obra Prueba", estado: "Programada", m2: 68, direccion: "Calle Falsa 123", comuna: "Ñuñoa", costoPrevisto: 1000000, moPrevista: 400000 };
const S0 = (extra = {}) => ({ obras: [OBRA], materiales: MAT.map(m => ({ ...m })), gastos: [], cobros: [], cotizaciones: [], agenda: [], clientes: [], config: [], fotos: [], pedidos: [], ...extra });

test("sistemasPedido: sistemas del catálogo sin General, ordenados", () => {
  assert.deepEqual(sistemasPedido(S0()), ["Otro Sistema Prueba", "Sistema Prueba"]);
});

test("sugerirPedidos: cantidades por rendimiento, merma y stock, agrupadas por proveedor", () => {
  const P = sugerirPedidos(S0(), { obraId: "o1", sistema: "Sistema Prueba", m2: 68, ml: 40, merma: 10 });
  // «Proveedor Dos» solo tenía el imprimante, cubierto por la bodega: no se arma un pedido vacío
  assert.deepEqual(P.map(p => p.proveedor), ["Proveedor Uno (Ana, +56 9 1234 5678)", "Sin proveedor"]);
  const L = Object.fromEntries(sugerirPedidos(S0({ materiales: MAT.map(m => ({ ...m, stock: m.id === "m-prim" ? 5 : m.stock, proveedor: "" })) }), { obraId: "o1", sistema: "Sistema Prueba", m2: 68, ml: 40, merma: 10 }).concat(P).flatMap(p => p.lineas).map(l => [l.materialId, l]));
  // 68 × 1,1 / 15 = 4,99 → 5 necesarias; 1 en bodega → 4
  assert.equal(L["m-base"].necesaria, 5); assert.equal(L["m-base"].bodega, 1); assert.equal(L["m-base"].cantidad, 4);
  // 68 × 1,1 / 50 = 1,5 → 2; hay 5 en bodega → 0, nunca negativo
  assert.equal(L["m-prim"].necesaria, 2); assert.equal(L["m-prim"].cantidad, 0);
  // sin rendimiento: se completa a mano
  assert.equal(L["m-sin"].necesaria, null); assert.equal(L["m-sin"].cantidad, 0);
  // General por ml: 40 × 1,1 / 10 = 4,4 → 5; 2 en bodega → 3
  assert.equal(L["m-sello"].cantidad, 3);
  // General por m² y otros sistemas no entran solos
  assert.ok(!L["m-gen"] && !L["m-otro"]);
  for (const p of P) { assert.equal(p.estado, "Borrador"); assert.equal(p.obraId, "o1"); assert.equal(p.sistema, "Sistema Prueba"); assert.equal(p.total, totalPedido(p)); }
  assert.equal(P.find(p => p.proveedor.startsWith("Proveedor Uno")).total, 4 * 100000 + 3 * 6000);
});

test("sugerirPedidos: sin ml no agrega los generales por ml", () => {
  const P = sugerirPedidos(S0(), { obraId: "o1", sistema: "Sistema Prueba", m2: 68, ml: 0, merma: 10 });
  assert.ok(!P.flatMap(p => p.lineas).some(l => l.materialId === "m-sello"));
});

test("numLinea y totalPedido: decimales con coma, vacíos e inválidos valen 0", () => {
  assert.deepEqual(numLinea({ cantidad: "2,5", precio: "1000" }), { cantidad: 2.5, precio: 1000, subtotal: 2500 });
  assert.deepEqual(numLinea({ cantidad: "", precio: null }), { cantidad: 0, precio: 0, subtotal: 0 });
  assert.deepEqual(numLinea({ cantidad: "abc", precio: "$12.500" }), { cantidad: 0, precio: 12500, subtotal: 0 });
  assert.equal(totalPedido({ lineas: [{ cantidad: 3, precio: 333.4 }, { cantidad: "x", precio: 5 }] }), 1000);
  assert.equal(totalPedido({}), 0);
});

test("nombreProveedor y telProveedor", () => {
  assert.equal(nombreProveedor("Proveedor Uno (Ana, +56 9 1234 5678)"), "Proveedor Uno");
  assert.equal(nombreProveedor("Tienda Prueba · fono 2 2222 2222"), "Tienda Prueba");
  assert.equal(nombreProveedor(""), "Sin proveedor");
  assert.equal(telProveedor("Proveedor Uno (Ana, +56 9 1234 5678)"), "56912345678");
  assert.equal(telProveedor("Proveedor Dos"), "");
});

test("textoProveedor: cantidades y dirección, sin precios ni fechas", () => {
  const p = { proveedor: "Proveedor Uno (Ana, +56 9 1234 5678)", lineas: [{ nombre: "Membrana Prueba", unidad: "tineta", cantidad: 4, precio: 100000 }, { nombre: "Nada", unidad: "kg", cantidad: 0, precio: 1 }, { nombre: "Sellador Prueba", unidad: "cartucho", cantidad: "1,5", precio: 6000 }] };
  const t = textoProveedor(p, OBRA);
  assert.match(t, /Drycochile/); assert.match(t, /4 tineta Membrana Prueba/); assert.match(t, /1,5 cartucho Sellador Prueba/);
  assert.match(t, /Calle Falsa 123, Ñuñoa/); assert.doesNotMatch(t, /Nada/); assert.doesNotMatch(t, /\$|100\.000/);
});

test("controlPedidos: suma pedidos sin compra (neto) a lo comprado; un pedido pagado no se cuenta dos veces", () => {
  const ped = [
    { id: "p1", obraId: "o1", estado: "Borrador", lineas: [{ cantidad: 1, precio: 119000 }] },
    { id: "p2", obraId: "o1", estado: "Pagado", gastoId: "g1", lineas: [{ cantidad: 1, precio: 238000 }] },
    { id: "p3", obraId: "otra", estado: "Borrador", lineas: [{ cantidad: 1, precio: 999999 }] },
  ];
  const S = S0({ gastos: [{ id: "g1", obraId: "o1", categoria: "Materiales", documento: "Sin documento", total: 200000, monto: 200000, fecha: T }], pedidos: ped });
  const c = controlPedidos(makeMotor(S, { today: T }), S.obras[0], S.pedidos);
  assert.equal(c.prev, 600000); assert.equal(c.real, 200000); assert.equal(c.enPedidos, 100000); assert.equal(c.total, 300000);
  assert.equal(c.nivel, "ok"); assert.equal(Math.round(c.pct * 100), 50);
  const sin = controlPedidos(makeMotor(S0({ obras: [{ ...OBRA, costoPrevisto: null }] }), { today: T }), { ...OBRA, costoPrevisto: null }, []);
  assert.equal(sin.nivel, "sin"); assert.equal(sin.pct, null);
});

test("compraDePedido: compra de Materiales ligada a la obra y al pedido", () => {
  const p = { id: "p1", obraId: "o1", proveedor: "Proveedor Uno (Ana, +56 9 1234 5678)", lineas: [{ nombre: "Membrana Prueba", unidad: "tineta", cantidad: 4, precio: 100000 }, { nombre: "Cero", cantidad: 0, precio: 5 }] };
  const g = compraDePedido(p, { total: 400000, documento: "Factura", fecha: T, folio: "123", porRecibir: "No" }, OBRA);
  assert.deepEqual({ ...g, descripcion: undefined }, { total: 400000, documento: "Factura", fecha: T, folio: "123", porRecibir: "No", categoria: "Materiales", obraId: "o1", proveedor: "Proveedor Uno", pedidoId: "p1", ivaManual: null, obraOrigenId: null, descripcion: undefined });
  assert.equal(g.descripcion, "Pedido de materiales: 4 tineta Membrana Prueba");
});

test("sobranteOps: suma el sobrante al stock del material", () => {
  const ops = sobranteOps(S0(), { "m-base": 2, "m-sello": "1,5", "m-x": 3, "m-prim": 0 });
  assert.deepEqual(ops, [{ c: "materiales", id: "m-base", data: { stock: 3 } }, { c: "materiales", id: "m-sello", data: { stock: 3.5 } }]);
});

test("pedidosSinPagar: obras activas con pedidos en borrador", () => {
  const S = S0({ obras: [OBRA, { id: "o2", nombre: "Terminada", estado: "Terminada" }, { id: "o3", nombre: "En curso", estado: "En curso" }],
    pedidos: [{ id: "a", obraId: "o1", estado: "Borrador" }, { id: "b", obraId: "o1", estado: "Borrador" }, { id: "c", obraId: "o2", estado: "Borrador" }, { id: "d", obraId: "o3", estado: "Pagado" }] });
  assert.deepEqual(pedidosSinPagar(S).map(x => [x.obra.id, x.n]), [["o1", 2]]);
});

import { catalogoPorProveedor, pedidosDesdeSeleccion, agregarABorradores } from "../../nueva/js/calc/pedidos.js";
const CAT = [
  ...MAT,
  { id: "m-solid", nombre: "MC Solid Prueba (adhesivo epóxico)", marca: "MC-Bauchemie", unidad: "unidad", precio: 57882, rendimiento: 10, rendUnidad: "ml", sistema: "General", proveedor: "Proveedor Uno", stock: 0 },
].map((m, i) => ({ marca: i % 2 ? "Marca B" : "Marca A", ...m }));

test("catalogoPorProveedor: proveedores (sin proveedor al final), marcas y productos; el buscador ignora tildes y mayúsculas", () => {
  const C = catalogoPorProveedor({ materiales: CAT }, "");
  assert.deepEqual(C.map(g => g.proveedor), ["Proveedor Dos", "Proveedor Uno", "Sin proveedor"]);
  const uno = C.find(g => g.proveedor === "Proveedor Uno");
  assert.equal(uno.contacto, "Proveedor Uno (Ana, +56 9 1234 5678)");   // el texto más completo, para WhatsApp
  assert.deepEqual(uno.marcas.map(m => m.marca), ["Marca A", "Marca B", "MC-Bauchemie"]);
  assert.equal(C.reduce((s, g) => s + g.marcas.reduce((t, m) => t + m.items.length, 0), 0), CAT.length);
  const S1 = catalogoPorProveedor({ materiales: CAT }, "mc sólid");
  assert.deepEqual(S1.flatMap(g => g.marcas.flatMap(m => m.items.map(x => x.id))), ["m-solid"]);
  assert.deepEqual(catalogoPorProveedor({ materiales: CAT }, "proveedor dos").map(g => g.proveedor), ["Proveedor Dos"]);
  assert.deepEqual(catalogoPorProveedor({ materiales: CAT }, "zzz"), []);
});

test("pedidosDesdeSeleccion: un borrador por proveedor con lo elegido; cantidad sugerida si hay superficie, si no 1", () => {
  const S = S0({ materiales: CAT });
  const P = pedidosDesdeSeleccion(S, { obraId: "o1", ids: ["m-solid", "m-base", "m-gen", "m-sin"], m2: 68, ml: 0, merma: 10 });
  assert.deepEqual(P.map(p => p.proveedor), ["Proveedor Dos", "Proveedor Uno (Ana, +56 9 1234 5678)", ""]);
  const L = Object.fromEntries(P.flatMap(p => p.lineas).map(l => [l.materialId, l.cantidad]));
  assert.deepEqual(L, { "m-gen": 8, "m-base": 4, "m-solid": 1, "m-sin": 1 });   // 68×1,1/10=7,48→8 · 5−1 · sin ml → 1 · sin rendimiento → 1
  assert.ok(P.every(p => p.estado === "Borrador" && p.total === totalPedido(p)));
  const cubierto = pedidosDesdeSeleccion(S0({ materiales: CAT.map(m => m.id === "m-prim" ? { ...m, stock: 9 } : m) }), { obraId: "o1", ids: ["m-prim"], m2: 68 });
  assert.equal(cubierto[0].lineas[0].cantidad, 1);   // elegido a mano aunque la bodega alcance: al menos 1
});

test("agregarABorradores: suma al borrador del mismo proveedor en la obra y crea los que faltan", () => {
  const S = S0({ materiales: CAT, pedidos: [
    { id: "pb", obraId: "o1", estado: "Borrador", proveedor: "Proveedor Uno", lineas: [{ materialId: "m-base", nombre: "Membrana Prueba", cantidad: 2, precio: 100000 }] },
    { id: "pp", obraId: "o1", estado: "Pagado", proveedor: "Proveedor Dos", lineas: [] },
    { id: "px", obraId: "otra", estado: "Borrador", proveedor: "Proveedor Dos", lineas: [] },
  ] });
  const nuevos = pedidosDesdeSeleccion(S, { obraId: "o1", ids: ["m-base", "m-solid", "m-gen"] });
  const { actualizar, crear } = agregarABorradores(S, "o1", nuevos);
  assert.equal(actualizar.length, 1); assert.equal(actualizar[0].id, "pb");
  assert.deepEqual(actualizar[0].data.lineas.map(l => [l.materialId, l.cantidad]), [["m-base", 2], ["m-solid", 1]]);   // lo que ya estaba no se duplica
  assert.equal(actualizar[0].data.proveedor, "Proveedor Uno (Ana, +56 9 1234 5678)");
  assert.equal(actualizar[0].data.total, 257882);
  assert.deepEqual(crear.map(p => p.proveedor), ["Proveedor Dos"]);   // el de Proveedor Dos ya está pagado: va uno nuevo
});

import { materialNuevo, proveedoresCatalogo } from "../../nueva/js/calc/pedidos.js";
test("materialNuevo: producto de otro proveedor listo para el catálogo; el teléfono queda en el proveedor para WhatsApp", () => {
  const m = materialNuevo({ nombre: " Rodillo Prueba ", proveedor: "Ferretería Prueba", telefono: "+56 9 8765 4321", marca: "", unidad: "unidad", precio: 4990 });
  assert.deepEqual(m, { nombre: "Rodillo Prueba", proveedor: "Ferretería Prueba (+56 9 8765 4321)", marca: null, unidad: "unidad", precio: 4990, categoria: "Otros", sistema: "General", stock: 0, minimo: 0 });
  assert.equal(telProveedor(m.proveedor), "56987654321");
  assert.equal(materialNuevo({ nombre: "X", proveedor: "Proveedor Uno (Ana, +56 9 1234 5678)", telefono: "" }).proveedor, "Proveedor Uno (Ana, +56 9 1234 5678)");
});
test("proveedoresCatalogo: nombres cortos sin repetir, con el contacto más completo", () => {
  assert.deepEqual(proveedoresCatalogo({ materiales: CAT }), [{ nombre: "Proveedor Dos", contacto: "Proveedor Dos" }, { nombre: "Proveedor Uno", contacto: "Proveedor Uno (Ana, +56 9 1234 5678)" }]);
});
