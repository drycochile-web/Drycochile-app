/* Más → Usuarios y respaldo (solo administrador). Mismas funciones del servidor que la app anterior:
   listUsers, saveUser, delUser, saveFile (respaldo en Drive) e importar (cargar un respaldo). */
import { esc } from "../util.js";
import { mensaje } from "./forms.js";
import { guardarPdf } from "../pdf.js";

const RO = ["Administrador", "Equipo", "Solo lectura"];
const RDESC = { "Administrador": "Todo: montos, cotizaciones, proyectos, cobros, firmas y usuarios", "Equipo": "Agenda, clientes, fichas y venta de Acrimper. Sin montos de proyectos, costos ni firmas", "Solo lectura": "Ve agenda, clientes, fichas y Acrimper. No modifica nada" };
let US = null, editando = undefined, IMP = null, impMsg = "";
const b64 = s => btoa(unescape(encodeURIComponent(s)));

export function vUsuarios(root, ctx) {
  const yo = ctx.store.user || {};
  if (yo.rol !== "Administrador") { root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Usuarios y respaldo</h1><p>Solo el administrador puede ver esta sección.</p></div>`; return; }
  if (US === null) { US = []; ctx.run("listUsers").then(s => { US = JSON.parse(s); vUsuarios(root, ctx); }, e => { US = []; ctx.toast("No se pudieron cargar los usuarios: " + mensaje(e)); }); }
  const u = editando === undefined ? null : editando === null ? { nombre: "", rol: "Equipo", activo: true } : US.find(x => x.id === editando);
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Usuarios y respaldo</h1><p>Quién puede entrar a la app y qué puede ver. Cada persona entra con su propio PIN.</p></div>
  ${u ? `<div class="card pad" data-usform><b>${editando ? "Editar usuario" : "Nuevo usuario"}</b><div class="form">
      <div class="field"><label for="us_n">Nombre</label><input id="us_n" value="${esc(u.nombre)}"></div>
      <div class="field"><label for="us_r">Tipo de acceso</label><select id="us_r">${RO.map(r => `<option${r === u.rol ? " selected" : ""}>${r}</option>`).join("")}</select></div>
      <div class="field"><label for="us_p">${editando ? "Nuevo PIN (vacío para no cambiarlo)" : "PIN (4 a 8 números)"}</label><input id="us_p" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label for="us_a">Estado</label><select id="us_a"><option value="1"${u.activo ? " selected" : ""}>Activo</option><option value="0"${!u.activo ? " selected" : ""}>Desactivado</option></select></div>
      <p class="err" data-uerr style="grid-column:span 2"></p></div>
      <div class="actgrid" style="margin:var(--sp-3) 0 0">${editando && editando !== yo.id ? `<button class="btn" data-usdel style="color:var(--bad)">Eliminar</button>` : ""}<button class="btn" data-uscancel>Cancelar</button><button class="btn btn-pri" data-ussave>Guardar</button></div></div>`
    : `<div class="actgrid" style="grid-template-columns:1fr"><button class="btn btn-pri" data-usnew>Agregar usuario</button></div>`}
  <div class="list" data-uslist style="margin-top:var(--sp-3)">${US.map(x => `<button class="item linkrow" data-usedit="${esc(x.id)}"><div class="body"><div class="t">${esc(x.nombre)}${x.id === yo.id ? " (tú)" : ""}</div><div class="d">${esc(x.rol)}</div></div><div class="act"><span class="pill${x.activo ? " ok" : ""}">${x.activo ? "Activo" : "Desactivado"}</span></div></button>`).join("") || `<div class="item"><div class="body"><div class="d">Cargando…</div></div></div>`}</div>
  <p class="mini" style="margin:var(--sp-3) var(--sp-4)">${RO.map(r => `<b>${r}:</b> ${RDESC[r]}`).join("<br>")}<br>Si alguien deja de trabajar contigo, desactívalo y su acceso se corta de inmediato.</p>
  <div class="sec">Respaldo de datos</div><div class="card pad">
    <p class="d">Respaldo automático: todos los domingos a las 22:00 se guarda una copia completa en tu Drive (carpeta Respaldos, se conservan las últimas 12). Antes de un cambio grande puedes hacer una copia adicional.</p>
    <div class="actgrid" style="grid-template-columns:1fr"><button class="btn" data-backup>Respaldar en Drive</button><button class="btn" data-bkdl>Descargar al teléfono</button><label class="btn">Cargar un respaldo<input type="file" id="impfile" accept=".json,application/json" hidden></label></div>
    <p class="mini" data-impmsg style="margin-top:8px">${impMsg}</p>${IMP ? `<button class="btn btn-pri btn-big" data-impgo>Cargar respaldo</button>` : ""}</div>
  <div style="height:var(--sp-6)"></div>`;
  const otra = () => vUsuarios(root, ctx), $ = s => root.querySelector(s), err = t => { const e = $("[data-uerr]"); if (e) e.textContent = t; };
  const nu = $("[data-usnew]"); if (nu) nu.onclick = () => { editando = null; otra(); };
  root.querySelectorAll("[data-usedit]").forEach(b => b.onclick = () => { editando = b.dataset.usedit; otra(); scrollTo(0, 0); });
  const ca = $("[data-uscancel]"); if (ca) ca.onclick = () => { editando = undefined; otra(); };
  const sv = $("[data-ussave]"); if (sv) sv.onclick = () => {
    const d = { id: editando || null, nombre: $("#us_n").value.trim(), rol: $("#us_r").value, activo: $("#us_a").value === "1" }, p = $("#us_p").value.trim();
    if (!d.nombre) return err("Escribe el nombre");
    if ((!d.id || p) && !/^\d{4,8}$/.test(p)) return err("El PIN debe tener de 4 a 8 números");
    if (ctx.sandbox) return err("Modo prueba: no se cambian usuarios");
    sv.disabled = true;
    ctx.run("saveUser", JSON.stringify(d), p || null).then(s => { US = JSON.parse(s); editando = undefined; otra(); ctx.toast("Usuario guardado"); }, e => { sv.disabled = false; err(mensaje(e)); });
  };
  const de = $("[data-usdel]"); if (de) de.onclick = () => {
    if (de.dataset.ok !== "1") { de.dataset.ok = "1"; de.textContent = "Confirmar: ya no podrá entrar"; return; }
    if (ctx.sandbox) return err("Modo prueba: no se cambian usuarios");
    ctx.run("delUser", editando).then(s => { US = JSON.parse(s); editando = undefined; otra(); }, e => err(mensaje(e)));
  };
  $("[data-backup]").onclick = async e => {
    const b = e.currentTarget, m = $("[data-impmsg]"); b.disabled = true; m.textContent = "Guardando…";
    const t = new Date(), n = `Respaldo app DrycoChile ${t.toISOString().slice(0, 10)} ${String(t.getHours()).padStart(2, "0")}.${String(t.getMinutes()).padStart(2, "0")}.json`;
    try { const url = await ctx.run("saveFile", n, b64(JSON.stringify({ app: "DrycoChile", fecha: t.toISOString(), datos: ctx.S })), "application/json"); impMsg = `Listo: <a class="link" href="${esc(url)}" target="_blank" rel="noopener">abrir en Drive</a>`; }
    catch (x) { impMsg = esc("No se pudo respaldar: " + mensaje(x)); }
    otra();
  };
  $("[data-bkdl]").onclick = async () => {   /* igual que backupJSON de la app anterior */
    const o = { app: "DrycoChile app", creado: new Date().toISOString(), datos: {} };
    const R = ctx.raw || ctx.S; Object.keys(R).forEach(c => { if (Array.isArray(R[c])) o.datos[c] = R[c]; });   /* el respaldo lleva todo, también anulados y previstos */
    const n = Object.keys(o.datos).reduce((a, c) => a + o.datos[c].length, 0);
    await guardarPdf(new TextEncoder().encode(JSON.stringify(o)), "Respaldo_DrycoChile_" + ctx.today + ".json", { tipo: "application/json" });
    if (!ctx.sandbox) ctx.store.set("config", "respaldo", { ultimo: ctx.today, registros: n }).catch(() => {});
    ctx.toast("Respaldo descargado");
  };
  $("#impfile").onchange = e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try { const j = JSON.parse(fr.result), D = j.datos || j.data; if (!D) throw 0; let n = 0; Object.keys(D).forEach(c => { if (Array.isArray(D[c])) n += D[c].length; });
        IMP = fr.result; impMsg = `<b>${esc(f.name)}</b>: ${n} registros${j.fecha ? " del " + esc(String(j.fecha).slice(0, 16).replace("T", " ")) : ""}. Se guarda una copia de la planilla antes de cargarlo.`; }
      catch { IMP = null; impMsg = "El archivo no es un respaldo de la app."; }
      otra();
    };
    fr.readAsText(f);
  };
  const go = $("[data-impgo]"); if (go) go.onclick = () => {
    if (ctx.sandbox) { impMsg = "Modo prueba: no se carga el respaldo."; return otra(); }
    go.disabled = true; $("[data-impmsg]").textContent = "Cargando el respaldo… no cierres la app.";
    ctx.run("importar", IMP).then(s => { const r = JSON.parse(s); IMP = null; impMsg = `Listo: ${r.registros} registros cargados${r.conservados ? `, ${r.conservados} nuevos de la web conservados` : ""}${r.borrados ? `, ${r.borrados} eliminados` : ""}.`; return ctx.store.load(); })
      .then(otra, x => { go.disabled = false; impMsg = esc("No se pudo cargar: " + mensaje(x)); otra(); });
  };
}
