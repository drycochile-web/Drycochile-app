/* Hoja para ver los montos con el PIN privado (el mismo de «Mis números» en la app anterior). */
export function abrirPin(ctx) {
  ctx.openSheet(`<h3>PIN privado</h3><p class="meta">El mismo PIN de «Mis números» en la app anterior.</p>
    <div class="form"><div class="field full"><input name="pinpriv" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>
    <p class="err" data-err></p><button class="btn btn-pri btn-big" data-pinok>Ver montos</button></div>`, (sh, close) => {
    const go = async () => { if (await ctx.desbloquear(sh.querySelector("[name=pinpriv]").value)) { close(); ctx.redraw(); } else { sh.querySelector("[data-err]").textContent = "PIN incorrecto"; sh.querySelector("[name=pinpriv]").value = ""; } };
    sh.querySelector("[data-pinok]").onclick = go; sh.querySelector("[name=pinpriv]").onkeydown = e => { if (e.key === "Enter") go(); };
  });
}
