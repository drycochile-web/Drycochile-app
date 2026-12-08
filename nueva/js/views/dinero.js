/* Dinero: Mis números, cobros, gastos, fijos, caja y contabilidad. Todas las cifras salen del motor (reglas de la app actual). */
import { esc, fdate, money } from "../util.js";
import { renta, comisionFlow, pagoFijo, MESES_DINERO } from "../calc/dinero.js";
import { OCULTO } from "../priv.js";
import { abrirPin } from "./pin.js";
import { formGasto, formCobro, openForm } from "./forms.js";

const TABS = [["resumen", "Mis números"], ["cobros", "Cobros"], ["gastos", "Gastos"], ["fijos", "Fijos"], ["caja", "Caja"], ["conta", "Contabilidad"]];
const pct = x => Math.round((+x || 0) * 100) + " %";
function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 9) d = "56" + d; if (d.length === 8) d = "569" + d; return d; }

function cabecera(ctx, tab, m, conMes) {
  const meses = MESES_DINERO(ctx.S, ctx.today);
  return `<div class="pagehead"><h1>Dinero</h1></div>
  <div class="chips tabs" role="tablist">${TABS.map(([k, n]) => `<button class="chip${k === tab ? " on" : ""}" role="tab" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join("")}</div>
  ${conMes ? `<div class="mesbar"><label for="selmes">Mes</label><select id="selmes" data-mes>${meses.map(x => `<option value="${x}"${x === m ? " selected" : ""}>${esc(ctx.motor.mesLabel(x, true))}</option>`).join("")}</select></div>` : ""}
  ${ctx.privado ? `<div class="ledger"><button class="row unlock" data-unlock><span>Montos ocultos</span><b>Ver con PIN privado</b></button></div>` : ""}`;
}
const fila = (lbl, k, v, m, extra = "", cls = "") => `<div class="row${cls}"><span>${esc(lbl)}${extra}</span><b class="num" data-k="${k}">${m(v)}</b></div>`;

function resumen(ctx, m, $m) {
  const M = ctx.motor, r = M.misMes(m), R = renta(M, m), k = r.k || {};
  return `<div class="ledger">
    ${fila("Ventas del mes (neto)", "ventas", r.ventas, $m, "", " main")}
    ${fila("Costos directos de obras", "cd", r.cd, $m)}
    ${fila("Gastos generales", "cg", r.cg, $m)}
    ${fila("Margen bruto", "mb", r.mb, $m, ctx.privado ? "" : `, ${pct(r.mbp)}`)}
    <div class="row"><span>Ganancia del mes${ctx.privado ? "" : `, ${pct(r.ganp)}`}</span><b class="num" data-k="gan" style="color:var(${ctx.privado ? "--muted" : r.gan >= 0 ? "--ok" : "--bad"})">${$m(r.gan)}</b></div>
  </div>
  <div class="sec">Resultado por obra</div><div class="list">${(r.OB || []).length ? r.OB.map(o => `<a class="item linkrow" data-obrames="${esc(o.id)}" href="#obras/${esc(o.id)}"><div class="body"><div class="t">${esc(o.nombre)}</div><div class="d">Venta ${$m(o.venta)}, costo ${$m(o.costo)}</div></div><b class="act num" style="color:var(${ctx.privado ? "--muted" : o.gan >= 0 ? "--ok" : "--bad"})">${$m(o.gan)}</b></a>`).join("") : `<div class="item"><div class="body"><div class="d">Sin obras con movimientos este mes.</div></div></div>`}</div>
  <div class="sec">Impuesto a la renta, Pro Pyme General</div>
  <div class="ledger">
    ${fila(`Impuesto estimado del mes (${String(R.rt).replace(".", ",")} %)`, "impM", R.impM, $m)}
    ${fila("Ganancia después de impuesto", "despues", R.despues, $m)}
    ${fila(`Resultado acumulado ${m.slice(0, 4)}`, "acc", R.acc, $m)}
    ${fila("Impuesto anual estimado (F22 de abril)", "impY", R.impY, $m)}
    ${fila("PPM pagados o por pagar en el año", "ppmY", R.ppmY, $m)}
    <div class="row main"><span>${R.saldo >= 0 ? "Saldo estimado a pagar en abril" : "Saldo estimado a devolver en abril"}</span><b class="num" data-k="saldoF22">${$m(Math.abs(R.saldo))}</b></div>
  </div>
  <p class="hint">Es una estimación sobre el resultado de la app; la base real la ajusta tu contador.</p>
  <div class="sec">IVA del mes</div>
  <div class="ledger">${fila("IVA cobrado en tus ventas", "ivadeb", k.deb, $m)}${fila("IVA de tus compras", "ivacred", k.cred, $m)}${fila("Total a pagar en el F29", "ivaf29", k.f29, $m, "", " main")}</div>`;
}

function cobros(ctx, $m) {
  const S = ctx.S, M = ctx.motor, ro = ctx.ro, T = M.cobTramos(), F = M.flowPend();
  const wa = x => {
    const o = (S.obras || []).find(z => z.id === x.id), cb = (S.cobros || []).find(z => z.id === x.id);
    const cl = (S.clientes || []).find(z => z.id === (o ? o.clienteId : cb && cb.clienteId)) || {}, tel = telWa(cl.telefono); if (!tel) return "";
    const who = String(cl.contacto || cl.nombre || "").split(/\s+/)[0];
    const txt = "Hola" + (who ? " " + who : "") + ", ¿cómo estás? Te escribe Nicolás Vergara de Drycochile. Te recuerdo el saldo pendiente de " + money(x.exig || x.monto) + " por " + String(x.quien || "").split(" · ")[0] + ". Te dejo los datos para la transferencia en la factura; si ya lo pagaste, avísame para registrarlo. ¡Gracias!";
    return "https://wa.me/" + tel + "?text=" + encodeURIComponent(txt);
  };
  const pend = M.porCobrarRes().filter(x => !(x.exig > 0));
  return `${ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo="cobro">+ Cobro</button></div>`}
  ${F.length ? `<div class="sec">Comisiones de Flow por registrar</div><div class="list">${F.map(x => `<div class="item" data-flow="${esc(x.id)}"><div class="body"><div class="t">Cobro con Flow de ${$m(x.monto)}</div><div class="d">${esc(fdate(x.fecha))}, comisión estimada al ${String(M.flowRate()).replace(".", ",")} % + IVA</div></div>${ro ? "" : `<span class="act acts2"><button class="btn btn-pri" data-flowcom="${esc(x.id)}">Registrar</button><button class="btn" data-flowno="${esc(x.id)}">No aplica</button></span>`}</div>`).join("")}</div>` : ""}
  ${T.map(([lbl, L], i) => `<div class="sec" data-tramo="${i}">${esc(lbl)} <span class="mini">${L.length}</span></div><div class="list">${L.length ? L.map(x => { const u = !ro && i ? wa(x) : ""; return `<div class="item"><div class="mark" style="background:var(${i === 0 ? "--ok" : i === 1 ? "--warn" : "--bad"})"></div><div class="body"><div class="t">${esc(x.quien)}</div><div class="d">${esc(x.det || "")}${x.dias ? `, ${x.dias} días` : ""}</div></div><div class="act" style="text-align:right"><b class="num">${$m(x.exig)}</b>${u ? `<br><a class="link" href="${esc(u)}" target="_blank" rel="noopener">Recordar</a>` : ""}</div></div>`; }).join("") : `<div class="item"><div class="body"><div class="d">Nada en este tramo.</div></div></div>`}</div>`).join("")}
  ${pend.length ? `<div class="sec">Por cobrar más adelante</div><div class="list">${pend.map(x => `<div class="item"><div class="body"><div class="t">${esc(x.quien)}</div><div class="d">${esc(x.det || "")}</div></div><b class="act num">${$m(x.monto)}</b></div>`).join("")}</div>` : ""}`;
}

function gastos(ctx, m, $m) {
  const S = ctx.S, M = ctx.motor, L = (S.gastos || []).filter(g => String(g.fecha || "").startsWith(m)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const pr = (S.gastos || []).filter(g => g.porRecibir === "Sí");
  const tot = L.reduce((s, g) => s + (M.gastoNum(g).total || 0), 0);
  const ob = id => ((S.obras || []).find(o => o.id === id) || {}).nombre;
  return `<div data-vista="gastos">${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo="gasto">+ Gasto</button></div>`}
  <div class="ledger"><div class="row main"><span>Total del mes, ${L.length} ${L.length === 1 ? "documento" : "documentos"}</span><b class="num" data-k="totgastos">${$m(tot)}</b></div></div>
  ${pr.length ? `<div class="sec">Facturas por recibir <span class="mini">${pr.length}</span></div><div class="list">${pr.map(g => `<div class="item"><div class="mark warn"></div><div class="body"><div class="t">${esc(g.proveedor || g.categoria)}</div><div class="d">${esc([fdate(g.fecha), g.descripcion].filter(Boolean).join(", ").slice(0, 120))}</div></div><b class="act num">${$m(M.gastoNum(g).total)}</b></div>`).join("")}</div>` : ""}
  <div class="sec">Documentos del mes</div><div class="list">${L.length ? L.map(g => `<div class="item" data-gastorow="${esc(g.id)}"><div class="body"><div class="t">${esc(g.proveedor || g.categoria || "Gasto")}</div><div class="d">${esc([fdate(g.fecha), g.categoria, g.documento, ob(g.obraId)].filter(Boolean).join(", "))}${g.foto ? ` <a class="link" href="#" data-verfoto="${esc(g.foto)}">Ver boleta</a>` : ""}</div></div><b class="act num">${$m(M.gastoNum(g).total)}</b></div>`).join("") : `<div class="item"><div class="body"><div class="d">Sin gastos en este mes.</div></div></div>`}</div></div>`;
}

function fijos(ctx, $m) {
  const S = ctx.S, M = ctx.motor, m = ctx.today.slice(0, 7);
  const L = (S.fijos || []).slice().sort((a, b) => ((+a.orden || 999) - (+b.orden || 999)) || String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
  const est = M.fijosEst(m), pend = est.reduce((s, x) => s + x.total, 0);
  return `<div data-vista="fijos">${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo="fijo">+ Gasto fijo</button></div>`}
  <div class="ledger"><div class="row main"><span>Pendiente de registrar este mes</span><b class="num" data-k="fijospend">${$m(pend)}</b></div></div>
  <div class="list">${L.length ? L.map(f => {
    const pagado = M.fijoGastos(f, m).length > 0, aplica = M.fijoAplica(f, m), mensual = M.fijoNum(f, m).total;
    const est = !(+f.monto > 0) ? ["warn", "Falta el monto"] : f.activo === "No" ? ["", "Inactivo"] : pagado ? ["ok", M.fijoAnual(f) ? "Pagado en el año" : "Pagado este mes"] : aplica ? ["warn", "Pendiente"] : ["", "No aplica este mes"];
    return `<div class="item" data-fijo="${esc(f.id)}"><div class="body"><div class="t">${esc(f.nombre || "Gasto fijo")}</div><div class="d">${esc([f.frecuencia === "Anual" ? "Anual" : "Mensual", f.categoria, f.documento].filter(Boolean).join(", "))}${M.fijoAnual(f) ? `, ${$m(mensual)} al mes` : ""}</div><div class="d" style="margin-top:4px"><span class="pill ${est[0]}">${est[1]}</span></div></div><div class="act" style="text-align:right"><b class="num">${$m(+f.monto || 0)}</b>${!pagado && aplica && !ctx.ro ? `<br><button class="btn" data-pagar="${esc(f.id)}">Registrar pago</button>` : ""}</div></div>`;
  }).join("") : `<div class="item"><div class="body"><div class="d">Sin gastos fijos registrados.</div></div></div>`}</div></div>`;
}

function caja(ctx, $m) {
  const P = ctx.motor.proyCaja(), dias = [30, 60, 90];
  return `<div class="ledger"><div class="row main"><span>Caja disponible hoy</span><b class="num" data-k="caja">${$m(P.caja)}</b></div></div>
  ${(P.B || []).map((b, i) => `<div class="sec">Próximos ${dias[i] || (i + 1) * 30} días</div><div class="ledger" data-tramocaja="${i}">${fila("Entradas esperadas", "ent", b.ent, $m)}${fila("Salidas esperadas", "sal", b.sal, $m)}<div class="row main"><span>Caja al final</span><b class="num" data-k="fin" style="color:var(${ctx.privado ? "--muted" : b.fin >= 0 ? "--ok" : "--bad"})">${$m(b.fin)}</b></div></div>
    ${(b.L || []).length ? `<details class="card pad detalle"><summary>Ver ${b.L.length} movimientos</summary><div class="list flat">${b.L.map(x => `<div class="item"><div class="mark" style="background:var(${x.tipo === "ent" ? "--ok" : "--bad"})"></div><div class="body"><div class="t">${esc(String(x.q).split(" · ")[0])}</div><div class="d">${esc(fdate(x.f))}</div></div><b class="act num">${x.tipo === "ent" ? "" : "−"}${$m(x.m)}</b></div>`).join("")}</div></details>` : ""}`).join("")}
  <p class="hint">Considera cobros pendientes, facturas por pagar, gastos fijos e impuestos del F29. Las fechas son las registradas en cada documento.</p>`;
}

function conta(ctx, m, $m) {
  const k = ctx.motor.contaMes(m);
  return `<div class="ledger">
    ${fila(`Ventas del mes (neto), ${k.V.length} documentos`, "vneto", k.ventasNeto, $m)}
    ${fila(`Compras y gastos (neto), ${k.C.length} documentos`, "cneto", k.compNeto, $m)}
  </div>
  <div class="sec">F29 de ${esc(ctx.motor.mesLabel(m, true))}</div>
  <div class="ledger">
    ${fila("IVA cobrado en tus ventas (débito)", "deb", k.deb, $m)}
    ${fila("IVA de tus compras (crédito)", "cred", k.cred, $m)}
    ${k.rem ? fila("Remanente de meses anteriores", "rem", k.rem, $m) : ""}
    ${k.aj ? fila("Ajuste para cuadrar con el SII", "aj", Math.abs(k.aj.monto), $m) : ""}
    ${fila("IVA a pagar", "ivaPagar", k.ivaPagar, $m)}
    ${k.ret ? fila("Retenciones de boletas de honorarios", "ret", k.ret, $m) : ""}
    ${fila(`PPM (${String(k.ppmR).replace(".", ",")} % de las ventas)`, "ppm", k.ppm, $m)}
    <div class="row main"><span>Total a pagar en el F29</span><b class="num" data-k="f29">${$m(k.f29)}</b></div>
    ${k.remSig ? fila("Remanente para el mes siguiente", "remSig", k.remSig, $m) : ""}
  </div>
  ${k.dec ? `<div class="okbox" style="margin:12px 16px"><span>F29 presentado en el SII el ${esc(fdate(k.dec.fecha))}.</span></div>` : ""}
  <p class="hint">Registrar el F29 presentado y cuadrar con el Registro de Compras y Ventas del SII llega en la etapa del SII.</p>`;
}

function formFijo(ctx) {
  openForm(ctx, {
    titulo: "Nuevo gasto fijo", values: {}, fields: [
      { k: "nombre", l: "Nombre", t: "text", req: 1, full: 1, hint: "Ej: Arriendo oficina, Hostinger, contador" },
      { k: "monto", l: "Monto", t: "money", req: 1, hint: "Con IVA si tiene factura o boleta" },
      { k: "frecuencia", l: "Frecuencia", t: "select", o: ["Mensual", "Anual"], d: "Mensual" },
      { k: "documento", l: "Documento", t: "select", o: ["Factura", "Boleta", "Boleta de honorarios", "Sin documento"], d: "Factura" },
      { k: "categoria", l: "Categoría", t: "select", o: ["Administración", "Publicidad", "Transporte y combustible", "Herramientas y equipos", "Otros"], d: "Administración" },
      { k: "proveedor", l: "Proveedor", t: "text" },
    ],
    onSave: async out => { if (!(out.monto > 0)) return "El monto debe ser mayor que cero"; await ctx.store.add("fijos", { ...out, activo: "Sí" }); },
  });
}

export function vDinero(root, ctx, sub) {
  const [t, mm] = String(sub || "").split("/");
  const tab = TABS.some(([k]) => k === t) ? t : "resumen", m = /^\d{4}-\d{2}$/.test(mm || "") ? mm : ctx.today.slice(0, 7);
  const $m = n => ctx.privado ? OCULTO : money(n), conMes = ["resumen", "gastos", "conta"].includes(tab);
  const cuerpo = { resumen: () => resumen(ctx, m, $m), cobros: () => cobros(ctx, $m), gastos: () => gastos(ctx, m, $m), fijos: () => fijos(ctx, $m), caja: () => caja(ctx, $m), conta: () => conta(ctx, m, $m) }[tab]();
  root.innerHTML = cabecera(ctx, tab, m, conMes) + `<div data-dtab="${tab}">${cuerpo}</div>`;
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => ctx.go(`#dinero/${b.dataset.tab}${["resumen", "gastos", "conta"].includes(b.dataset.tab) ? "/" + m : ""}`));
  const sm = root.querySelector("[data-mes]"); if (sm) sm.onchange = () => ctx.go(`#dinero/${tab}/${sm.value}`);
  const ub = root.querySelector("[data-unlock]"); if (ub) ub.onclick = () => abrirPin(ctx);
  root.querySelectorAll("[data-nuevo]").forEach(b => b.onclick = () => ({ cobro: () => formCobro(ctx), gasto: () => formGasto(ctx), fijo: () => formFijo(ctx) })[b.dataset.nuevo]());
  root.querySelectorAll("[data-flowcom]").forEach(b => b.onclick = () => { const c = ctx.store.byId("cobros", b.dataset.flowcom); if (c) ctx.store.add("gastos", comisionFlow(ctx.motor, c, ctx.today)).then(() => ctx.toast("Comisión registrada como factura por recibir")).catch(nog); });
  root.querySelectorAll("[data-flowno]").forEach(b => b.onclick = () => ctx.store.set("cobros", b.dataset.flowno, { sinComision: true }).catch(nog));
  root.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => {
    const f = ctx.store.byId("fijos", b.dataset.pagar); if (!f) return;
    const g = pagoFijo(ctx.motor, f, ctx.today.slice(0, 7), ctx.today);
    formGasto(ctx, g, true);
  });
  root.querySelectorAll("[data-verfoto]").forEach(a => a.onclick = e => { e.preventDefault(); ctx.store.img(a.dataset.verfoto).then(u => ctx.openSheet(u ? `<img class="fullimg" src="${u}" alt="Boleta">` : `<p class="meta">No se pudo cargar la imagen.</p>`)); });
}
