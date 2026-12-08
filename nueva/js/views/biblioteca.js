/* Biblioteca técnica: guías para el cliente, fichas de servicio en PDF y fichas de materiales, a mano en terreno. */
import { esc, fold } from "../util.js";
import { makeDocs } from "../calc/docs.js";
import { descargas } from "../pdf.js";

let Q = "", abierta = "";
function docsCon(ctx) {
  /* las fotos de las fichas («img/…») se piden a la planilla, como en la app anterior */
  const fetchImg = async p => {
    if (!/^img\//.test(String(p))) return fetch(p);
    const u = await ctx.store.img(p); if (!u) return new Response("", { status: 404 });
    const b = Uint8Array.from(atob(u.split(",")[1]), c => c.charCodeAt(0));
    return new Response(b, { status: 200, headers: { "Content-Type": "image/jpeg" } });
  };
  return makeDocs({ today: ctx.today, S: ctx.S, downloads: descargas, toast: ctx.toast, fetch: fetchImg });
}
export function vBiblioteca(root, ctx) {
  const D = docsCon(ctx), S = ctx.S, k = fold(Q).trim(), hay = (...v) => !k || fold(v.join(" ")).includes(k);
  const G = (S.guias || []).slice().sort((a, b) => String(a.servicio || "").localeCompare(String(b.servicio || "")) || String(a.titulo).localeCompare(String(b.titulo))).filter(g => hay(g.titulo, g.servicio, g.resumen, g.contenido));
  const SV = (S.servicios || []).slice().sort(D.sorter("servicios")).filter(s => hay(s.titulo, s.nombre, s.servicio, s.resumen));
  const M = (S.materiales || []).concat((S.productos || []).map(p => ({ ...p, sistema: "Acrimper, venta" })))
    .filter(m => D.matLinks(m).length || (m.notas && String(m.notas).length > 80)).filter(m => hay(m.nombre, m.marca, m.sistema, m.notas))
    .sort((a, b) => String(a.sistema || "").localeCompare(String(b.sistema || "")) || String(a.nombre).localeCompare(String(b.nombre)));
  let cur = "";
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Biblioteca técnica</h1><p>Guías para el cliente, fichas de servicio y fichas de tus materiales.</p></div>
  <div style="margin:0 var(--sp-4) var(--sp-3)"><input class="search" id="bibq" type="search" placeholder="Buscar: fragüe, poliuretano, estanque…" value="${esc(Q)}" aria-label="Buscar en la biblioteca"></div>
  <div data-bib>
  <div class="sec">Guías técnicas <span class="mini">${G.length}</span></div>
  <div class="list">${G.map(g => `<div class="item" style="display:block"><button class="linkrow" data-guia="${esc(g.id)}" style="all:unset;cursor:pointer;display:block;width:100%"><div class="t">${esc(g.titulo)}</div><div class="d">${esc([g.servicio, g.resumen].filter(Boolean).join(", "))}</div></button>
    ${abierta === g.id ? `<div class="md">${D.mdHTML(g.contenido)}</div><div class="actgrid" style="margin:var(--sp-3) 0 0;grid-template-columns:1fr 1fr">${g.url ? `<a class="btn" href="${esc(g.url)}" target="_blank" rel="noopener">Abrir en drycochile.cl</a>` : ""}<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(g.titulo + "\n" + (g.url || ""))}">Enviar por WhatsApp</a></div>` : ""}</div>`).join("") || `<div class="item"><div class="body"><div class="d">Sin resultados.</div></div></div>`}</div>
  <div class="sec">Fichas de servicio para el cliente <span class="mini">${SV.length}</span></div>
  <div class="list">${SV.map(s => `<div class="item"><div class="body"><div class="t">${esc(s.titulo || s.nombre)}</div><div class="d">${esc(s.resumen || s.servicio || "")}</div></div><div class="act" style="display:flex;gap:6px"><button class="btn" data-ficha="${esc(s.id)}">PDF</button><button class="btn" data-ficha="${esc(s.id)}" data-share>Compartir</button></div></div>`).join("") || `<div class="item"><div class="body"><div class="d">Sin resultados.</div></div></div>`}</div>
  <div class="sec">Fichas de materiales y productos <span class="mini">${M.length}</span></div>
  <div class="list">${M.map(m => { const hd = (m.sistema || "General") !== cur ? (cur = m.sistema || "General", `<div class="item"><div class="body"><div class="mini">${esc(cur)}</div></div></div>`) : "", L = D.matLinks(m);
    return hd + `<div class="item"><div class="body"><div class="t">${esc(m.nombre)}</div><div class="d">${esc([m.marca, typeof m.rendimiento === "number" && m.rendimiento ? "rinde " + D.num(m.rendimiento) + " " + (m.rendUnidad || "m²") : "", m.precio ? D.money(m.precio) + " con IVA" : m.precioVenta ? D.money(m.precioVenta) + " venta" : ""].filter(Boolean).join(", "))}</div>
      ${m.notas ? `<details><summary class="mini">Notas técnicas</summary><p class="d" style="white-space:pre-wrap">${esc(m.notas)}</p></details>` : ""}
      ${L.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${L.map(x => `<a class="btn" href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l)}</a>`).join("")}</div>` : ""}</div></div>`; }).join("") || `<div class="item"><div class="body"><div class="d">Sin resultados.</div></div></div>`}</div>
  </div><div style="height:var(--sp-6)"></div>`;
  const q = root.querySelector("#bibq");
  q.oninput = () => { Q = q.value; const pos = q.selectionStart; vBiblioteca(root, ctx); const n = root.querySelector("#bibq"); n.focus(); n.setSelectionRange(pos, pos); };
  root.querySelectorAll("[data-guia]").forEach(b => b.onclick = () => { abierta = abierta === b.dataset.guia ? "" : b.dataset.guia; vBiblioteca(root, ctx); });
  root.querySelectorAll("[data-ficha]").forEach(b => b.onclick = () => { const r = ctx.store.byId("servicios", b.dataset.ficha); if (r) D.fichaPDF(r, b.hasAttribute("data-share")); });
}
