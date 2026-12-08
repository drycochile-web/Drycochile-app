/* Secciones que todavía viven en la app anterior (respaldo): se abren ahí con un botón para volver. */
export const LEGACY = sec => "../?desde=nueva#" + sec;
import { esc } from "../util.js";
import { vColeccion, vCambios } from "./coleccion.js";
import { vAnalisis } from "./analisis.js";
const SEC = {
  obras: ["Obras", "Avance, gastos, cobros y cierre de cada obra.", [["Obras", LEGACY("obras")], ["Compras y gastos", LEGACY("gastos")]]],
  dinero: ["Dinero", "Cobros, gastos, caja, Mis números y contabilidad.", [["Cobros", LEGACY("cobros")], ["Mis números", LEGACY("misnum")], ["Contabilidad", LEGACY("conta")], ["Gastos fijos", LEGACY("fijos")]]],
};
export function seccionPendiente(root, ctx, key) {
  const [t, d, links] = SEC[key];
  root.innerHTML = `<div class="pagehead"><h1>${esc(t)}</h1><p>${esc(d)} Esta sección se construye en la próxima etapa; mientras tanto, ábrela en la app anterior.</p></div>
  <div class="list">${links.map(([n, h]) => `<a class="item linkrow" href="${h}" data-legacy><div class="body"><div class="t">${esc(n)}</div></div><span class="act">Abrir</span></a>`).join("")}</div>`;
}
export function vMas(root, ctx, sub) {
  const [a, b] = String(sub || "").split("/");
  if (a === "c" && b) return vColeccion(root, ctx, b);
  if (a === "cambios") return vCambios(root, ctx);
  if (a === "analisis") return vAnalisis(root, ctx);
  const th = ctx.theme();
  const items = [["Comercial", "Solicitudes, clientes y cotizaciones", "#comercial"], ["Materiales y precios", "Precios, rendimientos y stock", "#mas/c/materiales"], ["Servicios", "Fichas para el cliente", "#mas/c/servicios"], ["Plantillas de cotización", "Ítems, beneficios y observaciones", "#mas/c/plantillas"],
    ["Acrimper", "Productos y stock", "#mas/c/productos"], ["Ventas Acrimper", "Ventas de productos", "#mas/c/ventas"], ["Equipo", "Personas que trabajan contigo", "#mas/c/equipo"], ["Análisis", "Ganancia por servicio, comuna y origen; duplicados", "#mas/analisis"], ["Registro de cambios", "Quién cambió qué", "#mas/cambios"],
    ["Biblioteca técnica", "Guías y fichas técnicas (app anterior)", LEGACY("biblioteca")], ["Cotizador rápido y costos", "Cotización en PDF, costos y margen, Impelast (app anterior)", LEGACY("cotpdf")], ["Marketing", "Google, reseñas y redes (app anterior)", LEGACY("marketing")], ["Simulador de caja", "Escenarios de caja (app anterior)", LEGACY("caja")], ["Mi tarjeta", "Tarjeta digital", "../tarjeta/"], ["Usuarios y respaldo", "Solo tú das acceso (app anterior)", LEGACY("usuarios")]];
  const LIM = ["#mas/c/servicios", "#mas/c/productos", "#mas/c/ventas", "../tarjeta/"];
  const vis = ctx.limitado ? items.filter(i => LIM.includes(i[2])) : items;
  root.innerHTML = `<div class="pagehead"><h1>Más</h1></div>
  <div class="list morelist">
    <div class="item"><div class="body"><div class="t">Apariencia</div><div class="d" style="margin-top:6px"><span class="theme" role="group" aria-label="Tema">
      ${[["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(([k, n]) => `<button data-theme-set="${k}" aria-pressed="${th === k}">${n}</button>`).join("")}</span></div></div></div>
    ${vis.map(([t, d, h]) => `<a class="item linkrow" href="${h}"${h.startsWith("../?desde=") ? " data-legacy" : ""}><div class="body"><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div><span class="act">Abrir</span></a>`).join("")}
    <button class="item linkrow" data-salir><div class="body"><div class="t">Salir</div><div class="d">Cerrar la sesión en este equipo</div></div></button>
  </div>`;
  root.querySelectorAll("[data-theme-set]").forEach(b => b.onclick = () => { ctx.setTheme(b.dataset.themeSet); vMas(root, ctx, sub); });
  root.querySelector("[data-salir]").onclick = () => ctx.logout();
}
