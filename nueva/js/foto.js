/* Fotos: JPEG calidad 0,82 y lado mayor 1600 px, como la app actual. Devuelve el contenido en base64. */
export function comprimir(file, max = 1600) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      res(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("No se pudo leer la imagen")); };
    im.src = u;
  });
}
