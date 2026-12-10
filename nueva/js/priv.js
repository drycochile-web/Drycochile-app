/* Montos: visibles por defecto (pedido de Nicolás, 10-12-2026: casi siempre usa la app solo y el PIN cada vez era tedioso).
   El botón del ojo arriba los oculta para mostrar la app a alguien; queda guardado en este equipo hasta que se vuelvan a mostrar.
   El hash del PIN privado («config privado») se mantiene por compatibilidad con la app anterior. */
const K = "dn_ocultar";
export function ocultos() { try { return localStorage.getItem(K) === "1"; } catch { return false; } }
export function setOcultos(v) { try { if (v) localStorage.setItem(K, "1"); else localStorage.removeItem(K); } catch {} }
export async function sha(t) {
  t = "drycochile:" + t;
  try {
    if (globalThis.crypto && crypto.subtle && globalThis.TextEncoder) {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
      return Array.from(new Uint8Array(b)).map(x => ("0" + x.toString(16)).slice(-2)).join("");
    }
  } catch {}
  let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return "x" + (h >>> 0).toString(16);
}
export function privHash(S) { const c = (S.config || []).find(x => x.id === "privado"); return (c && c.hash) || ""; }
export function bloqueado() { return ocultos(); }
export async function desbloquear() { setOcultos(false); return true; }
export function bloquear() { setOcultos(true); }
export const OCULTO = "••••••";
export function ocultarMontos(txt) { return String(txt).replace(/−?\$\s?[\d.]+/g, "$••••"); }
