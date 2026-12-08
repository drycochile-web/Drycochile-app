/* Rutas por hash: #hoy, #agenda, #obras, #dinero, #mas (con subruta opcional: #agenda/semana). */
const views = {};
export const ROUTES = ["hoy", "agenda", "obras", "dinero", "mas", "comercial"];
export function registerView(name, render) { views[name] = render; }
export function current() {
  const [r, ...rest] = (location.hash || "#hoy").slice(1).split("/");
  return { route: ROUTES.includes(r) ? r : "hoy", sub: rest.join("/") };
}
export function render(ctx) {
  const { route, sub } = current(), root = document.getElementById("view");
  root.dataset.route = route;
  const tab = route === "comercial" ? "mas" : route;
  document.querySelectorAll(".tabbar a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + tab));
  root.innerHTML = "";
  (views[route] || (() => {}))(root, ctx, sub);
}
