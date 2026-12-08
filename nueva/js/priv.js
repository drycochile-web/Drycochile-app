/* PIN privado de los montos: el mismo de la app actual (config «privado», SHA-256 de "drycochile:"+PIN).
   Se desbloquea solo para esta sesión; al recargar vuelve a ocultarse. */
let abierto = false;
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
export function bloqueado(S) { return !!privHash(S) && !abierto; }
export async function desbloquear(S, pin) { if ((await sha(String(pin || "").trim())) === privHash(S)) { abierto = true; return true; } return false; }
export function bloquear() { abierto = false; }
export const OCULTO = "••••••";
export function ocultarMontos(txt) { return String(txt).replace(/−?\$\s?[\d.]+/g, "$••••"); }
