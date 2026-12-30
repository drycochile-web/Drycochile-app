/* Rutas por hash: #hoy, #agenda, #obras, #dinero, #mas (con subruta opcional: #agenda/semana). */
const views = {};
export const ROUTES = ["hoy", "agenda", "obras", "dinero", "mas", "comercial"];
export function registerView(name, render) { views[name] = render; }
export function current() {
  const [r, ...rest] = (location.hash || "#hoy").slice(1).split("/");
  return { route: ROUTES.includes(r) ? r : "hoy", sub: rest.join("/") };
}
/* Acceso por rol, igual que la app anterior: estos roles solo ven agenda, servicios, Acrimper, ventas y tarjeta. */
export const ROLES_LIMITADOS = ["Equipo", "Solo lectura", "Ventas", "Terreno"];
export const LIM_MAS = ["c/servicios", "c/productos", "c/ventas"];
const limOk = (route, sub) => route === "agenda" || (route === "mas" && (!sub || LIM_MAS.includes(sub)));
export function render(ctx) {
  let { route, sub } = current(); const root = document.getElementById("view");
  if (ctx.limitado && !limOk(route, sub)) { history.replaceState(null, "", "#agenda"); route = "agenda"; sub = ""; }
  root.dataset.route = route;
  const tab = route === "comercial" ? "mas" : route;
  document.querySelectorAll(".tabbar a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + tab));
  root.innerHTML = "";
  (views[route] || (() => {}))(root, ctx, sub);
  /* pestañas que no caben en el teléfono: la elegida queda a la vista (30-12-2026) */
  root.querySelectorAll(".chips.tabs").forEach(t => { const on = t.querySelector(".on"); if (!on || t.scrollWidth <= t.clientWidth) return; const a = on.getBoundingClientRect(), b = t.getBoundingClientRect(); t.scrollLeft += a.left - b.left - (b.width - a.width) / 2; });
}
