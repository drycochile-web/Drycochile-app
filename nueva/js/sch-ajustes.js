/* Ajustes de la app nueva sobre los campos de la app anterior (sch.js se genera desde index.html y no se edita a mano).
   Mejoras aprobadas por Nicolás el 20-12-2026: tipos de cobro con lista cerrada (H), garantía con fechas (D),
   costo real de la obra (F) y costo previsto de la cotización (F). */
import { SCH } from "./sch.js";
import { TIPOS_COBRO } from "./calc/estados.js";

const campo = (c, k) => SCH[c] && SCH[c].fields.find(f => f.k === k);
function despues(c, k, nuevos) {
  const L = SCH[c] && SCH[c].fields; if (!L) return;
  for (const n of nuevos) if (!L.some(f => f.k === n.k)) { const i = L.findIndex(f => f.k === k); L.splice(i < 0 ? L.length : i + 1, 0, n); k = n.k; }
}
export function ajustarSCH() {
  const t = campo("cobros", "tipo"); if (t) t.o = TIPOS_COBRO.slice();   /* un valor antiguo fuera de la lista se conserva al editar */
  despues("obras", "moPrevista", [{ k: "costoReal", l: "Costo real neto (opcional)", t: "money" }]);
  despues("obras", "garantia", [{ k: "garantiaDesde", l: "Garantía desde", t: "date" }, { k: "garantiaVence", l: "Garantía vence", t: "date" }]);
  despues("cotizaciones", "neto", [{ k: "costoPrevisto", l: "Costo previsto neto", t: "money" }]);
  return SCH;
}
ajustarSCH();
