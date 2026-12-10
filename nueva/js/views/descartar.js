/* Descartar sin eliminar (pedido de Nicolás, 10-12-2026): una solicitud que no siguió o que no hacemos,
   y una tarea de la agenda que ya no se hará. Queda guardada y se puede deshacer desde el aviso. */
import { esc } from "../util.js";

export const MOTIVOS = ["No volvió a comunicarse", "No lo ejecutamos", "Otro motivo"];
const nog = ctx => () => ctx.toast("No se pudo guardar. Revisa tu conexión.");

/** Pide el motivo con un toque y deja la solicitud como «Descartada». */
export function descartarSolicitud(ctx, s) {
  ctx.openSheet(`<h3>Descartar solicitud</h3><p class="meta">${esc(s.nombre || "Sin nombre")}</p>
    <div class="list" style="margin-top:12px">${MOTIVOS.map(m => `<button class="item linkrow" data-motivo="${esc(m)}"><div class="body"><div class="t">${esc(m)}</div></div></button>`).join("")}</div>`, sh => {
    sh.querySelectorAll("[data-motivo]").forEach(b => b.onclick = () => {
      const antes = { estado: s.estado || "Nueva", motivoDescarte: s.motivoDescarte || null };
      ctx.closeLayer();
      ctx.store.set("solicitudes", s.id, { estado: "Descartada", motivoDescarte: b.dataset.motivo })
        .then(() => ctx.toast("Solicitud descartada", ["Deshacer", () => ctx.store.set("solicitudes", s.id, antes).catch(nog(ctx))]), nog(ctx));
    });
  });
}

/** Descarta una actividad: sale de pendientes y atrasadas sin contarla como hecha. */
export function descartarActividad(ctx, a) {
  const antes = { hecho: !!a.hecho, descartada: null };
  return ctx.store.set("agenda", a.id, { hecho: true, descartada: true })
    .then(() => ctx.toast("Tarea descartada", ["Deshacer", () => ctx.store.set("agenda", a.id, antes).catch(nog(ctx))]), nog(ctx));
}
