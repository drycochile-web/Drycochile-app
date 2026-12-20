/* Cotizadores: cotización con PDF, costos y margen, e Impelast. Los cálculos y el PDF salen de docs.js
   (copiados de la app anterior), así que montos y documentos son idénticos; aquí solo va la pantalla. */
import { esc, addDays } from "../util.js";
import { siguienteCot, reservarCot } from "../calc/correlativo.js";
import { costoCot, MSG_SIN_COSTO } from "../calc/costos.js";
import { makeDocs } from "../calc/docs.js";
import { guardarPdf, descargas } from "../pdf.js";
import { XLSX } from "../xlsx-mini.js";
import { OCULTO } from "../priv.js";
import { mensaje } from "./forms.js";
import { reemplazadas } from "../calc/edicion.js";

let QP = null, CZ = null, IP = null, cargado = "";
export let simPreset = null;
export const tomarPreset = () => { const p = simPreset; simPreset = null; return p; };
const NUM = { m2: 1, valorM2: 1, dcto: 1, validez: 1, garantia: 1, anticipo: 1, cant: 1, precio: 1 };
const VACIO = () => ({ nombre: "", empresa: "", rut: "", direccion: "", comuna: "", telefono: "", email: "" });

/* La hoja «Por mes» del Excel sale de docs.js (regla de la app anterior: venta al terminar la obra).
   Aquí se reescriben sus columnas de resultado con Mis números por caja (opción A de Nicolás, 10-12-2026),
   para que el Excel cuadre con la pantalla. Las columnas de IVA y F29 quedan como están. */
const COL_CAJA = { "Ventas con documento": "conDoc", "Ventas sin documento": "sinDoc", "Ventas netas": "ventas", "Costos directos": "cd", "Margen": "mb", "Gastos generales": "cg", "Ganancia": "gan" };
function xlsxCaja(ctx) {
  if (!ctx.motor || !ctx.motor.misMes) return XLSX;
  const utils = { ...XLSX.utils, book_append_sheet(wb, ws, name, ...rest) {
    if (name === "Por mes" && ws && ws["!ref"]) {
      const rg = XLSX.utils.decode_range(ws["!ref"]), cell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })];
      const cols = {}; for (let c = rg.s.c; c <= rg.e.c; c++) { const h = cell(rg.s.r, c); if (h && COL_CAJA[h.v]) cols[c] = COL_CAJA[h.v]; }
      const porEtiqueta = {}; let [y, mo] = ctx.today.slice(0, 7).split("-").map(Number);
      for (let i = 0; i < 72; i++) { const m = `${y}-${String(mo).padStart(2, "0")}`; porEtiqueta[ctx.motor.mesLabel(m, true)] = m; if (!--mo) { mo = 12; y--; } }
      for (let r = rg.s.r + 1; r <= rg.e.r; r++) {
        const a = cell(r, rg.s.c), m = a && porEtiqueta[a.v]; if (!m) continue;
        const R = ctx.motor.misMes(m);
        for (const [c, k] of Object.entries(cols)) { const x = cell(r, +c); if (x) { x.v = Math.round(+R[k] || 0); x.t = "n"; delete x.w; } }
      }
    }
    return XLSX.utils.book_append_sheet(wb, ws, name, ...rest);
  } };
  return { ...XLSX, utils };
}

export function docs(ctx) {
  const D = makeDocs({ today: ctx.today, S: ctx.S, downloads: descargas, toast: ctx.toast, XLSX: xlsxCaja(ctx) });
  D.qp = QP; D.cz = CZ; D.ip = IP; return D;
}
const guardarEstado = D => { QP = D.qp; CZ = D.cz; IP = D.ip; };
const getPath = (o, p) => p.split(".").reduce((a, k) => a == null ? "" : a[k], o) ?? "";
function setPath(o, p, v) { const k = p.split("."); for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; }
/* mismo criterio que la app anterior: «$ 1.234» y «12,5» se leen como números */
function leerNum(last, raw) {
  let v = String(raw).replace(/\$|\s/g, "");
  if (last === "valorM2" || last === "precio") v = v.replace(/\./g, "");
  v = v === "" ? "" : +v.replace(",", ".");
  return v !== "" && isNaN(v) ? "" : v;
}
const opts = (L, v) => L.map(o => Array.isArray(o) ? o : [o, o]).map(([k, n]) => `<option value="${esc(k)}"${String(k) === String(v ?? "") ? " selected" : ""}>${esc(n)}</option>`).join("");
const campo = (q, k, l, o = {}) => {
  const v = getPath(q, k), id = "q_" + k.replace(/\./g, "_");
  const val = o.money && v !== "" ? Math.round(+v).toLocaleString("es-CL") : v;
  const inp = o.area ? `<textarea id="${id}" data-q="${k}" rows="${o.rows || 3}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}>${esc(v)}</textarea>`
    : o.sel ? `<select id="${id}" data-q="${k}">${opts(o.sel, v)}</select>`
    : `<input id="${id}" data-q="${k}" value="${esc(val)}"${o.num ? ' inputmode="decimal"' : ""}${o.type ? ` type="${o.type}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}>`;
  return `<div class="field${o.full ? " full" : ""}"><label for="${id}">${esc(l)}</label>${inp}${o.hint ? `<small>${esc(o.hint)}</small>` : ""}</div>`;
};

/* ---------- cotización con PDF ---------- */
function resumen(D, ctx) {
  const T = D.cotTotals(D.qp), m = D.money, q = D.qp;
  return `<div class="row"><span>Subtotal</span><b class="num">${m(T.sub)}</b></div>
    ${T.dto ? `<div class="row"><span>Descuento ${D.num(q.dcto)} %</span><b class="num">−${m(T.dto)}</b></div>` : ""}
    <div class="row"><span>Neto</span><b class="num">${m(T.neto)}</b></div>
    <div class="row"><span>${q.iva === "No" ? "IVA (no aplica)" : "IVA 19 %"}</span><b class="num">${m(T.iva)}</b></div>
    <div class="row main"><span>Total</span><b class="num" data-qtotal>${m(T.total)}</b></div>
    <div class="row"><span>Primer pago ${T.ant} %</span><b class="num">${m(T.p1)}</b></div>
    <div class="row"><span>Término de obra ${100 - T.ant} %</span><b class="num">${m(T.p2)}</b></div>
    ${T.vm2 ? `<div class="row"><span>Valor neto por m²</span><b class="num">${m(T.vm2)}</b></div>` : ""}`;
}
/* costo y valor por m² de obras terminadas parecidas (mismo servicio), para cotizar con datos reales */
function referencia(D, ctx) {
  if (ctx.privado) return "";
  const q = D.qp, L = (ctx.S.obras || []).filter(o => o.estado === "Terminada" && o.servicio === q.servicio && +o.m2 > 0 && +o.neto > 0);
  if (!L.length) return "";
  let m2 = 0, neto = 0, costo = 0;
  for (const o of L) { m2 += +o.m2; neto += +o.neto; costo += ctx.motor.obraCalc(o).gastos; }
  return `<p class="mini" data-ref style="margin:var(--sp-2) var(--sp-4) 0">Obras terminadas de ${esc(q.servicio)} (${L.length}): vendiste a ${D.money(neto / m2)} por m² neto y te costaron ${D.money(costo / m2)} por m².</p>`;
}
export function vCotizar(root, ctx, arg = "") {
  if (arg === "nueva") { QP = null; cargado = ""; history.replaceState(null, "", "#comercial/cotizar"); }
  const D = docs(ctx), S = ctx.S;
  if (arg.startsWith("c=") && cargado !== arg) {
    const c = ctx.store.byId("cotizaciones", arg.slice(2));
    if (c) { D.qpFromCot(c); cargado = arg; guardarEstado(D); }
  }
  if (arg.startsWith("s=") && cargado !== arg) { cargado = arg; return desdeSolicitud(root, ctx, arg.slice(2)); }
  D.qpInit();
  const q = D.qp;
  if (!q.cotId && !q._numEdited) q.numero = String(siguienteCot(ctx.S));   /* el número sale de config «correlativo» (mejora A) */
  if (!q.plantillaId && (S.plantillas || []).length && !q.items.length && !q._seen) { q._seen = 1; D.qpApplyTpl(D.qpTplFor(q.servicio)); }
  guardarEstado(D);
  const ex = q.cotId ? ctx.store.byId("cotizaciones", q.cotId) : (S.cotizaciones || []).find(c => String(c.numero) === String(q.numero));
  const cls = (S.clientes || []).slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
  const tpls = (S.plantillas || []).slice().sort(D.sorter("plantillas"));
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/cotizaciones">‹ Cotizaciones</a><h1>Cotización</h1><p>Cliente, servicio y valor por m², con su PDF.</p></div>
  <div class="actgrid"><a class="btn" href="#comercial/costos">Costos y margen</a><a class="btn" href="#comercial/impelast">Impelast</a><a class="btn" href="#mas/c/plantillas">Plantillas</a><button class="btn" data-qnueva>Nueva</button></div>
  ${ex ? `<div class="warnbox" style="margin:0 var(--sp-4) var(--sp-3)"><span>Ya existe la COT ${esc(ex.numero)}: se actualizará.</span></div>` : ""}
  <div class="sec">Cotización</div><div class="card pad"><div class="form" style="margin-top:0">
    ${campo(q, "numero", "N° de cotización", { hint: "Correlativo: si lo cambias, la serie sigue desde ese número" })}${campo(q, "fecha", "Fecha", { type: "date" })}
    ${campo(q, "validez", "Válida por (días)", { num: 1 })}${campo(q, "visita", "Visita técnica", { sel: ["Realizada", "Por concretar", "No requiere"] })}</div></div>
  <div class="sec">Cliente</div><div class="card pad"><div class="form" style="margin-top:0">
    ${campo(q, "clienteId", "Cliente guardado", { sel: [["", "Cliente nuevo"]].concat(cls.map(c => [c.id, c.nombre])), full: 1 })}
    ${campo(q, "cliente.nombre", "Nombre de contacto *")}${campo(q, "cliente.empresa", "Empresa o comunidad")}${campo(q, "cliente.rut", "RUT")}
    ${campo(q, "cliente.telefono", "Teléfono", { type: "tel" })}${campo(q, "cliente.email", "Correo", { type: "email" })}${campo(q, "cliente.comuna", "Comuna *")}
    ${campo(q, "cliente.direccion", "Dirección de la obra *", { full: 1 })}</div>${q.clienteId ? "" : `<p class="mini" style="margin-top:8px">Al guardar, el cliente nuevo queda en Clientes.</p>`}</div>
  <div class="sec">Servicio</div><div class="card pad"><div class="form" style="margin-top:0">
    ${campo(q, "servicio", "Servicio", { sel: D.SERV })}${campo(q, "plantillaId", "Plantilla del sistema", { sel: [["", "Sin plantilla"]].concat(tpls.map(t => [t.id, t.nombre])) })}
    ${campo(q, "proyecto", "Título del proyecto", { full: 1, ph: "Ej: Impermeabilización de cubierta asfáltica, Calle Ejemplo 100" })}</div>
    ${q.items.length ? `<div class="ckl list" style="margin:var(--sp-3) 0 0">${q.items.map((it, i) => `<label class="item"><input type="checkbox" data-q="items.${i}.on"${it.on === false ? "" : " checked"} style="width:20px;height:20px;flex:none;margin-top:3px"><div class="body"><div class="t">${esc(it.t)}</div><div class="d">${esc(it.d)}, ${esc(it.ud)}</div></div></label>`).join("")}</div>`
      : `<p class="mini" style="margin-top:8px">Sin ítems de sistema: la cotización muestra solo la mano de obra y gastos operacionales por m².</p>`}</div>
  ${referencia(D, ctx)}
  <div class="sec">Valor</div><div class="card pad"><div class="form" style="margin-top:0">
    ${campo(q, "m2", "Superficie (m²) *", { num: 1 })}${campo(q, "valorM2", "Valor neto por m² *", { num: 1, money: 1, hint: "Incluye materiales y mano de obra" })}
    ${campo(q, "dcto", "Descuento (%)", { num: 1 })}${campo(q, "iva", "Cobrar IVA", { sel: [["Sí", "Sí, 19 %"], ["No", "No (valor sin IVA)"]] })}</div>
    <div class="mini" style="margin:var(--sp-3) 0 var(--sp-2)">Ítems adicionales con precio</div>
    ${q.extras.map((e, i) => `<div class="qpx" data-extra="${i}"><input data-q="extras.${i}.t" placeholder="Descripción (ej: Canaleta)" value="${esc(e.t || "")}" aria-label="Descripción">
      <select data-q="extras.${i}.ud" aria-label="Unidad">${opts(["ml", "m2", "Ud", "Gl"], e.ud)}</select>
      <input data-q="extras.${i}.cant" inputmode="decimal" placeholder="Cant." value="${esc(e.cant)}" aria-label="Cantidad">
      <input data-q="extras.${i}.precio" inputmode="numeric" placeholder="$ unitario" value="${esc(e.precio === "" || e.precio == null ? "" : Math.round(+e.precio).toLocaleString("es-CL"))}" aria-label="Precio unitario neto">
      <button type="button" class="btn" data-qx="${i}" aria-label="Quitar">✕</button></div>`).join("")}
    <button class="btn" data-qextra>Agregar ítem con precio</button></div>
  <div class="sec">Condiciones y textos</div><div class="card pad"><div class="form" style="margin-top:0">
    ${campo(q, "plazo", "Plazo de entrega", { ph: "Ej: 5 días hábiles" })}${campo(q, "garantia", "Garantía (meses)", { num: 1 })}
    ${campo(q, "anticipo", "Anticipo al aceptar (%)", { num: 1 })}${campo(q, "pago", "Medio de pago")}
    ${campo(q, "observaciones", "Observaciones del procedimiento", { area: 1, full: 1, rows: 6, hint: "En el PDF abre con «Presupuesto generado por su materialidad completa a…» con el cliente, la dirección y los m², y cierra con «Todos los productos cuentan con sus certificaciones correspondientes.»" })}
    ${campo(q, "beneficios", "Beneficios del sistema (uno por línea)", { area: 1, full: 1, rows: 5 })}${campo(q, "nota", "Nota bajo los beneficios", { area: 1, full: 1, rows: 2 })}</div></div>
  <div class="sec">Resumen, COT ${esc(q.numero)}</div><div class="ledger" data-qsum>${resumen(D, ctx)}</div>
  <div class="actgrid" style="grid-template-columns:1fr 1fr"><button class="btn btn-pri" data-qgo="pdf">Generar PDF y guardar</button><button class="btn" data-qgo="save">Solo guardar</button></div>
  <p class="mini" style="margin:0 var(--sp-4) var(--sp-6)">Se guarda en Cotizaciones como «Enviada», con seguimiento en 3 días. El PDF se puede volver a descargar desde la cotización.</p>`;
  const repintar = () => vCotizar(root, ctx);
  const actualizar = () => { root.querySelector("[data-qsum]").innerHTML = resumen(D, ctx); };
  root.querySelectorAll("[data-q]").forEach(el => {
    const path = el.dataset.q, last = path.split(".").pop();
    const fn = ev => {
      let v = el.type === "checkbox" ? el.checked : NUM[last] ? leerNum(last, el.value) : el.value;
      if (path === "clienteId") { D.qpSetClient(v); if (!v) { q.clienteId = ""; q.cliente = VACIO(); } guardarEstado(D); return repintar(); }
      if (path === "servicio") { q.servicio = v; D.qpApplyTpl(D.qpTplFor(v)); guardarEstado(D); return repintar(); }
      if (path === "plantillaId") { D.qpApplyTpl(ctx.store.byId("plantillas", v)); guardarEstado(D); return repintar(); }
      if (path === "numero") q._numEdited = true;
      setPath(q, path, v); guardarEstado(D); actualizar();
      if (ev.type === "change" && el.tagName === "SELECT") repintar();
    };
    el.addEventListener(el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input", fn);
    if (el.inputMode === "numeric" || path.endsWith("valorM2")) el.addEventListener("blur", () => { const v = getPath(q, path); if (v !== "") el.value = Math.round(+v).toLocaleString("es-CL"); });
  });
  root.querySelector("[data-qextra]").onclick = () => { q.extras.push({ t: "", ud: "ml", cant: "", precio: "" }); repintar(); };
  root.querySelectorAll("[data-qx]").forEach(b => b.onclick = () => { q.extras.splice(+b.dataset.qx, 1); repintar(); });
  root.querySelector("[data-qnueva]").onclick = () => { QP = null; cargado = ""; repintar(); };
  root.querySelectorAll("[data-qgo]").forEach(b => b.onclick = () => generar(ctx, D, b.dataset.qgo === "pdf", b));
}

async function generar(ctx, D, conPdf, btn) {
  const q = D.qp, T = D.cotTotals(q), foco = id => { const f = document.getElementById(id); f && f.focus(); };
  if (!String(q.cliente.nombre || "").trim() && !String(q.cliente.empresa || "").trim()) { ctx.toast("Completa el nombre del cliente"); return foco("q_cliente_nombre"); }
  if (!T.neto) { ctx.toast("Ingresa la superficie y el valor por m²"); return foco("q_m2"); }
  if (!String(q.numero || "").trim()) { ctx.toast("Falta el N° de cotización"); return foco("q_numero"); }
  if (!String(q.cliente.direccion || "").trim() || !String(q.cliente.comuna || "").trim()) { ctx.toast("Completa la dirección y la comuna de la obra"); return foco(q.cliente.direccion ? "q_cliente_comuna" : "q_cliente_direccion"); }
  let numero = String(q.numero).trim(); q._numEdited = true;   /* mientras se guarda, la vista se redibuja: el número no debe moverse */
  /* mejora A: antes de guardar una cotización nueva se relee la planilla, se reserva el número y se valida que «cot-N» no exista */
  let reserva = null;
  if (!q.cotId) {
    btn.disabled = true;
    if (!ctx.sandbox) try { await ctx.store.load(); } catch (e) {}   /* en modo prueba no hay planilla que releer */
    reserva = reservarCot(ctx.store.state, numero);
    if (reserva.numero !== numero) { numero = q.numero = reserva.numero; }
    btn.disabled = false;
  }
  const snap = JSON.parse(JSON.stringify(q)); ["cotId", "_seen", "_tplProyecto", "_numEdited", "solId"].forEach(k => delete snap[k]);
  if (conPdf) await guardarPdf(D.buildCotPDF(snap), D.cotFileName(snap), { compartir: true });
  btn.disabled = true;
  try {
    let cid = q.clienteId;
    if (!cid) {
      const c = q.cliente, sol = q.solId ? ctx.store.byId("solicitudes", q.solId) : null;
      const tipoSol = sol && { "Comunidad o edificio": "Comunidad / edificio", "Comunidad": "Comunidad / edificio", "Empresa": "Empresa", "Empresa o industria": "Empresa" }[sol.tipoCliente];
      cid = await ctx.store.add("clientes", { nombre: c.empresa || c.nombre, tipo: c.empresa ? (tipoSol || "Comunidad / edificio") : (tipoSol || "Persona"), contacto: c.empresa ? c.nombre : null, rut: c.rut || null, telefono: c.telefono || null, email: c.email || null, comuna: c.comuna || null, direccion: c.direccion || null,
        origen: sol ? sol.canal || sol.origen || "Solicitud" : null, notas: sol ? "Desde la solicitud del " + (sol.fecha || "") + "." : null });
      q.clienteId = cid;
      if (sol) await ctx.store.set("solicitudes", sol.id, { clienteId: cid });
    }
    const S = ctx.S, ex = q.cotId ? ctx.store.byId("cotizaciones", q.cotId) : null;
    const tp = ctx.store.byId("plantillas", q.plantillaId);
    const data = { numero, fecha: q.fecha, clienteId: cid, servicio: q.servicio, m2: +q.m2 || null, neto: T.neto, estado: ex ? ex.estado : "Borrador",   /* pasa a «Enviada» cuando tenga costo previsto (mejora F) */
      seguimiento: ex && ex.seguimiento ? ex.seguimiento : addDays(q.fecha || ctx.today, 3),
      descripcion: (q.proyecto || q.servicio) + (tp && tp.id !== "general" ? ". Sistema: " + tp.nombre : "") + (q.m2 ? ". " + D.num(q.m2) + " m² × " + D.money(q.valorM2) : "") + ". Plazo " + (q.plazo || "—") + ".",
      notas: ex && ex.notas ? ex.notas : (q.iva === "No" ? "Valor sin IVA. " : "") + "Total " + D.money(T.total) + ".", pdf: Object.assign(snap, { clienteId: cid }) };
    let id;
    if (ex) { await ctx.store.set("cotizaciones", ex.id, { ...data, creado: ex.creado || Date.now() }); id = ex.id; }
    else { if (!reserva) reserva = reservarCot(ctx.store.state, numero);   /* la cotización abierta ya no existe: se guarda como nueva */
      await ctx.store.set("config", "correlativo", reserva.config); id = await ctx.store.add("cotizaciones", { ...data, id: reserva.id }); }
    q.cotId = id;
    for (const op of reemplazadas(ctx.S, id, data, ctx.today)) await ctx.store.set(op.c, op.id, op.data).catch(() => {});   /* las COT que esta reemplaza quedan como reemplazadas */
    if (q.solId) { await ctx.store.set("solicitudes", q.solId, { estado: "Cotizada", cotizacionId: id }); q.solId = null; }
    guardarEstado(D);
    q.numero = numero;
    const sinCosto = !costoCot(ctx.store.byId("cotizaciones", id));
    ctx.toast(reserva && reserva.aviso ? reserva.aviso : `COT ${numero} guardada${!ex && sinCosto ? " como borrador: falta el costo previsto para pasarla a «Enviada»" : ""}`);
    ctx.go("#comercial/cotizaciones/" + id);
  } catch (e) { ctx.toast("No se pudo guardar la cotización: " + mensaje(e)); btn.disabled = false; }
}

async function desdeSolicitud(root, ctx, solId) {
  const r = ctx.store.byId("solicitudes", solId); if (!r) return ctx.go("#comercial/cotizar");
  /* abrir el enlace no guarda nada: si la solicitud no tiene cliente, se crea al guardar la cotización (con su origen) */
  const cid = r.clienteId && ctx.store.byId("clientes", r.clienteId) ? r.clienteId : null;
  QP = null; const D = docs(ctx); D.qpInit(); const q = D.qp;
  q.servicio = D.solServ(r); D.qpApplyTpl(D.qpTplFor(q.servicio)); if (cid) D.qpSetClient(cid);
  if (!q.cliente.nombre) Object.assign(q.cliente, { nombre: r.nombre || "", comuna: r.comuna || "", telefono: r.telefono || "", email: r.email || "" });
  const m = parseFloat(String(r.m2 || "").replace(",", ".")); if (m) q.m2 = m; q.solId = r.id;
  const pc = r.precot, pm = pc ? parseFloat(String(pc.m2 || "").replace(",", ".")) : 0;
  if (pc && pc.desde && pc.hasta && pm) { q.m2 = pm; q.valorM2 = Math.round((pc.desde + pc.hasta) / 2 / pm / 500) * 500; ctx.toast("Valor por m² cargado desde la pre-cotización web: revísalo"); }
  q._seen = 1; guardarEstado(D);
  history.replaceState(null, "", "#comercial/cotizar");
  vCotizar(root, ctx);
}

/* PDF de una cotización ya guardada */
export async function descargarCot(ctx, c, compartir = true) {
  const D = docs(ctx);
  if (!c.pdf) return ctx.toast("Esta cotización no tiene PDF guardado: ábrela en el cotizador y genera uno.");
  await guardarPdf(D.buildCotPDF(D.qpFull(c.pdf)), D.cotFileName(c.pdf), { compartir });
}

/* ---------- costos y margen ---------- */
export function vCostos(root, ctx) {
  const D = docs(ctx); D.czInit(); const cz = D.cz, c = D.czCalc(), m = D.money, $ = n => ctx.privado ? OCULTO : m(n);
  guardarEstado(D);
  const f = (k, l, u) => `<div class="field"><label for="cz_${k}">${esc(l)}</label><input id="cz_${k}" data-cz="${k}" inputmode="decimal" value="${esc(cz[k] == null ? "" : String(cz[k]))}"><small>${esc(u)}</small></div>`;
  const real = D.costoM2Data(), rs = real.L.find(g => g.k === cz.sistema);
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/cotizar">‹ Cotización</a><h1>Costos y margen</h1><p>Materiales, mano de obra y ganancia de un sistema.</p></div>
  <div class="actgrid"><button class="btn" data-czsave>Guardar valores</button><button class="btn" data-ksgocz>Simular caja</button><button class="btn btn-pri" data-czmk>Crear cotización</button></div>
  <div class="sec">Datos de la obra</div><div class="card pad"><div class="form" style="margin-top:0">
    <div class="field"><label for="cz_servicio">Servicio</label><select id="cz_servicio" data-czs="servicio">${opts(D.SERV, cz.servicio)}</select></div>
    <div class="field"><label for="cz_sistema">Sistema</label><select id="cz_sistema" data-czs="sistema">${opts(D.sistList().filter(x => x !== "General"), cz.sistema)}</select></div>
    ${f("m2", "Superficie", "m²")}${f("ml", "Encuentros y fisuras", "metros lineales")}${f("perd", "Pérdida de material", "%")}${f("tec", "Técnicos", "personas")}
    ${f("dias", "Días de obra", "días")}${f("mo", "Valor día técnico", "$ neto")}${f("pet", "Petróleo y traslados", "$ con IVA")}${f("men", "Materiales menores", "$ con IVA")}
    ${f("pm2", "Precio de venta", "$ neto por m²")}${f("margen", "Margen objetivo", "%")}</div></div>
  <div class="sec">Materiales del sistema</div>
  ${c.rows.length ? `<div class="list ckl" data-czmat>${c.rows.map(r => `<label class="item"><input type="checkbox" data-czm="${esc(r.m.id)}"${r.on ? " checked" : ""} style="width:20px;height:20px;flex:none;margin-top:3px"><div class="body"><div class="t">${esc(r.m.nombre)}</div><div class="d">${(+r.m.precio || 0) > 0 ? m(r.m.precio) + " con IVA" : `<span class="pill warn">Falta precio</span>`}, rinde ${D.num(r.m.rendimiento)} ${esc(r.m.rendUnidad || "m²")}; necesita ${D.num(Math.round(r.base * 10) / 10)} ${esc(r.m.rendUnidad || "m²")}: compra ${r.u} ${esc(r.m.unidad || "u")}</div></div><div class="act num">${$(r.neto)}</div></label>`).join("")}</div>`
    : `<p class="mini" style="margin:0 var(--sp-4)">Agrega materiales con precio y rendimiento en <a href="#mas/c/materiales">Materiales</a>.</p>`}
  <div class="sec">Resultado, ${D.num(cz.m2)} m²</div><div class="ledger" data-czres>
    <div class="row"><span>Materiales del sistema</span><b class="num">${$(c.mat)}</b></div><div class="row"><span>Materiales menores</span><b class="num">${$(c.men)}</b></div>
    <div class="row"><span>Petróleo y traslados</span><b class="num">${$(c.pet)}</b></div><div class="row"><span>Mano de obra (${D.num(cz.tec)} × ${D.num(cz.dias)} días)</span><b class="num">${$(c.mo)}</b></div>
    <div class="row main"><span>Costo total neto</span><b class="num">${$(c.costo)}</b></div><div class="row"><span>Costo por m²</span><b class="num">${$(cz.m2 ? c.costo / cz.m2 : 0)}</b></div>
    <div class="row"><span>Venta neta (${m(cz.pm2)} × ${D.num(cz.m2)} m²)</span><b class="num">${$(c.venta)}</b></div><div class="row"><span>IVA 19 %</span><b class="num">${$(c.iva)}</b></div>
    <div class="row"><span>Total al cliente</span><b class="num">${$(c.total)}</b></div>
    <div class="row main"><span>Ganancia</span><b class="num" style="color:${c.gan < 0 ? "var(--bad)" : "var(--ok)"}">${$(c.gan)} · ${ctx.privado ? "••" : Math.round(c.margen * 100) + " %"}</b></div>
    <div class="row"><span>Precio mínimo por m² para ${D.num(cz.margen)} % de margen</span><b class="num">${$(c.pmin)}</b></div></div>
  ${rs && !ctx.privado ? `<p class="mini" style="margin:0 var(--sp-4)">Tus obras terminadas de ${esc(rs.k)} (${rs.n}): costo real ${m(rs.tot / rs.m2)} por m², venta ${m(rs.venta / rs.m2)} por m².</p>` : ""}
  <p class="mini" style="margin:var(--sp-3) var(--sp-4) var(--sp-6)">Unidades redondeadas hacia arriba. Precios de materiales con IVA; el cálculo los pasa a neto. No incluye gastos generales ni impuesto a la renta.</p>`;
  root.querySelectorAll("[data-cz]").forEach(el => el.addEventListener("change", () => { const v = el.value === "" ? 0 : +String(el.value).replace(/\$|\s|\./g, "").replace(",", "."); cz[el.dataset.cz] = isNaN(v) ? 0 : v; D.tocarCz(); guardarEstado(D); vCostos(root, ctx); }));
  root.querySelectorAll("[data-czs]").forEach(el => el.onchange = () => { cz[el.dataset.czs] = el.value; D.tocarCz(); guardarEstado(D); vCostos(root, ctx); });
  root.querySelectorAll("[data-czm]").forEach(el => el.onchange = () => { cz.sel[el.dataset.czm] = el.checked; D.tocarCz(); guardarEstado(D); vCostos(root, ctx); });
  root.querySelector("[data-czsave]").onclick = () => { const o = D.clean(cz); delete o._cfg; ctx.store.set("config", "cotizador", o, false).then(() => ctx.toast("Valores guardados"), e => ctx.toast("No se pudo guardar: " + mensaje(e))); };
  root.querySelector("[data-ksgocz]").onclick = () => { simPreset = { neto: Math.round(c.venta), mat: Math.round(c.mat + c.men + c.pet), mo: Math.round(c.mo), tramos: (+cz.dias || 0) > 5 ? 2 : 1 }; ctx.go("#mas/caja"); };
  root.querySelector("[data-czmk]").onclick = () => { QP = null; const E = docs(ctx); E.qpInit(); const q = E.qp; q.servicio = cz.servicio; E.qpApplyTpl(E.qpTplFor(cz.servicio)); q.m2 = +cz.m2 || ""; q.valorM2 = +cz.pm2 || ""; q._seen = 1; guardarEstado(E); ctx.go("#comercial/cotizar"); };
}

/* ---------- Impelast (Würth) ---------- */
export function vImpelast(root, ctx) {
  const D = docs(ctx); D.ipInit(); const ip = D.ip, c = D.ipCalc(), m = D.money, $ = n => ctx.privado ? OCULTO : m(n), E = { buena: "Buen estado", dano: "Con daño", activa: "Filtración activa" };
  guardarEstado(D);
  const f = (k, l, u, ph) => `<div class="field"><label for="ip_${k}">${esc(l)}</label><input id="ip_${k}" data-ip="${k}" inputmode="decimal" value="${esc(ip[k] == null ? "" : String(ip[k]))}"${ph != null ? ` placeholder="${esc(String(ph))}"` : ""}><small>${esc(u)}</small></div>`;
  const s = (k, l, L) => `<div class="field"><label for="ip_${k}">${esc(l)}</label><select id="ip_${k}" data-ips="${k}">${opts(L, ip[k])}</select></div>`;
  const rg = c.rg || [0, 0];
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/cotizar">‹ Cotización</a><h1>Impelast</h1><p>Sistema Würth: cubicación, costos, precio y cotización. Garantía 4 años.</p></div>
  <div class="actgrid" style="grid-template-columns:1fr 1fr"><button class="btn" data-ipsave>Guardar precios por defecto</button><button class="btn btn-pri" data-ipmk>Crear cotización</button></div>
  <div class="sec">Obra</div><div class="card pad"><div class="form" style="margin-top:0">
    ${s("tipo", "Tipo de superficie", D.IPT)}${s("estado", "Estado de la superficie", [["buena", E.buena], ["dano", E.dano], ["activa", E.activa]])}${s("alcance", "Alcance", [["completo", "Sistema completo"], ["criticos", "Puntos críticos"]])}
    ${f("planta", "Superficie en planta", "m²")}${f("perim", "Perímetro con retorno", "metros lineales")}${f("hret", "Altura del retorno", "cm")}${f("ml", "Encuentros, juntas y traslapos", "ml para sello y tela")}
    <div class="field"><label for="ip_comuna">Comuna</label><input id="ip_comuna" data-ipt="comuna" value="${esc(ip.comuna || "")}"><small>Viña del Mar suma ${m(ip.vina)}/m²</small></div>
    <div class="field"><label style="display:flex;gap:8px;align-items:center;margin-top:22px"><input type="checkbox" data-ipc="acceso" style="width:20px;height:20px"${ip.acceso ? " checked" : ""}> Acceso difícil o en altura</label><small>Suma ${m(ip.acc)}/m²</small></div></div></div>
  <div class="sec">Sistema y cubicación, ${D.num(Math.round(c.A * 10) / 10)} m² con retornos</div><div class="card pad"><div class="form" style="margin-top:0">
    ${s("imp", "Imprimación", [["11", "Impelast normal 1:1 con agua (Würth)"], ["30", "Impelast normal con 30 % de agua"], ["no", "Sin imprimación (metal sin óxido)"]])}
    ${f("manosN", "Manos de Impelast normal", "1 kg/m² por mano")}${f("manosFR", "Manos de Impelast FR", "1 kg/m² por mano")}${f("mermaPct", "Merma", "%")}</div>
    <div class="list" style="margin:var(--sp-3) 0 0">
      <div class="item"><div class="body"><div class="t">Impelast normal</div><div class="d">${D.num(Math.round((c.kgImp + c.kgN) * 10) / 10)} kg: ${c.tinN} tineta${c.tinN === 1 ? "" : "s"}</div></div></div>
      <div class="item"><div class="body"><div class="t">Impelast FR</div><div class="d">${D.num(Math.round(c.kgFR * 10) / 10)} kg: ${c.tinFR} tineta${c.tinFR === 1 ? "" : "s"}</div></div></div>
      <div class="item"><div class="body"><div class="t">Sello 3M 550 PU</div><div class="d">${D.num(+ip.ml || 0)} ml: ${c.cart} cartucho${c.cart === 1 ? "" : "s"}</div></div><div class="act num">${$(c.c3m)}</div></div>
      <div class="item"><div class="body"><div class="t">Tela de refuerzo</div><div class="d">${D.num(+ip.ml || 0)} ml: ${c.rol} rollo${c.rol === 1 ? "" : "s"}</div></div><div class="act num">${$(c.cTela)}</div></div></div></div>
  <div class="sec">Mano de obra y gastos</div><div class="card pad"><div class="form" style="margin-top:0">
    ${f("tec", "Técnicos", "personas", c.autoTec)}${f("dias", "Días de obra", "mínimo 4 por los secados", c.autoDias)}${f("mo", "Valor día técnico", "$ neto")}${f("pet", "Petróleo y traslados", "$ con IVA")}${f("men", "Materiales menores", "$ con IVA")}</div>
    <p class="mini" style="margin-top:8px">Si dejas técnicos y días vacíos se usa la estimación (2 × 4 días hasta 100 m²; 3 técnicos y 4 días + 1 por cada 65 m² adicionales).</p></div>
  <details class="card pad" style="margin-top:var(--sp-4)"><summary><b>Precios y rendimientos</b> <span class="mini">se guardan con «Guardar precios por defecto»</span></summary><div class="form">
    ${s("base", "Costo del Impelast", [["m2", "Precio sistema por m² (confirmado)"], ["tineta", "Precio por tineta (no confirmado)"]])}${f("pSis", "Sistema completo Würth", "$ neto por m²")}${f("pTN", "Tineta Impelast normal 20 kg", "$ neto")}${f("pTFR", "Tineta Impelast FR 20 kg", "$ neto")}
    ${f("p3m", "Sello 3M 550 PU", "$ con IVA por cartucho (10 ml)")}${f("pTela", "Tela de refuerzo", "$ con IVA por rollo (50 ml)")}
    ${f("r1a", "Venta estado bueno desde", "$ neto/m²")}${f("r1b", "Venta estado bueno hasta", "$ neto/m²")}${f("r2a", "Venta con daño desde", "$ neto/m²")}${f("r2b", "Venta con daño hasta", "$ neto/m²")}${f("r3a", "Venta filtración activa desde", "$ neto/m²")}${f("r3b", "Venta filtración activa hasta", "$ neto/m²")}
    ${f("pc", "Venta puntos críticos", "$ neto/m²")}${f("vina", "Recargo Viña del Mar", "$ neto/m²")}${f("acc", "Recargo acceso difícil", "$ neto/m²")}${f("tope", "Tope por m²", "$ neto")}${f("min", "Obra mínima", "$ neto")}</div></details>
  <div class="sec">Resultado</div><div class="card pad"><div class="form" style="margin-top:0">${f("pm2", "Precio de venta", `$ neto por m²; rango para este estado: ${m(rg[0])}${rg[1] !== rg[0] ? " a " + m(rg[1]) : ""}`, rg[0])}${f("margen", "Margen objetivo", "%")}</div></div>
  <div class="ledger" data-ipres>
    <div class="row"><span>Impelast${ip.base === "tineta" ? " (por tineta)" : " (sistema por m²)"}</span><b class="num">${$(c.matImp)}</b></div><div class="row"><span>Sello 3M y tela</span><b class="num">${$(c.c3m + c.cTela)}</b></div>
    <div class="row"><span>Mano de obra (${D.num(c.tec)} × ${D.num(c.dias)} días)</span><b class="num">${$(c.mo)}</b></div><div class="row"><span>Petróleo y materiales menores</span><b class="num">${$(c.pet + c.men)}</b></div>
    <div class="row main"><span>Costo total neto</span><b class="num">${$(c.costo)}</b></div><div class="row"><span>Costo por m²</span><b class="num">${$(c.A ? c.costo / c.A : 0)}</b></div>
    <div class="row"><span>Venta neta (${m(c.pm2)} × ${D.num(Math.round(c.A * 10) / 10)} m²)${c.minAp ? ", obra mínima" : ""}</span><b class="num">${$(c.venta)}</b></div>
    <div class="row"><span>IVA 19 %</span><b class="num">${$(c.iva)}</b></div><div class="row"><span>Total al cliente</span><b class="num">${$(c.total)}</b></div>
    <div class="row main"><span>Ganancia</span><b class="num" style="color:${c.gan < 0 ? "var(--bad)" : "var(--ok)"}">${$(c.gan)} · ${ctx.privado ? "••" : Math.round(c.margen * 100) + " %"}</b></div>
    <div class="row"><span>Precio mínimo por m² para ${D.num(ip.margen)} % de margen</span><b class="num">${$(c.pmin)}</b></div></div>
  ${(c.avisos || []).map(a => `<div class="warnbox" style="margin:var(--sp-2) var(--sp-4)"><span>${esc(a)}</span></div>`).join("")}
  <p class="mini" style="margin:var(--sp-3) var(--sp-4) var(--sp-6)">Valores netos. Compras redondeadas hacia arriba. El costo por m² del sistema no descuenta el sobrante de la última tineta.</p>`;
  const otra = () => { D.tocarIp(); guardarEstado(D); vImpelast(root, ctx); };
  root.querySelectorAll("[data-ip]").forEach(el => el.addEventListener("change", () => {   /* como la app anterior: técnicos, días y precio vacíos usan la estimación */
    const k = el.dataset.ip, raw = el.value.trim();
    if ((k === "tec" || k === "dias" || k === "pm2") && raw === "") ip[k] = ""; else { const v = +raw.replace(/\$|\s/g, "").replace(/\./g, "").replace(",", "."); ip[k] = isNaN(v) ? 0 : v; }
    otra();
  }));
  root.querySelectorAll("[data-ips]").forEach(el => el.onchange = () => {
    const k = el.dataset.ips; ip[k] = el.value;
    if (k === "tipo") { Object.assign(ip, D.ipDefManos(ip.tipo)); ip.imp = D.ipDefImp(ip.tipo, ip.estado); }
    if (k === "estado" && ip.tipo === "Techo metálico o de zinc") ip.imp = D.ipDefImp(ip.tipo, ip.estado);
    if (k === "tipo" || k === "estado" || k === "alcance") ip.pm2 = "";
    otra();
  });
  root.querySelector("[data-ipt]").onchange = e => { ip.comuna = e.target.value; otra(); };
  root.querySelector("[data-ipc]").onchange = e => { ip.acceso = e.target.checked; ip.pm2 = ""; otra(); };
  root.querySelector("[data-ipsave]").onclick = () => { const o = {}; D.IPK.forEach(k => o[k] = ip[k]); ctx.store.set("config", "impelast", o, false).then(() => ctx.toast("Precios guardados"), e => ctx.toast("No se pudo guardar: " + mensaje(e))); };
  root.querySelector("[data-ipmk]").onclick = () => {
    if (!c.A) return ctx.toast("Ingresa la superficie");
    QP = null; const E = docs(ctx); E.ip = ip; E.qpInit(); const q = E.qp;
    q.servicio = E.IPSERV[ip.tipo] || "Otro"; q.plantillaId = ""; q._seen = 1; q.items = E.ipItems();
    q.proyecto = (ip.alcance === "criticos" ? "Reparación de puntos críticos de " + E.IPTXT[ip.tipo].p : "Impermeabilización de " + E.IPTXT[ip.tipo].p) + " con sistema Impelast de Würth"; q._tplProyecto = "";
    if (c.minAp) { q.m2 = 1; q.moUd = "Gl"; q.valorM2 = Math.round(c.venta); } else { q.m2 = Math.round(c.A * 10) / 10; q.valorM2 = Math.round(c.pm2); }
    q.plazo = c.dias + " días hábiles"; q.garantia = 48;
    q.beneficios = ["Garantía de 4 años en el sistema Impelast", "Asesoría y soporte técnico de Würth, con asistencia en terreno", "Membrana continua y elástica, sin juntas ni traslapos", "Producto base agua, sin solventes", "Resiste rayos UV, agua estancada y ambientes cercanos al mar"].join("\n");
    q.observaciones = "Aplicación con temperaturas entre 5 °C y 35 °C, sin lluvia y con la superficie seca. Cada mano se aplica con la anterior totalmente seca (aprox. 24 horas)."; q.nota = "";
    if (ip.comuna) q.cliente.comuna = ip.comuna;
    guardarEstado(E); ctx.go("#comercial/cotizar");
  };
}
