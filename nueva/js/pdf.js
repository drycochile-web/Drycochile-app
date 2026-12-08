/* Descargar o compartir un PDF generado en el equipo (cotizaciones, fichas, actas). */
export async function guardarPdf(bytes, nombre, { compartir = false } = {}) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  if (compartir && typeof File === "function" && navigator.canShare) {
    const file = new File([blob], nombre, { type: "application/pdf" });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nombre }); return true; }
      catch (e) { if (e && e.name === "AbortError") return false; }
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nombre; a.rel = "noopener";
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return true;
}
/* el motor de la app anterior guarda con downloads.save({filename, data}) */
export const descargas = { save: ({ filename, data }) => data.arrayBuffer().then(b => guardarPdf(new Uint8Array(b), filename)) };
