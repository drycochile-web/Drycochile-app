/* Secciones que todavía viven en la app actual: enlace directo mientras se construyen. */
import { esc } from "../util.js";
const SEC = {
  obras: ["Obras", "Avance, gastos, cobros y cierre de cada obra.", [["Obras", "../#obras"], ["Compras y gastos", "../#gastos"]]],
  dinero: ["Dinero", "Cobros, gastos, caja, Mis números y contabilidad.", [["Cobros", "../#cobros"], ["Mis números", "../#misnum"], ["Contabilidad", "../#conta"], ["Gastos fijos", "../#fijos"]]],
};
export function seccionPendiente(root, ctx, key) {
  const [t, d, links] = SEC[key];
  root.innerHTML = `<div class="pagehead"><h1>${esc(t)}</h1><p>${esc(d)} Esta sección se construye en la próxima etapa; mientras tanto, ábrela en la app actual.</p></div>
  <div class="list">${links.map(([n, h]) => `<a class="item linkrow" href="${h}"><div class="body"><div class="t">${esc(n)}</div></div><span class="act">Abrir</span></a>`).join("")}</div>`;
}
export function vMas(root, ctx) {
  const th = ctx.theme();
  const items = [["Catálogo de precios", "Precios por m² y materiales", "../#materiales"], ["Servicios y biblioteca técnica", "Fichas para el cliente", "../#biblioteca"], ["Acrimper", "Productos y ventas", "../#productos"], ["Marketing", "Google, reseñas y redes", "../#marketing"], ["Clientes", "Personas, empresas y comunidades", "../#clientes"], ["Cotizaciones", "Presupuestos y su estado", "../#cotizaciones"], ["Usuarios y respaldo", "Solo tú das acceso", "../#usuarios"], ["Registro de cambios", "Quién cambió qué", "../#cambios"]];
  root.innerHTML = `<div class="pagehead"><h1>Más</h1></div>
  <div class="list morelist">
    <div class="item"><div class="body"><div class="t">Apariencia</div><div class="d" style="margin-top:6px"><span class="theme" role="group" aria-label="Tema">
      ${[["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(([k, n]) => `<button data-theme-set="${k}" aria-pressed="${th === k}">${n}</button>`).join("")}</span></div></div></div>
    ${items.map(([t, d, h]) => `<a class="item linkrow" href="${h}"><div class="body"><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div><span class="act">Abrir</span></a>`).join("")}
    <button class="item linkrow" data-salir><div class="body"><div class="t">Salir</div><div class="d">Cerrar la sesión en este equipo</div></div></button>
  </div>`;
  root.querySelectorAll("[data-theme-set]").forEach(b => b.onclick = () => { ctx.setTheme(b.dataset.themeSet); vMas(root, ctx); });
  root.querySelector("[data-salir]").onclick = () => ctx.logout();
}
