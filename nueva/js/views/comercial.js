/* Comercial: solicitudes con embudo, clientes con su historial y cotizaciones con seguimiento, aceptación y rechazo. */
import { previstoAnticipo } from "../calc/obras.js";
import { esc, fdate, money, fold, addDays } from "../util.js";
import { aceptacion, paquete, obraDe, visitaDe } from "../calc/comercial.js";
import { OCULTO } from "../priv.js";
import { abrirPin, avisoOcultos } from "./pin.js";
import { editar, eliminar, hojaCobro } from "./registros.js";
import { vCotizar, vCostos, vImpelast, descargarCot, docs } from "./cotizador.js";
import { descartarSolicitud } from "./descartar.js";
import { formMesPrevisto, mesTxt } from "./previstos.js";
import { costoCot } from "../calc/costos.js";
import { formActividad, formCliente, formGasto, formCobro, openForm, parseMoney, clienteDeSolicitud } from "./forms.js";

const TABS = [["solicitudes", "Solicitudes"], ["clientes", "Clientes"], ["cotizaciones", "Cotizaciones"]];
const m2txt = v => String(v).replace(/\s*m(2|²|t2|ts2)?\.?\s*$/i, "").trim() + " m²";
const EST_SOL = ["Nueva", "Por cotizar", "En contacto", "Visita agendada", "Cotizada", "Descartada"];
const EST_COT = [["Enviada", "Enviadas"], ["Aceptada", "Aceptadas"], ["Borrador", "Borradores"], ["Rechazada", "Rechazadas"], ["Vencida", "Vencidas"], ["todas", "Todas"]];
const PILL = { "Aceptada": "ok", "Enviada": "", "Rechazada": "bad", "Vencida": "warn", "Borrador": "" };
function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 9) d = "56" + d; if (d.length === 8) d = "569" + d; return d; }
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const cab = tab => `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Comercial</h1></div>
  <div class="chips tabs">${TABS.map(([k, n]) => `<button class="chip${k === tab ? " on" : ""}" data-ctab="${k}">${n}</button>`).join("")}</div>`;

/* ---------- solicitudes ---------- */
function solicitudes(ctx) {
  const S = ctx.S, E = ctx.motor.embudo(90);
  const L = (S.solicitudes || []).filter(s => s.estado !== "Descartada").sort((a, b) => EST_SOL.indexOf(a.estado) - EST_SOL.indexOf(b.estado) || String(b.fecha || "").localeCompare(String(a.fecha || "")));
  return `<div class="card pad" data-embudo><div class="t" style="font-weight:700;margin-bottom:6px">Últimos 90 días</div>
    <div class="funnel">${[["Solicitudes", E.sol], ["Visitas hechas", E.vis], ["Cotizaciones", E.cot != null ? E.cot : E.cotN], ["Aceptadas", E.ac != null ? E.ac : E.acN]].map(([n, v]) => `<div><b class="num">${+v || 0}</b><span>${n}</span></div>`).join("")}</div></div>
  ${ctx.ro ? "" : `<div class="actgrid" style="grid-template-columns:1fr"><button class="btn" data-nuevasol>+ Solicitud (WhatsApp, llamada o correo)</button></div>`}
  <div class="sec">Por atender</div><div class="list">${L.length ? L.map(s => `<a class="item linkrow" href="#comercial/solicitudes/${esc(s.id)}" data-sol="${esc(s.id)}"><div class="body"><div class="t">${esc(s.nombre || "Sin nombre")}</div><div class="d">${esc([s.comuna, [].concat(s.servicios || []).join(", "), s.m2 ? m2txt(s.m2) : "", s.fecha ? fdate(s.fecha) : ""].filter(Boolean).join(", "))}</div></div><span class="pill ${s.estado === "Nueva" ? "warn" : ""}">${esc(s.estado || "Nueva")}</span></a>`).join("") : `<div class="item"><div class="body"><div class="d">No hay solicitudes por atender.</div></div></div>`}</div>`;
}
function solFicha(root, ctx, s) {
  const tel = telWa(s.telefono), cl = s.clienteId && ctx.store.byId("clientes", s.clienteId);
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/solicitudes">‹ Solicitudes</a><h1>${esc(s.nombre || "Solicitud")}</h1>
    <p>${esc([s.comuna, s.tipoCliente, s.canal || s.origen, s.fecha ? fdate(s.fecha) + (s.hora ? " " + s.hora : "") : ""].filter(Boolean).join(", "))}</p></div>
  <div class="card pad" data-solficha>
    ${s.urgencia ? `<p><span class="pill warn">${esc(s.urgencia)}</span></p>` : ""}
    ${(s.servicios || []).length || s.m2 ? `<p><b>${esc([].concat(s.servicios || []).join(", "))}</b>${s.m2 ? `, ${esc(s.m2)} m²` : ""}</p>` : ""}
    ${s.mensaje ? `<p class="meta" style="white-space:pre-wrap">${esc(s.mensaje)}</p>` : ""}
    <p class="meta">${esc([s.telefono, s.email].filter(Boolean).join(", "))}</p>
    <div class="actions">${tel ? `<a data-a="tel" href="tel:+${tel}">Llamar</a><a data-a="wa" href="https://wa.me/${tel}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${s.email ? `<a data-a="mail" href="mailto:${esc(s.email)}">Correo</a>` : ""}</div>
    ${ctx.ro ? "" : `<div class="form"><div class="field full"><label for="se">Estado</label><select id="se" data-solestado>${EST_SOL.map(e => `<option${e === (s.estado || "Nueva") ? " selected" : ""}>${e}</option>`).join("")}</select></div></div>
    <div class="actgrid">${cl ? `<a class="btn" href="#comercial/clientes/${esc(cl.id)}">Ver cliente</a>` : `<button class="btn" data-crearcli>Crear cliente</button>`}<button class="btn" data-agendar>Agendar visita</button><a class="btn btn-pri" href="#comercial/cotizar/s=${esc(s.id)}">Cotizar</a></div>
    <p style="text-align:center;margin:14px 0 0">${s.estado === "Descartada" ? "" : `<button class="linkbtn" data-descartarsol>Descartar</button> · `}<button class="linkbtn" data-editarsol>Editar o eliminar la solicitud</button></p>`}
    ${s.estado === "Descartada" && s.motivoDescarte ? `<p class="meta" style="text-align:center">Descartada: ${esc(s.motivoDescarte)}</p>` : ""}
  </div>`;
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  const se = root.querySelector("[data-solestado]"); if (se) se.onchange = () => ctx.store.set("solicitudes", s.id, { estado: se.value }).catch(nog);
  const ds = root.querySelector("[data-descartarsol]"); if (ds) ds.onclick = () => descartarSolicitud(ctx, s);
  const es = root.querySelector("[data-editarsol]"); if (es) es.onclick = () => editar(ctx, "solicitudes", s, { despuesEliminar: () => ctx.go("#comercial/solicitudes") });
  const cc = root.querySelector("[data-crearcli]"); if (cc) cc.onclick = async () => {
    try { await clienteDeSolicitud(ctx, s); ctx.toast("Cliente creado"); } catch { nog(); }
  };
  /* agendar visita técnica (como la app anterior): cliente con su origen, mañana como fecha propuesta y la solicitud pasa a «Visita agendada» al guardar */
  const ag = root.querySelector("[data-agendar]"); if (ag) ag.onclick = async () => {
    let cid = null;
    try { cid = await clienteDeSolicitud(ctx, s); } catch { nog(); }
    const cl = (cid && ctx.store.byId("clientes", cid)) || {};
    formActividad(ctx, { tipo: "Visita técnica", titulo: `Visita técnica, ${s.nombre || ""}`, clienteId: cid, fecha: addDays(ctx.today, 1),
      direccion: [cl.direccion, s.comuna || cl.comuna].filter(Boolean).join(", ") || null,
      notas: [s.telefono ? "Teléfono: " + s.telefono : "", (s.servicios || []).length ? "Servicios: " + [].concat(s.servicios).join(", ") : "", s.m2 ? s.m2 + " m² informados" : "", s.urgencia || ""].filter(Boolean).join("\n") || null },
      { onSaved: () => ctx.store.set("solicitudes", s.id, { estado: "Visita agendada" }) });
  };
}

/* ---------- clientes ---------- */
function clientes(ctx, q) {
  const L = (ctx.S.clientes || []).filter(c => !q || [c.nombre, c.contacto, c.comuna, c.telefono, c.email].some(v => fold(v).includes(fold(q)))).sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
  return `<div class="mesbar"><input class="search" data-filtro type="search" placeholder="Buscar por nombre, comuna o teléfono" value="${esc(q || "")}"></div>
  ${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevocli>+ Cliente</button></div>`}
  <div class="list">${L.map(c => `<a class="item linkrow" href="#comercial/clientes/${esc(c.id)}" data-cli="${esc(c.id)}"><div class="body"><div class="t">${esc(c.nombre || "Sin nombre")}</div><div class="d">${esc([c.tipo, c.comuna, c.telefono].filter(Boolean).join(", "))}</div></div></a>`).join("") || `<div class="item"><div class="body"><div class="d">Sin resultados.</div></div></div>`}</div>`;
}
function cliFicha(root, ctx, c) {
  const S = ctx.S, M = ctx.motor, $m = n => ctx.privado ? OCULTO : money(n), tel = telWa(c.telefono);
  const cots = (S.cotizaciones || []).filter(x => x.clienteId === c.id).sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const obras = (S.obras || []).filter(o => o.clienteId === c.id);
  const pc = M.porCobrarRes().filter(x => obras.some(o => o.id === x.id) || (S.cobros || []).some(cb => cb.id === x.id && cb.clienteId === c.id));
  const ag = (S.agenda || []).filter(a => a.clienteId === c.id && !a.hecho).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/clientes">‹ Clientes</a><h1>${esc(c.nombre || "Cliente")}</h1>
    <p>${esc([c.tipo, c.contacto ? "Contacto: " + c.contacto : "", [c.direccion, c.comuna].filter(Boolean).join(", ")].filter(Boolean).join(" · ")).replace(/ · /g, "<br>")}</p></div>
  <div class="card pad" data-clificha><p class="meta">${esc([c.telefono, c.email, c.rut ? "RUT " + c.rut : ""].filter(Boolean).join(", "))}</p>
    <div class="actions">${tel ? `<a data-a="tel" href="tel:+${tel}">Llamar</a><a data-a="wa" href="https://wa.me/${tel}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${c.email ? `<a data-a="mail" href="mailto:${esc(c.email)}">Correo</a>` : ""}${c.direccion || c.comuna ? `<a data-a="maps" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.direccion, c.comuna].filter(Boolean).join(", "))}" target="_blank" rel="noopener">Cómo llegar</a>` : ""}</div>
    ${ctx.ro ? "" : `<div class="actgrid"><button class="btn" data-editarcli>Editar</button><button class="btn btn-pri" data-visita>Agendar visita</button></div>
    <p style="text-align:center;margin:14px 0 0"><button class="linkbtn" data-eliminarcli style="color:var(--bad)">Eliminar cliente</button></p>`}</div>
  ${pc.length ? `<div class="sec">Por cobrar</div><div class="list">${pc.map(x => `<div class="item"><div class="body"><div class="t">${esc(String(x.quien).split(" · ")[0])}</div><div class="d">${esc(x.det || "")}</div></div><b class="act num">${$m(x.monto)}</b></div>`).join("")}</div>` : ""}
  <div class="sec">Obras <span class="mini">${obras.length}</span></div><div class="list">${obras.map(o => `<a class="item linkrow" href="#obras/${esc(o.id)}" data-cliobra="${esc(o.id)}"><div class="body"><div class="t">${esc(o.nombre)}</div><div class="d">${esc(o.estado || "")}</div></div></a>`).join("") || `<div class="item"><div class="body"><div class="d">Sin obras.</div></div></div>`}</div>
  <div class="sec">Cotizaciones <span class="mini">${cots.length}</span></div><div class="list">${cots.map(x => `<a class="item linkrow" href="#comercial/cotizaciones/${esc(x.id)}" data-clicot="${esc(x.id)}"><div class="body"><div class="t">COT ${esc(x.numero || "")}${x.servicio ? ", " + esc(x.servicio) : ""}</div><div class="d">${esc(fdate(x.fecha))}</div></div><span class="pill ${PILL[x.estado] || ""}">${esc(x.estado || "")}</span></a>`).join("") || `<div class="item"><div class="body"><div class="d">Sin cotizaciones.</div></div></div>`}</div>
  ${ag.length ? `<div class="sec">Agenda</div><div class="list">${ag.map(a => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc(fdate(a.fecha))}${a.hora ? ", " + esc(a.hora) : ""}</div></div></a>`).join("")}</div>` : ""}
  ${c.notas ? `<details class="notas card pad"><summary>Notas</summary><p>${esc(c.notas)}</p></details>` : ""}`;
  const e = root.querySelector("[data-editarcli]"); if (e) e.onclick = () => formCliente(ctx, { ...c });
  const ec = root.querySelector("[data-eliminarcli]"); if (ec) ec.onclick = () => eliminar(ctx, "clientes", c, { despues: () => ctx.go("#comercial/clientes") });
  const v = root.querySelector("[data-visita]"); if (v) v.onclick = () => formActividad(ctx, { tipo: "Visita técnica", titulo: `Visita técnica, ${c.nombre || ""}`, clienteId: c.id, direccion: [c.direccion, c.comuna].filter(Boolean).join(", ") || null });
}

/* ---------- cotizaciones ---------- */
function cotizaciones(ctx, est) {
  const S = ctx.S, $m = n => ctx.privado ? OCULTO : money(n), nom = id => ((S.clientes || []).find(c => c.id === id) || {}).nombre;
  const L = (S.cotizaciones || []).filter(c => est === "todas" || c.estado === est).sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")) || String(b.numero).localeCompare(String(a.numero)));
  return `<div class="chips">${EST_COT.map(([k, n]) => `<button class="chip${k === est ? " on" : ""}" data-cest="${k}">${n} <span class="mini">${k === "todas" ? (S.cotizaciones || []).length : (S.cotizaciones || []).filter(c => c.estado === k).length}</span></button>`).join("")}</div>
  <div class="actgrid"><a class="btn btn-pri" href="#comercial/cotizar/nueva">Nueva cotización</a><a class="btn" href="#comercial/costos">Costos y margen</a><a class="btn" href="#comercial/impelast">Impelast</a></div>
  <div class="list">${L.map(c => `<a class="item linkrow" href="#comercial/cotizaciones/${esc(c.id)}" data-cot="${esc(c.id)}"><div class="body"><div class="t">COT ${esc(c.numero || "")}, ${esc(nom(c.clienteId) || c.cliente || "")}</div><div class="d">${esc([c.servicio, c.m2 ? m2txt(c.m2) : "", fdate(c.fecha)].filter(Boolean).join(", "))}</div></div><div class="act" style="text-align:right"><b class="num">${$m(c.neto)}</b><br><span class="pill ${PILL[c.estado] || ""}">${esc(c.estado || "")}</span></div></a>`).join("") || `<div class="item"><div class="body"><div class="d">No hay cotizaciones en este estado.</div></div></div>`}</div>`;
}
function cotFicha(root, ctx, c) {
  const S = ctx.S, $m = n => ctx.privado ? OCULTO : money(n), cl = (S.clientes || []).find(x => x.id === c.clienteId) || {}, tel = telWa(cl.telefono), o = obraDe(S, c.id);
  const sinIva = (c.pdf || {}).iva === "No" || /sin IVA/i.test(c.notas || ""), total = Math.round((+c.neto || 0) * (sinIva ? 1 : 1.19));
  const vis = c.soloVisita === "Sí" && !o, vd = vis ? visitaDe(S, c) : { cobros: [], gastos: [] }, DD = vis ? docs(ctx) : null;
  const V = { gastos: vd.gastos, cob: vd.cobros.filter(x => x.estado === "Pagado").reduce((s, x) => s + DD.cobroNum(x).neto, 0), gas: vd.gastos.reduce((s, g) => s + ctx.motor.gastoNum(g).neto, 0) };
  const d = c.fecha ? dias(c.fecha, ctx.today) : null, who = String(cl.contacto || cl.nombre || "").split(/\s+/)[0];
  const seg = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(`Hola${who ? " " + who : ""}, ¿cómo estás? Te escribe Nicolás Vergara de Drycochile. ¿Pudiste revisar la cotización ${c.numero || ""}? Quedo atento a tus dudas.`)}` : "";
  root.innerHTML = `<div class="pagehead"><a class="back" href="#comercial/cotizaciones">‹ Cotizaciones</a><h1>COT ${esc(c.numero || "")}</h1>
    <p>${esc([cl.nombre || c.cliente, c.servicio, c.m2 ? m2txt(c.m2) : ""].filter(Boolean).join(", "))}</p><p><span class="pill ${PILL[c.estado] || ""}">${esc(c.estado || "")}</span>${c.fecha ? ` ${esc(fdate(c.fecha))}` : ""}${c.estado === "Enviada" && d != null ? `, ${d} días sin respuesta` : ""}</p></div>
  <div class="ledger" data-cotficha>
    <div class="row main"><span>Valor neto</span><b class="num">${$m(c.neto)}</b></div>
    <div class="row"><span>${sinIva ? "Total (sin IVA)" : "Total con IVA"}</span><b class="num">${$m(total)}</b></div>
    ${c.m2 && c.soloVisita !== "Sí" ? `<div class="row"><span>Valor neto por m²</span><b class="num">${$m(Math.round(c.neto / c.m2))}</b></div>` : ""}
  </div>
  ${c.motivoRechazo ? `<div class="warnbox" style="margin:12px 16px"><span>Motivo de rechazo: ${esc(c.motivoRechazo)}</span></div>` : ""}
  ${o ? `<div class="okbox" style="margin:12px 16px"><span>Obra creada: <a class="link" href="#obras/${esc(o.id)}">${esc(o.nombre)}</a></span></div>` : ""}
  ${!o && c.mesPrevisto && c.estado !== "Rechazada" ? `<p class="meta" data-cotprevisto style="margin:8px var(--sp-4)">Previsto para ${esc(mesTxt(c.mesPrevisto))}, sin fecha exacta.</p>` : ""}
  <div class="actgrid">${c.pdf ? `<button class="btn" data-cotpdf>PDF</button>` : ""}${ctx.ro ? "" : `<a class="btn" href="#comercial/cotizar/c=${esc(c.id)}">Editar cotización</a><button class="btn" data-datoscot>Datos y estado</button>${!o && c.estado !== "Rechazada" ? `<button class="btn" data-mesprev>Mes previsto</button>` : ""}`}</div>
  ${c.paquete && (S.cotizaciones || []).filter(x => x.paquete === c.paquete && x.estado !== "Rechazada").length > 1 ? `<div class="sec">Propuestas que van juntas: ${esc(c.paquete)}</div><div class="actgrid"><button class="btn" data-paqpdf>Resumen de propuestas (PDF)</button><button class="btn" data-paqcopy>Copiar resumen</button></div>` : ""}
  ${vis ? `<div data-visita><div class="sec">Visita técnica <span class="mini">no es obra</span></div>
    <div class="ledger"><div class="row"><span>Cobrado (neto)</span><b class="num">${$m(V.cob)}</b></div><div class="row"><span>Gastos de la visita (neto)</span><b class="num">${$m(V.gas)}</b></div>
      <div class="row main"><span>Resultado</span><b class="num" style="color:var(${ctx.privado ? "--muted" : V.cob - V.gas >= 0 ? "--ok" : "--bad"})">${$m(V.cob - V.gas)}</b></div></div>
    <div class="list" style="margin-top:var(--sp-3)">${V.gastos.length ? V.gastos.map(g => `<div class="item" role="button" tabindex="0" data-visgastorow="${esc(g.id)}"><div class="body"><div class="t">${esc(g.proveedor || g.descripcion || g.categoria || "Gasto")}</div><div class="d">${esc([fdate(g.fecha), g.categoria, g.documento, g.proveedor ? g.descripcion : ""].filter(Boolean).join(", "))}</div></div><b class="act num">${$m(ctx.motor.gastoNum(g).total)}</b></div>`).join("") : `<div class="item"><div class="body"><div class="d">Sin gastos todavía. Agrega peajes, combustible, colación o lo que gastes en la visita.</div></div></div>`}</div>
    ${vd.cobros.length ? `<div class="list" style="margin-top:var(--sp-3)">${vd.cobros.map(x => `<div class="item" role="button" tabindex="0" data-viscobrorow="${esc(x.id)}"><div class="mark" style="background:var(${x.estado === "Pagado" ? "--ok" : "--warn"})"></div><div class="body"><div class="t">${esc(x.tipo || "Cobro")}</div><div class="d">${esc([x.estado === "Pagado" ? "Pagado " + fdate(x.fecha) : "Pendiente", x.documento].filter(Boolean).join(", "))}</div></div><b class="act num">${$m(x.monto)}</b></div>`).join("")}</div>` : ""}
    ${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-visgasto>+ Gasto de la visita</button><button class="btn" data-viscobro>+ Cobro</button>${c.estado === "Aceptada" ? "" : `<button class="btn" data-visaceptar>Visita aceptada</button>`}</div>
    <p class="mini" style="margin:0 var(--sp-4)">Estos gastos no van a ninguna obra; en Mis números cuentan como gastos generales. <button class="linkbtn" data-novisita>No es solo una visita: es un proyecto con obra</button></p>`}</div>` : ""}
  ${ctx.ro || vis ? "" : `<div class="actgrid">${seg && c.estado === "Enviada" ? `<a class="btn" data-seguir href="${esc(seg)}" target="_blank" rel="noopener">Seguimiento</a>` : ""}${!o && c.estado !== "Rechazada" ? `<button class="btn btn-pri" data-aceptar>${c.estado === "Aceptada" ? "Crear la obra" : "Aceptar proyecto"}</button>` : ""}${c.estado === "Enviada" || c.estado === "Borrador" || c.estado === "Vencida" ? `<button class="btn" data-rechazar>No aceptada</button>` : ""}${!o && c.estado !== "Rechazada" ? `<button class="btn" data-esvisita>Es solo una visita técnica</button>` : ""}${c.estado === "Borrador" ? `<button class="btn" data-costocot>${costoCot(c) ? "Costo previsto" : "Escribir costo previsto"}</button><button class="btn" data-enviada>Marcar enviada</button>` : ""}</div>`}
  ${!ctx.ro && vis && seg && c.estado === "Enviada" ? `<div class="actgrid"><a class="btn" data-seguir href="${esc(seg)}" target="_blank" rel="noopener">Seguimiento</a><button class="btn" data-rechazar>No aceptada</button></div>` : ""}
  ${c.notas ? `<details class="notas card pad"><summary>Notas</summary><p>${esc(c.notas)}</p></details>` : ""}`;
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  const mp = root.querySelector("[data-mesprev]"); if (mp) mp.onclick = () => formMesPrevisto(ctx, "cotizaciones", c);
  const r = root.querySelector("[data-rechazar]"); if (r) r.onclick = () => openForm(ctx, { titulo: "Cotización no aceptada", values: {}, guardar: "Guardar", fields: [{ k: "motivoRechazo", l: "Motivo", t: "text", full: 1, hint: "Ej: precio, plazo, eligió otra empresa" }], onSave: async out => { await ctx.store.set("cotizaciones", c.id, { estado: "Rechazada", motivoRechazo: out.motivoRechazo || null }); } });
  const a = root.querySelector("[data-aceptar]"); if (a) a.onclick = () => aceptar(ctx, c);
  const on = (sel, fn) => { const b = root.querySelector(sel); if (b) b.onclick = fn; };
  on("[data-datoscot]", () => editar(ctx, "cotizaciones", c, { despuesEliminar: () => ctx.go("#comercial/cotizaciones") }));
  on("[data-esvisita]", () => ctx.store.set("cotizaciones", c.id, { soloVisita: "Sí" }).catch(nog));
  /* mejora F: una cotización pasa a «Enviada» solo con costo previsto */
  const formCosto = (enviar) => openForm(ctx, { titulo: "Costo previsto de la cotización", guardar: enviar ? "Guardar y marcar enviada" : "Guardar",
    values: { costoPrevisto: costoCot(c) || null }, fields: [{ k: "costoPrevisto", l: "Costo previsto neto (materiales, mano de obra y faena)", t: "money", req: 1, full: 1 }],
    onSave: async out => { if (!(out.costoPrevisto > 0)) return "El costo previsto debe ser mayor que cero"; await ctx.store.set("cotizaciones", c.id, { costoPrevisto: out.costoPrevisto, ...(enviar ? { estado: "Enviada" } : {}) }); } });
  on("[data-costocot]", () => formCosto(false));
  on("[data-enviada]", () => costoCot(c) ? ctx.store.set("cotizaciones", c.id, { estado: "Enviada" }).then(() => ctx.toast("Cotización marcada como enviada"), nog) : formCosto(true));
  on("[data-novisita]", () => ctx.store.set("cotizaciones", c.id, { soloVisita: "No" }).catch(nog));
  on("[data-visaceptar]", () => ctx.store.set("cotizaciones", c.id, { estado: "Aceptada" }).catch(nog));
  /* corregir gastos y cobros de la visita desde su ficha */
  const abrirFila = (sel, fn) => root.querySelectorAll(sel).forEach(r => { const go = e => { if (e.target.closest("a,button")) return; fn(r); }; r.onclick = go; r.onkeydown = e => { if (e.key === "Enter") go(e); }; });
  abrirFila("[data-visgastorow]", r => { const g = ctx.store.byId("gastos", r.dataset.visgastorow); if (g && !ctx.ro) editar(ctx, "gastos", g); });
  abrirFila("[data-viscobrorow]", r => { const x = ctx.store.byId("cobros", r.dataset.viscobrorow); if (x) hojaCobro(ctx, x); });
  on("[data-visgasto]", () => formGasto(ctx, { cotizacionId: c.id, categoria: "Transporte y combustible", descripcion: "Visita técnica COT " + (c.numero || "") }));
  on("[data-viscobro]", () => formCobro(ctx, { cotizacionId: c.id, clienteId: c.clienteId || null, tipo: "Visita técnica", estado: "Pendiente" }));
  const p = root.querySelector("[data-cotpdf]"); if (p) p.onclick = () => descargarCot(ctx, c);
  const conPin = fn => () => { if (ctx.privado) return avisoOcultos(ctx); fn(); };
  const pp = root.querySelector("[data-paqpdf]"); if (pp) pp.onclick = conPin(() => docs(ctx).paqPDF(c.paquete));
  const pc = root.querySelector("[data-paqcopy]"); if (pc) pc.onclick = conPin(() => { const t = docs(ctx).paqText(c.paquete); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => ctx.toast("Resumen copiado"), () => ctx.toast("No se pudo copiar")); });
}
function aceptar(ctx, c) {
  const S = ctx.S, L = paquete(S, c), cl = (S.clientes || []).find(x => x.id === c.clienteId) || {}, p = c.pdf || {};
  const ks = L.map(x => ctx.motor.ksCost(x)), pm = ks.reduce((s, k) => s + (+k.mat || 0) + (+k.mo || 0), 0), pmo = ks.reduce((s, k) => s + (+k.mo || 0), 0);
  ctx.openSheet(`<h3>${c.estado === "Aceptada" ? "Crear la obra del proyecto" : "Aceptar proyecto"}</h3><p class="meta">${esc(cl.nombre || "")}</p>
    ${L.length > 1 ? `<div class="list flat">${L.map(x => `<label class="item"><input type="checkbox" data-sel="${esc(x.id)}" checked> <span class="body"><span class="t">COT ${esc(x.numero)}</span> <span class="d">${ctx.privado ? OCULTO : money(x.neto)}</span></span></label>`).join("")}</div>` : ""}
    <div class="form">
      <div class="field"><label>Aceptada por</label><input name="por" value="${esc(c.aceptadaPor || cl.contacto || cl.nombre || "")}"></div>
      <div class="field"><label>Medio</label><select name="medio">${["WhatsApp", "Correo", "Firma", "Teléfono", "En persona"].map(x => `<option${x === (c.aceptadaMedio || "WhatsApp") ? " selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="field"><label>Fecha de aceptación</label><input name="fecha" type="date" value="${esc(String(c.aceptadaEl || ctx.today).slice(0, 10))}"></div>
      <div class="field"><label>Anticipo (%)</label><input name="ant" inputmode="numeric" value="${p.anticipo != null && p.anticipo !== "" ? +p.anticipo : 60}"></div>
      <div class="field"><label>Costo previsto neto</label><input name="prev" inputmode="numeric" value="${pm > 0 ? esc(money(Math.round(pm))) : ""}" data-pm="${Math.round(pm) || ""}"><small data-prevhint>Materiales, mano de obra y otros, sin IVA</small></div>
      <div class="field"><label>De eso, mano de obra</label><input name="mo" inputmode="numeric" value="${pmo > 0 ? esc(money(Math.round(pmo))) : ""}"></div>
      <div class="field full"><label>Inicio de obra (si ya está definido)</label><input name="inicio" type="date" value=""></div>
      <p class="err" data-err></p><button class="btn btn-pri btn-big" data-aceptok style="grid-column:span 2">Aceptar y crear la obra</button>
    </div>`, (sh, close) => {
    let ocupado = false;
    /* regla de Nicolás: con anticipo, el costo previsto es el neto del anticipo (no se edita); sin anticipo, se escribe */
    const prevIn = sh.querySelector("[name=prev]"), antIn = sh.querySelector("[name=ant]"), hint = sh.querySelector("[data-prevhint]");
    const syncPrev = () => {
      const sel = L.filter(x => { const cb = sh.querySelector(`[data-sel="${x.id}"]`); return !cb || cb.checked; });
      const neto = sel.reduce((s, x) => s + (+x.neto || 0), 0), ant = Math.max(0, Math.min(100, parseMoney(antIn.value) || 0)), p = previstoAnticipo({ neto, anticipoPct: ant });
      if (p != null) { prevIn.value = ctx.privado ? OCULTO : money(p); prevIn.readOnly = true; hint.textContent = `Es el anticipo: ${ant} % del neto`; }
      else { if (prevIn.readOnly) prevIn.value = prevIn.dataset.pm ? money(+prevIn.dataset.pm) : ""; prevIn.readOnly = false; hint.textContent = "Sin anticipo: escribe materiales, mano de obra y otros, sin IVA"; }
    };
    antIn.addEventListener("input", syncPrev); sh.querySelectorAll("[data-sel]").forEach(cb => cb.addEventListener("change", syncPrev)); syncPrev();
    sh.querySelector("[data-aceptok]").onclick = async () => {
      if (ocupado) return;
      const sel = L.filter(x => { const cb = sh.querySelector(`[data-sel="${x.id}"]`); return !cb || cb.checked; });
      const v = k => sh.querySelector(`[name=${k}]`).value.trim();
      let A;
      try { A = aceptacion(S, sel, { por: v("por"), medio: v("medio"), fecha: v("fecha") || ctx.today, ant: +v("ant") || 0, prev: parseMoney(v("prev")), mo: parseMoney(v("mo")), inicio: v("inicio") }, ctx.today); }
      catch (e) { sh.querySelector("[data-err]").textContent = e.message; return; }
      ocupado = true; sh.querySelector("[data-aceptok]").disabled = true;
      try {
        for (const u of A.cots) await ctx.store.set("cotizaciones", u.id, u.patch);
        const oid = await ctx.store.add("obras", A.obra);
        for (const cb of A.cobros) await ctx.store.add("cobros", { ...cb, obraId: oid });
        for (const ag of A.agenda) await ctx.store.add("agenda", { ...ag, obraId: oid });
        for (const s of A.solicitudes) await ctx.store.set("solicitudes", s.id, s.patch);
        close(); ctx.toast("Proyecto aceptado: obra y cobros creados"); ctx.go("#obras/" + oid);
      } catch (e) { ocupado = false; sh.querySelector("[data-aceptok]").disabled = false; sh.querySelector("[data-err]").textContent = "No se pudo completar. Revisa la conexión e intenta de nuevo."; }
    };
  });
}

export function vComercial(root, ctx, sub) {
  const [t, id] = String(sub || "").split("/");
  if (t === "cotizar") return ctx.ro ? ctx.go("#comercial/cotizaciones") : vCotizar(root, ctx, id || "");
  if (t === "costos") return vCostos(root, ctx);
  if (t === "impelast") return vImpelast(root, ctx);
  const tab = TABS.some(([k]) => k === t) ? t : "solicitudes";
  if (tab === "solicitudes" && id) { const s = ctx.store.byId("solicitudes", id); if (s) return solFicha(root, ctx, s); }
  if (tab === "clientes" && id && !id.startsWith("q=")) { const c = ctx.store.byId("clientes", id); if (c) return cliFicha(root, ctx, c); }
  if (tab === "cotizaciones" && id && !id.startsWith("e=")) { const c = ctx.store.byId("cotizaciones", id); if (c) return cotFicha(root, ctx, c); }
  const q = tab === "clientes" && id && id.startsWith("q=") ? decodeURIComponent(id.slice(2)) : "";
  const est = tab === "cotizaciones" && id && id.startsWith("e=") ? id.slice(2) : "Enviada";
  root.innerHTML = cab(tab) + (tab === "solicitudes" ? solicitudes(ctx) : tab === "clientes" ? clientes(ctx, q) : cotizaciones(ctx, est));
  root.querySelectorAll("[data-ctab]").forEach(b => b.onclick = () => ctx.go("#comercial/" + b.dataset.ctab));
  const ns = root.querySelector("[data-nuevasol]"); if (ns) ns.onclick = () => editar(ctx, "solicitudes", null, { valores: { canal: "WhatsApp", hora: new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()) } });
  root.querySelectorAll("[data-cest]").forEach(b => b.onclick = () => ctx.go("#comercial/cotizaciones/e=" + b.dataset.cest));
  const f = root.querySelector("[data-filtro]");
  if (f) { f.oninput = () => { root.querySelectorAll("[data-cli]").forEach(a => { const c = ctx.store.byId("clientes", a.dataset.cli) || {}; a.hidden = !!f.value && ![c.nombre, c.contacto, c.comuna, c.telefono, c.email].some(v => fold(v).includes(fold(f.value))); }); }; if (q) f.oninput(); }
  const nc = root.querySelector("[data-nuevocli]"); if (nc) nc.onclick = () => formCliente(ctx);
}
