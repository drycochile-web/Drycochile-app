/* Proyectos con mes previsto, sin fecha exacta (pedido de Nicolás, 12-12-2026): se ven en el mes que se piensan ejecutar. */
import { esc, monthName } from "../util.js";
import { previstos, MES_RE } from "../calc/previstos.js";
import { openForm } from "./forms.js";
import { cambiar } from "./registros.js";

export const mesTxt = m => MES_RE.test(m || "") ? monthName(+m.slice(5, 7)) + " " + m.slice(0, 4) : "";
const fila = x => `<a class="item linkrow" href="${esc(x.ir)}" data-previsto="${esc(x.c + "/" + x.id)}"><div class="mark warn"></div><div class="body"><div class="t">${esc(x.t)}</div><div class="d">${esc([x.d, x.c === "obras" ? "obra sin fecha de inicio" : "cotización, sin obra todavía"].filter(Boolean).join(", "))}</div></div></a>`;

/** Bloque «Previstos para <mes>» (agenda del mes). */
export function bloqueMes(S, m) {
  const L = previstos(S).filter(x => x.mes === m);
  return L.length ? `<div data-previstosmes="${m}"><div class="sec">Previstos para ${esc(mesTxt(m))}, sin fecha exacta <span class="mini">${L.length}</span></div><div class="list">${L.map(fila).join("")}</div></div>` : "";
}
/** Todos los previstos desde el mes actual (los de meses pasados siguen visibles: falta darles fecha). */
export function bloqueTodos(S) {
  const L = previstos(S); if (!L.length) return "";
  let h = "", cur = "";
  for (const x of L) { if (x.mes !== cur) { h += (cur ? "</div>" : "") + `<div class="sec">Previstos para ${esc(mesTxt(x.mes))}, sin fecha exacta</div><div class="list">`; cur = x.mes; } h += fila(x); }
  return `<div data-previstos>${h}</div></div>`;
}
/** Formulario para fijar o quitar el mes previsto de una obra o una cotización. */
export function formMesPrevisto(ctx, c, r) {
  openForm(ctx, { titulo: "Mes previsto", guardar: "Guardar", values: { mesPrevisto: r.mesPrevisto || "" },
    fields: [{ k: "mesPrevisto", l: "Mes en que se piensa ejecutar", t: "month", hint: "Para cuando aún no hay fecha exacta: aparece en ese mes en la agenda y en la proyección de caja. Déjalo vacío para quitarlo." }],
    onSave: async out => { const v = MES_RE.test(out.mesPrevisto || "") ? out.mesPrevisto : null;
      await cambiar(ctx, c, r.id, { mesPrevisto: v }, v ? "Previsto para " + mesTxt(v) : "Mes previsto quitado"); } });
}
