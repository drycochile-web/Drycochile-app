/* Obras: lista y ficha con presupuesto contra gasto real, gastos, mano de obra, adicionales, cobros, bitácora, fotos y cierre. */
import { esc, fdate, money } from "../util.js";
import { partidas, adicional, ordenarObras, previstoAnticipo } from "../calc/obras.js";
import { OCULTO } from "../priv.js";
import { abrirPin, avisoOcultos } from "./pin.js";
import { docs } from "./cotizador.js";
import { editar, hojaCobro, cambiar, aplicar } from "./registros.js";
import { iniciarObra, terminarObra, agendarObra, plazoCot, efectosObra } from "../calc/edicion.js";
import { margenObra } from "../calc/costos.js";
import { esPrevisto } from "../calc/estados.js";
import { filasPrevistos, formConfirmar } from "./estados.js";
import { mesesGarantia } from "../calc/cierre.js";
import { openForm } from "./forms.js";
import { formMesPrevisto, mesTxt } from "./previstos.js";
import { seccionPedidos, enlazarPedidos } from "./pedidos.js";
import { formGasto, formCobro, formActividad, formPrevisto, formManoObra, formAdicional, formBitacora, formFoto } from "./forms.js";

const RESENA_URL = "https://search.google.com/local/writereview?placeid=ChIJS-vVZ-v5568RS-foBlQcE-k";
const PILL = { "En curso": "ok", "Programada": "", "Pausada": "warn", "Terminada": "" };
const NIV = { ok: ["ok", "Costo"], warn: ["warn", "Costo"], bad: ["bad", "Costo"], sin: ["warn", "Falta previsto"] };
function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 9) d = "56" + d; if (d.length === 8) d = "569" + d; return d; }
const pct = x => Math.round(x * 100) + " %";

/** Agendar el inicio de una obra activa: día, hora de llegada y plazo en días hábiles (el término y la agenda se arman solos). */
function agendar(ctx, o) {
  const S = ctx.S, cot = (S.cotizaciones || []).find(c => c.id === o.cotizacionId), ai = (S.agenda || []).find(a => a.obraId === o.id && a.tipo === "Inicio de obra");
  openForm(ctx, { titulo: "Agendar " + (o.nombre || "obra"), guardar: "Agendar",
    values: { inicio: o.inicio || "", hora: (ai && ai.hora) || "", dias: plazoCot(cot) || 1 },
    fields: [{ k: "inicio", l: "Día de inicio", t: "date", req: 1 }, { k: "hora", l: "Hora de llegada (opcional)", t: "time" },
      { k: "dias", l: "Plazo (días hábiles)", t: "num", hint: "La entrega se calcula sin contar sábados ni domingos" }],
    onSave: async out => {
      const ops = agendarObra(S, o, { inicio: out.inicio, hora: out.hora, dias: out.dias }, ctx.today);
      if (ops.error) return ops.error;
      await aplicar(ctx, ops); ctx.toast("Obra agendada: inicio " + fdate(out.inicio, true));
    } });
}

function lista(root, ctx, filtro) {
  const S = ctx.S, M = ctx.motor, P = ctx.privado;
  const L = ordenarObras((S.obras || []).filter(o => filtro === "todas" || (filtro === "terminadas" ? o.estado === "Terminada" : o.estado !== "Terminada")));
  root.innerHTML = `<div class="pagehead"><h1>Obras</h1></div>
  ${ctx.ro ? "" : `<div class="actgrid" style="grid-template-columns:1fr;margin-top:0"><button class="btn" data-nuevaobra>+ Obra</button></div>`}
  <div class="chips">${[["activas", "Activas"], ["terminadas", "Terminadas"], ["todas", "Todas"]].map(([k, n]) => `<button class="chip${k === filtro ? " on" : ""}" data-f="${k}">${n}</button>`).join("")}</div>
  <div class="list">${L.length ? L.map(o => {
    const p = partidas(M, o), r = M.obraRes(o), cl = (S.clientes || []).find(c => c.id === o.clienteId);
    const [nv, lab] = NIV[p.nivel];
    return `<a class="item linkrow" href="#obras/${esc(o.id)}" data-obra="${esc(o.id)}"><div class="mark ${p.nivel === "sin" ? "warn" : p.nivel === "ok" ? "" : p.nivel}" style="${p.nivel === "ok" ? "background:var(--ok)" : ""}"></div>
      <div class="body"><div class="t">${esc(o.nombre || "Obra sin nombre")}</div><div class="d">${esc([cl && cl.nombre, o.comuna].filter(Boolean).join(", "))}</div>
      <div class="d" style="margin-top:4px"><span class="pill ${PILL[o.estado] || ""}">${esc(o.estado || "")}</span> <span class="pill ${nv}">${lab}${p.pct != null ? " " + pct(p.pct) : ""}</span>${o.avance != null && o.estado !== "Terminada" ? ` <span class="pill">Avance ${+o.avance || 0} %</span>` : ""}</div>${o.estado !== "Terminada" ? `<div class="d" style="margin-top:4px">${o.inicio ? `Inicio ${esc(fdate(o.inicio))}${o.termino ? `, entrega ${esc(fdate(o.termino))}` : ""}` : o.mesPrevisto ? `Previsto para ${esc(mesTxt(o.mesPrevisto))}, sin fecha exacta` : "Sin fecha de inicio"}</div>` : ""}</div>
      <div class="act num" style="text-align:right">${r.porCobrar > 0 ? `<small class="d">Por cobrar</small><br><b>${P ? OCULTO : money(r.porCobrar)}</b>` : ""}</div></a>${o.estado !== "Terminada" && !ctx.ro ? `<div class="item" style="padding-top:0"><button class="btn" data-agendar="${esc(o.id)}">${o.inicio ? "Reagendar" : "Agendar inicio"}</button>${o.inicio ? "" : `<button class="btn" data-mesprev="${esc(o.id)}">Mes previsto</button>`}</div>` : ""}`;
  }).join("") : `<div class="item"><div class="body"><div class="d">No hay obras ${filtro === "terminadas" ? "terminadas" : "activas"}.</div></div></div>`}</div>`;
  root.querySelectorAll("[data-f]").forEach(b => b.onclick = () => ctx.go("#obras/f/" + b.dataset.f));
  const no = root.querySelector("[data-nuevaobra]"); if (no) no.onclick = () => editar(ctx, "obras", null);
  root.querySelectorAll("[data-agendar]").forEach(b => b.onclick = () => { const o = (S.obras || []).find(y => y.id === b.dataset.agendar); if (o) agendar(ctx, o); });
  root.querySelectorAll("[data-mesprev]").forEach(b => b.onclick = () => { const o = (S.obras || []).find(y => y.id === b.dataset.mesprev); if (o) formMesPrevisto(ctx, "obras", o); });
}

function barra(lbl, real, prev, P) {
  const p = prev > 0 ? real / prev : null, w = p == null ? 0 : Math.min(100, Math.round(p * 100));
  const c = p == null ? "var(--muted)" : p > 1 ? "var(--bad)" : p >= 0.85 ? "var(--warn)" : "var(--ok)";
  return `<div class="pbar"><div class="pl"><span>${esc(lbl)}</span><span class="num">${P ? OCULTO : money(real)}${prev > 0 ? ` de ${P ? OCULTO : money(prev)}` : ""}${p != null ? ` · ${pct(p)}` : ""}</span></div><div class="track"><i style="width:${w}%;background:${c}"></i></div></div>`;
}

function ficha(root, ctx, o) {
  const S = ctx.S, M = ctx.motor, P = ctx.privado, ro = ctx.ro, m = n => P ? OCULTO : money(n);
  const r = M.obraRes(o), p = partidas(M, o), cl = (S.clientes || []).find(c => c.id === o.clienteId) || {};
  const mg = margenObra(o, M), prevG = ((ctx.raw || S).gastos || []).filter(g => g.obraId === o.id && esPrevisto(g));   /* mejoras F y C */
  const cobros = (S.cobros || []).filter(c => c.obraId === o.id).sort((a, b) => String(a.vence || a.fecha || "").localeCompare(String(b.vence || b.fecha || "")));
  const bit = (S.bitacora || []).filter(x => x.obraId === o.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const fotos = (S.fotos || []).filter(x => x.obraId === o.id);
  const ag = (S.agenda || []).filter(a => a.obraId === o.id).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const ci = M.cierreEst(o), tel = telWa(cl.telefono);
  const w = cl.contacto ? String(cl.contacto).split(/\s+/)[0] : (!cl.tipo || cl.tipo === "Persona") ? String(cl.nombre || "").split(/\s+/)[0] : "";
  const sv = String(o.servicio || "").toLowerCase();
  const resena = "Hola, buenas tardes. Le saluda Nicolás Vergara de DrycoChile. Muchas gracias por confiarnos " + (sv ? "la impermeabilización de " + sv.replace(/^impermeabilización de /, "") : "este trabajo") + ". Si quedó conforme con el resultado, nos ayudaría mucho que compartiera su opinión en Google: " + RESENA_URL + " Saludos cordiales.";
  const cobWa = c => { if (!tel) return ""; const txt = "Hola" + (w ? " " + w : "") + ", ¿cómo estás? Te escribe Nicolás Vergara de Drycochile. Te recuerdo el saldo pendiente de " + money(c.monto) + " por " + String(o.nombre || "").split(" · ")[0] + ". Te dejo los datos para la transferencia en la factura; si ya lo pagaste, avísame para registrarlo. ¡Gracias!"; return "https://wa.me/" + tel + "?text=" + encodeURIComponent(txt); };

  root.innerHTML = `<div class="pagehead"><a class="back" href="#obras">‹ Obras</a><h1>${esc(o.nombre || "Obra")}</h1>
    <p>${esc([cl.nombre, [o.direccion, o.comuna].filter(Boolean).join(", ")].filter(Boolean).join(" · ").replace(/ · /g, "\n")).replace(/\n/g, "<br>")}</p>
    <p><span class="pill ${PILL[o.estado] || ""}">${esc(o.estado || "")}</span>${o.inicio ? ` Inicio ${esc(fdate(o.inicio))}` : o.mesPrevisto && o.estado !== "Terminada" ? ` Previsto para ${esc(mesTxt(o.mesPrevisto))}, sin fecha exacta` : ""}${o.termino ? `, término ${esc(fdate(o.termino))}` : ""}${o.garantia ? `, garantía ${esc(o.garantia)} meses${o.garantiaVence ? " (vence el " + esc(fdate(o.garantiaVence)) + ")" : ""}` : ""}</p></div>
  ${ro ? "" : `<div class="actgrid" style="margin-top:0">${o.estado === "Programada" ? `<button class="btn btn-pri" data-iniciar>Iniciar obra</button>` : ""}${o.estado !== "Terminada" ? `<button class="btn${o.estado === "Programada" ? "" : " btn-pri"}" data-terminar>Terminar obra</button>` : ""}<button class="btn" data-editarobra>Editar obra</button>${o.estado !== "Terminada" ? `<button class="btn" data-agendar="${esc(o.id)}">${o.inicio ? "Reagendar" : "Agendar inicio"}</button>` : ""}${o.estado !== "Terminada" && !o.inicio ? `<button class="btn" data-mesprev="${esc(o.id)}">Mes previsto</button>` : ""}</div>
  ${o.estado !== "Terminada" ? `<div class="card pad" style="margin:0 var(--sp-4) var(--sp-3)"><label for="avance" style="display:flex;justify-content:space-between;font-weight:650"><span>Avance</span><span data-avancetxt>${+o.avance || 0} %</span></label><input id="avance" type="range" min="0" max="100" step="5" value="${+o.avance || 0}" data-avance></div>` : ""}`}
  <div class="ledger">
    ${P ? `<button class="row unlock" data-unlock><span>Montos ocultos</span><b>Mostrar</b></button>` : ""}
    <div class="row main"><span>Valor de la obra (neto)</span><b class="num" data-k="venta">${m(r.venta)}</b></div>
    <div class="row"><span>Costo real${mg.manual ? " (escrito)" : ""}</span><b class="num" data-k="costo">${m(mg.costo)}</b></div>
    <div class="row"><span>Ganancia${!P && mg.venta ? `, ${pct(mg.margen)}` : ""}</span><b class="num" data-k="gan" style="color:var(${P ? "--muted" : mg.gan >= 0 ? "--ok" : "--bad"})">${m(mg.gan)}</b></div>
    <div class="row"><span>Por cobrar</span><b class="num" data-k="porCobrar">${m(r.porCobrar)}</b></div>
  </div>
  <div class="sec">Costo previsto contra real</div>
  <div class="card pad" data-nivel="${p.nivel}">${p.prev ? barra("Materiales y otros", p.real.mat, p.prev.mat, P) + barra("Mano de obra", p.real.mo, p.prev.mo, P) + barra("Total", p.real.tot, p.prev.tot, P) + `<p class="meta" style="margin:6px 0 0">${previstoAnticipo(o) != null ? `Costo previsto: anticipo de ${o.anticipoPct != null && o.anticipoPct !== "" ? +o.anticipoPct : 60} % del neto.` : "Costo previsto escrito a mano: la obra no tiene neto ni anticipo."}</p>${previstoAnticipo(o) != null ? `<p class="meta" data-saldoant style="margin:4px 0 0">${p.prev.tot - p.real.tot >= 0 ? `Saldo del anticipo: ${m(p.prev.tot - p.real.tot)}, se suma a la ganancia de la empresa.` : `Los costos superan el anticipo en ${m(p.real.tot - p.prev.tot)}: se descuenta de la ganancia.`}</p>` : ""}` + (ro ? "" : `<button class="btn" data-previsto style="margin-top:8px">${previstoAnticipo(o) != null ? "Mano de obra prevista" : "Cambiar costo previsto"}</button>`)
      : `<div class="warnbox"><span>Falta el costo previsto. Escríbelo para controlar el gasto de la obra.</span></div>${ro ? "" : `<button class="btn btn-pri" data-previsto style="margin-top:10px">Escribir costo previsto</button>`}${barra("Gastado hasta ahora", p.real.tot, 0, P)}`}</div>
  ${ro ? "" : `<div class="actgrid">${[["gasto", "Gasto"], ["mo", "Mano de obra"], ["cobro", "Cobro"], ["adicional", "Adicional"], ["bitacora", "Bitácora"], ["foto", "Foto"]].map(([k, n]) => `<button class="btn" data-add="${k}">+ ${n}</button>`).join("")}</div>`}
  ${seccionPedidos(ctx, o)}
  ${(o.adicionales || []).length ? `<div class="sec">Adicionales</div><div class="list">${o.adicionales.map(a => `<div class="item"><div class="body"><div class="t">${esc(a.desc)}</div><div class="d">${esc(fdate(a.fecha))}</div></div><b class="act num">${m(a.neto)}</b></div>`).join("")}</div>` : ""}
  <div class="sec">Cobros</div><div class="list">${cobros.length ? cobros.map(c => { const pag = c.estado === "Pagado"; const u = !pag && !ro ? cobWa(c) : ""; return `<div class="item" role="button" tabindex="0" data-cobrorow="${esc(c.id)}"><div class="mark" style="background:var(${pag ? "--ok" : "--warn"})"></div><div class="body"><div class="t">${esc(c.tipo || "Cobro")}</div><div class="d">${pag ? "Pagado " + esc(fdate(c.fecha)) : "Pendiente" + (c.vence ? ", esperado " + esc(fdate(c.vence)) : "")}${c.documento ? ", folio " + esc(c.documento) : ""}</div></div><div class="act" style="text-align:right"><b class="num">${m(c.monto)}</b>${u ? `<br><a class="link" href="${esc(u)}" target="_blank" rel="noopener">Recordar</a>` : ""}</div></div>`; }).join("") : `<div class="item"><div class="body"><div class="d">Sin cobros registrados.</div></div></div>`}</div>
  ${prevG.length ? `<div class="sec">Gastos previstos <span class="mini">${prevG.length}</span></div><div class="list" data-previstos>${filasPrevistos(prevG, m)}</div>` : ""}
  <div class="sec">Gastos <span class="mini">${r.G.length}</span></div><div class="list">${r.G.length ? r.G.slice().reverse().map(x => { const gd = (S.gastos || []).find(z => z.id === x.id) || {}; return `<div class="item" role="button" tabindex="0" data-gasto="${esc(x.id)}" data-gastorow="${esc(x.id)}"><div class="body"><div class="t">${esc(x.quien || x.cat)}</div><div class="d">${esc([fdate(x.fecha), x.cat, x.desc].filter(Boolean).join(", "))}${gd.foto ? ` <a class="link" href="#" data-verfoto="${esc(gd.foto)}">Ver boleta</a>` : ""}</div></div><b class="act num">${m(x.total)}</b></div>`; }).join("") : `<div class="item"><div class="body"><div class="d">Sin gastos todavía.</div></div></div>`}</div>
  <div class="sec">Fotos</div>${fotos.length ? `<div class="fotos">${fotos.map(f => `<figure data-foto="${esc(f.src)}"><img alt="${esc(f.etapa || "Foto")}" data-src="${esc(f.src)}"><figcaption>${esc(f.etapa || "")}, ${esc(fdate(f.fecha))}</figcaption></figure>`).join("")}</div>` : `<div class="list"><div class="item"><div class="body"><div class="d">Sin fotos. Agrega fotos de antes, durante y después.</div></div></div></div>`}
  <div class="sec">Bitácora</div><div class="list">${bit.length ? bit.map(x => `<div class="item"><div class="body"><div class="t">${esc(x.tipo || "Registro")}${x.valor ? ": " + esc(x.valor) : ""}</div><div class="d">${esc(fdate(x.fecha))}${x.nota ? ", " + esc(x.nota) : ""}</div></div></div>`).join("") : `<div class="item"><div class="body"><div class="d">Sin registros.</div></div></div>`}</div>
  <div class="sec">Cierre de obra <span class="mini">${ci.n} de ${ci.tot}</span></div>
  <div class="list ckl">${ci.it.map(x => `<label class="item"><input type="checkbox" data-cie="${x.k}"${x.ok ? " checked" : ""}${x.auto || ro ? " disabled" : ""}><span class="body"><span class="t">${esc(x.l)}</span>${x.auto ? `<span class="d"> automático</span>` : ""}</span></label>`).join("")}</div>
  <div class="sec">Documentos</div>
  <div class="actgrid" style="grid-template-columns:1fr 1fr"><button class="btn" data-acta="acta">Acta de entrega</button><button class="btn" data-acta="garantia">Certificado de garantía</button><button class="btn" data-xlsxobra>Excel de la obra</button>${ci.it.some(x => x.k === "revision" && !x.ok) && !ro ? `<button class="btn" data-revanual>Agendar revisión anual</button>` : ""}${o.estado === "Terminada" && tel && !ro ? `<a class="btn" data-resena href="https://wa.me/${tel}?text=${encodeURIComponent(resena)}" target="_blank" rel="noopener">${o.resenaPedida ? "Volver a pedir reseña" : "Pedir reseña en Google"}</a>` : ""}</div>
  ${ag.length ? `<div class="sec">Agenda de la obra</div><div class="list">${ag.map(a => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc(fdate(a.fecha))}${a.hora ? ", " + esc(a.hora) : ""}${a.hecho ? ", hecha" : ""}</div></div></a>`).join("")}</div>` : ""}
  ${o.notas ? `<details class="notas card pad"><summary>Notas</summary><p>${esc(o.notas)}</p></details>` : ""}`;

  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  const ub = root.querySelector("[data-unlock]"); if (ub) ub.onclick = () => abrirPin(ctx);
  root.querySelectorAll("[data-previsto]").forEach(b => b.onclick = () => formPrevisto(ctx, o));
  const A = { gasto: () => formGasto(ctx, { obraId: o.id }), mo: () => formManoObra(ctx, o), cobro: () => formCobro(ctx, { obraId: o.id, estado: "Pendiente" }), adicional: () => formAdicional(ctx, o, adicional), bitacora: () => formBitacora(ctx, o), foto: () => formFoto(ctx, o) };
  root.querySelectorAll("[data-add]").forEach(b => b.onclick = () => A[b.dataset.add]());
  enlazarPedidos(root, ctx, o);
  root.querySelectorAll("[data-cie]").forEach(cb => cb.onchange = () => { const c = { ...(o.cierre || {}) }; if (cb.checked) c[cb.dataset.cie] = ctx.today; else delete c[cb.dataset.cie]; ctx.store.set("obras", o.id, { cierre: c }).catch(nog); });
  const abrir = (sel, fn) => root.querySelectorAll(sel).forEach(r => { const go = e => { if (e.target.closest("a,button")) return; fn(r); }; r.onclick = go; r.onkeydown = e => { if (e.key === "Enter") go(e); }; });
  abrir("[data-cobrorow]", r => { const c = ctx.store.byId("cobros", r.dataset.cobrorow); if (c) hojaCobro(ctx, c); });
  abrir("[data-gastorow]", r => { const g = ctx.store.byId("gastos", r.dataset.gastorow); if (g && !ro) editar(ctx, "gastos", g); });
  abrir("[data-gastoprev]", r => { const g = ctx.store.byId("gastos", r.dataset.gastoprev); if (g && !ro) formConfirmar(ctx, g); });
  const on = (sel, fn) => { const b = root.querySelector(sel); if (b) b.onclick = fn; };
  on("[data-editarobra]", () => editar(ctx, "obras", o, { despuesEliminar: () => ctx.go("#obras") }));
  on("[data-agendar]", () => agendar(ctx, o));
  on("[data-mesprev]", () => formMesPrevisto(ctx, "obras", o));
  on("[data-iniciar]", () => { const pt = iniciarObra(o, ctx.today); if (pt) cambiar(ctx, "obras", o.id, pt, "Obra en curso desde el " + fdate(pt.inicio || o.inicio)).catch(nog); });
  on("[data-terminar]", () => {
    /* mejora D: se pide la fecha de entrega (no se propone); desde ahí corre la garantía y queda la revisión anual pendiente */
    const meses = mesesGarantia(o, ctx.raw || S);
    openForm(ctx, { titulo: `Terminar «${o.nombre || "la obra"}»`, guardar: "Terminar obra",
      extra: `<p class="meta" style="margin-top:8px">Quedará como Terminada, con avance 100 %, garantía de ${meses} meses desde la entrega y la «Revisión preventiva anual» agendada a 12 meses. Si queda saldo sin registrar, se crea el cobro pendiente «Saldo final».</p>`,
      fields: [{ k: "fecha", l: "Fecha de entrega", t: "date", req: 1 }],
      onSave: async out => {
        const t = terminarObra(M, o, out.fecha); if (!t) return "La obra ya está terminada";
        t.patch.termino = out.fecha;
        await ctx.store.set("obras", o.id, t.patch);
        if (t.cobro) await ctx.store.add("cobros", t.cobro);
        await aplicar(ctx, efectosObra(ctx.S, o.id, { ...o, ...t.patch }, ctx.today, { terminada: true }));
        setTimeout(() => ctx.toast("Obra terminada. Envía el acta y la garantía, y pide la reseña en Google."), 60);
      } });
  });
  const av = root.querySelector("[data-avance]");
  if (av) { av.oninput = () => { root.querySelector("[data-avancetxt]").textContent = av.value + " %"; }; av.onchange = () => ctx.store.set("obras", o.id, { avance: +av.value }).catch(nog); }
  const xo = root.querySelector("[data-xlsxobra]"); if (xo) xo.onclick = () => { if (ctx.privado) return avisoOcultos(ctx); docs(ctx).exportXlsx(o.id); };
  root.querySelectorAll("[data-acta]").forEach(b => b.onclick = () => { try { docs(ctx).actaPDF(o, b.dataset.acta); } catch (e) { ctx.toast("No se pudo crear el PDF"); } });
  const rv = root.querySelector("[data-revanual]"); if (rv) rv.onclick = () => formActividad(ctx, { tipo: "Revisión de obra", titulo: `Revisión anual, ${o.nombre || ""}`.trim(), obraId: o.id, clienteId: o.clienteId || null, direccion: [o.direccion, o.comuna].filter(Boolean).join(", ") || null });
  const rs = root.querySelector("[data-resena]"); if (rs) rs.addEventListener("click", () => setTimeout(() => ctx.store.set("obras", o.id, { resenaPedida: ctx.today }).catch(nog), 300));
  root.querySelectorAll("img[data-src]").forEach(im => ctx.store.img(im.dataset.src).then(u => { if (u) im.src = u; }));
  root.querySelectorAll("[data-verfoto]").forEach(a => a.onclick = e => { e.preventDefault(); ctx.store.img(a.dataset.verfoto).then(u => ctx.openSheet(u ? `<img class="fullimg" src="${u}" alt="Boleta">` : `<p class="meta">No se pudo cargar la imagen.</p>`)); });
}

export function vObras(root, ctx, sub) {
  const [a, b] = String(sub || "").split("/");
  if (a === "f") return lista(root, ctx, b || "activas");
  const o = a && (ctx.S.obras || []).find(x => x.id === a);
  if (o) return ficha(root, ctx, o);
  lista(root, ctx, "activas");
}
