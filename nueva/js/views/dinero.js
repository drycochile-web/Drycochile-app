/* Dinero: Mis números, cobros, gastos, fijos, caja y contabilidad. Todas las cifras salen del motor (reglas de la app actual). */
import { addDays, esc, fdate, money } from "../util.js";
import { renta, comisionFlow, pagoFijo, MESES_DINERO, proximosCobros, totalPorCobrar } from "../calc/dinero.js";
import { parseRCV, cuadrar, gastoDesdeSII } from "../calc/sii.js";
import { OCULTO } from "../priv.js";
import { abrirPin, avisoOcultos } from "./pin.js";
import { docs } from "./cotizador.js";
import { editar, hojaCobro } from "./registros.js";
import { formGasto, formCobro, openForm, parseMoney } from "./forms.js";
import { esAnulado, esPrevisto } from "../calc/estados.js";
import { filasPrevistos, filasAnulados, formConfirmar } from "./estados.js";

const TABS = [["resumen", "Mis números"], ["cobros", "Cobros"], ["gastos", "Gastos"], ["fijos", "Fijos"], ["caja", "Caja"], ["conta", "Contabilidad"]];
const pct = x => Math.round((+x || 0) * 100) + " %";
function telWa(t) { let d = String(t || "").replace(/\D/g, ""); if (d.length === 9) d = "56" + d; if (d.length === 8) d = "569" + d; return d; }

function cabecera(ctx, tab, m, conMes) {
  const meses = MESES_DINERO(ctx.S, ctx.today);
  return `<div class="pagehead"><h1>Dinero</h1></div>
  <div class="chips tabs" role="tablist">${TABS.map(([k, n]) => `<button class="chip${k === tab ? " on" : ""}" role="tab" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join("")}</div>
  ${conMes ? `<div class="mesbar"><label for="selmes">Mes</label><select id="selmes" data-mes>${meses.map(x => `<option value="${x}"${x === m ? " selected" : ""}>${esc(ctx.motor.mesLabel(x, true))}</option>`).join("")}</select></div>` : ""}
  ${ctx.privado ? `<div class="ledger"><button class="row unlock" data-unlock><span>Montos ocultos</span><b>Mostrar</b></button></div>` : ""}`;
}
const fila = (lbl, k, v, m, extra = "", cls = "") => `<div class="row${cls}"><span>${esc(lbl)}${extra}</span><b class="num" data-k="${k}">${m(v)}</b></div>`;
/* fila que se toca para ver de qué se compone el monto */
const filaD = (lbl, k, v, m, cls = "") => `<div class="row tocable${cls}" role="button" tabindex="0" data-desglose="${k}" aria-label="${esc(lbl)}: ver detalle"><span>${esc(lbl)} <i class="ver">›</i></span><b class="num" data-k="${k}">${m(v)}</b></div>`;

/* filas de una hoja de detalle: x.sub abre otro detalle, x.reg abre el registro, x.ir va a una pantalla; x.neg resta */
const filasHoja = L => L.map(x => `<div class="row"${x.sub || x.reg || x.ir ? ` role="button" tabindex="0"${x.sub ? ` data-dsub="${esc(x.sub)}"` : ""}${x.reg ? ` data-dreg="${esc(x.reg[0] + "/" + x.reg[1])}"` : ""}${x.ir ? ` data-dir="${esc(x.ir)}"` : ""}` : ""}><span>${esc(x.t || "")}${x.sub || x.reg || x.ir ? ' <i class="ver">›</i>' : ""}<small style="text-align:left">${esc(x.d || "")}</small></span><b class="num" data-dmonto${x.neg ? ' data-neg' : ""}${x.col ? ` style="color:var(${x.col})"` : ""}>${x.neg ? "−" : ""}${money(x.n)}</b></div>`).join("");
/* abre un registro desde una hoja de detalle: cobros y gastos se pueden corregir ahí mismo */
function abrirReg(ctx, c, id) {
  const r = ctx.store.byId(c, id); if (!r) return;
  if (c === "cobros") return hojaCobro(ctx, r);
  if (c === "gastos" && !ctx.ro) return editar(ctx, "gastos", r);
  if (c === "obras") return ctx.go("#obras/" + id);
  if (c === "gastos") return ctx.go("#dinero/gastos/" + String(r.fecha || "").slice(0, 7));
  ctx.go("#dinero/caja");
}
function hoja(ctx, titulo, nota, cuerpo, total, reabrir) {
  ctx.openSheet(`<div data-desglosehoja><h3>${esc(titulo)}</h3><p class="meta">${esc(nota)}</p>${cuerpo}
    <div class="ledger" style="margin:12px 0"><div class="row main"><span>Total</span><b class="num" data-dtotal>${total < 0 ? "−" : ""}${money(Math.abs(total))}</b></div></div></div>`, (sh, close) => {
    const tap = (sel, fn) => sh.querySelectorAll(sel).forEach(rw => { rw.onclick = () => fn(rw); rw.onkeydown = e => { if (e.key === "Enter") fn(rw); }; });
    tap("[data-dir]", rw => { close(); ctx.go(rw.dataset.dir); });
    tap("[data-dsub]", rw => { close(); reabrir(rw.dataset.dsub); });
    tap("[data-dreg]", rw => { const [c, id] = rw.dataset.dreg.split("/"); close(); abrirReg(ctx, c, id); });
  });
}
const lista = L => `<div class="ledger" style="margin:12px 0">${L.length ? filasHoja(L) : `<div class="row"><span>No hay movimientos.</span></div>`}</div>`;

/** Detalle de cada monto de Mis números (las mismas partidas que suma el motor). */
function desglose(ctx, m, k) {
  if (ctx.privado) return avisoOcultos(ctx);
  const r = ctx.motor.misMes(m), mes = ctx.motor.mesLabel(m, true), re = kk => desglose(ctx, m, kk);
  const T = { ventas: ["Ventas del mes (neto)", r.ventas, "Pagos recibidos en el mes, sin IVA: anticipos y saldos de obras (terminadas o no, con o sin factura), visitas y otros cobros."],
    cd: ["Costos directos de obras", r.cd, "Gastos de obras pagados en el mes, sin IVA."],
    cg: ["Gastos generales", r.cg, "Gastos que no son de una obra (visitas, administración, fijos), sin IVA."],
    mb: ["Margen bruto", r.mb, "Ventas del mes menos los costos directos de obras. Toca cada línea para ver sus movimientos."],
    gan: ["Ganancia del mes", r.gan, "Ventas del mes menos costos directos y gastos generales. Toca cada línea para ver sus movimientos."],
    ag: ["Gastos agendados aún no pagados", r.cdAgendado || 0, "Gastos de obras con fecha posterior a hoy, sin IVA. Cuentan el día que se pagan."] }[k];
  let L = [];
  if (k === "ventas") L = (r.V || []).map(x => ({ t: x.quien, d: [x.det, x.doc, fdate(x.fecha)].filter(Boolean).join(", "), n: x.neto, reg: x.c === "cobros" ? ["cobros", x.id] : null, ir: x.c === "obras" ? "#obras/" + x.id : "" }));
  if (k === "cd") L = (r.OB || []).filter(o => o.costo).map(o => ({ t: o.nombre, d: `${(o.G || []).length} ${(o.G || []).length === 1 ? "gasto" : "gastos"}`, n: o.costo, ir: "#obras/" + o.id }));
  if (k === "cg") L = [...(r.gen || []).map(g => ({ t: g.quien, d: [g.det, fdate(g.fecha)].filter(Boolean).join(", "), n: g.neto, reg: g.id ? ["gastos", g.id] : null })), ...(r.fe || []).map(f => ({ t: f.quien || f.nombre || f.desc || "Gasto fijo", d: "Gasto fijo estimado del mes", n: f.neto, ir: "#dinero/fijos" }))];
  if (k === "mb" || k === "gan") L = [{ t: "Ventas del mes (neto)", n: r.ventas, sub: "ventas" }, { t: "Costos directos de obras", n: r.cd, neg: 1, sub: "cd" }, ...(k === "gan" ? [{ t: "Gastos generales", n: r.cg, neg: 1, sub: "cg" }] : [])];
  if (k === "ag") L = (r.agendados || []).map(g => ({ t: g.proveedor || g.categoria || "Gasto", d: [g.categoria, ((ctx.S.obras || []).find(o => o.id === g.obraId) || {}).nombre, fdate(g.fecha)].filter(Boolean).join(", "), n: ctx.motor.gastoNum(g).neto, reg: ["gastos", g.id] }));
  hoja(ctx, T[0], `${mes}. ${T[2]}`, lista(L), T[1], re);
}

/** Detalle de la caja: de qué movimientos sale la caja de hoy y cada tramo de la proyección. */
function desgloseCaja(ctx, k) {
  if (ctx.privado) return avisoOcultos(ctx);
  const M = ctx.motor, P = M.proyCaja(), re = kk => desgloseCaja(ctx, kk), dias = [30, 60, 90];
  const fila1 = x => ({ t: String(x.q || "").replace(" · ", ": "), d: [x.d, fdate(x.f)].filter(Boolean).join(", "), n: x.m, neg: x.tipo === "sal", col: x.tipo === "ent" ? "--ok" : "--bad", reg: x.o || (x.c ? [x.c, x.id] : null) });
  if (k === "hoy") {
    const G = new Map(); for (const x of P.movs || []) { const mm = x.f.slice(0, 7); if (!G.has(mm)) G.set(mm, []); G.get(mm).push(x); }
    const cuerpo = [...G].map(([mm, L], i) => { const sal = L.reduce((s, x) => s + (x.tipo === "ent" ? x.m : -x.m), 0);
      return `<details class="card pad detalle" data-cajames="${mm}"${i === 0 ? " open" : ""}><summary>${esc(M.mesLabel(mm, true))}: ${sal < 0 ? "−" : "+"}${money(Math.abs(sal))}, ${L.length} ${L.length === 1 ? "movimiento" : "movimientos"}</summary>${lista(L.map(fila1))}</details>`; }).join("");
    return hoja(ctx, "Caja disponible hoy", "Todo lo que ya entró y salió de la caja hasta hoy: cobros y ventas pagados, gastos con fecha hasta hoy, retiros, aportes y pagos de F29. Los gastos con fecha futura no cuentan hasta su día.", cuerpo || lista([]), P.caja, re);
  }
  const [tipo, si] = k.split("-"), i = +si, b = (P.B || [])[i]; if (!b) return;
  const lbl = `próximos ${dias[i] || (i + 1) * 30} días`;
  if (tipo === "fin") {
    const L = [{ t: "Caja disponible hoy", n: Math.abs(P.caja), neg: P.caja < 0, sub: "hoy" }];
    P.B.slice(0, i + 1).forEach((x, j) => { L.push({ t: `Entradas esperadas, ${j ? "días " + x.r[0] + " a " + x.r[1] : "próximos 30 días"}`, n: x.ent, sub: "ent-" + j }); L.push({ t: `Salidas esperadas, ${j ? "días " + x.r[0] + " a " + x.r[1] : "próximos 30 días"}`, n: x.sal, neg: 1, sub: "sal-" + j }); });
    return hoja(ctx, `Caja al final, ${lbl}`, "Caja de hoy más lo que se espera que entre y menos lo que se espera que salga. Toca cada línea para ver sus movimientos.", lista(L), b.fin, re);
  }
  const L = b.L.filter(x => x.tipo === tipo).map(fila1);
  hoja(ctx, `${tipo === "ent" ? "Entradas" : "Salidas"} esperadas, ${b.r[0] ? "días " + b.r[0] + " a " + b.r[1] : "próximos 30 días"}`, tipo === "ent" ? "Cobros pendientes según su fecha esperada: anticipos al inicio de la obra, saldos al término." : "Gastos agendados, gastos fijos, F29 y lo que falta gastar del costo previsto de cada obra (materiales con IVA).", lista(L), tipo === "ent" ? b.ent : -b.sal, re);
}

function resumen(ctx, m, $m) {
  const M = ctx.motor, r = M.misMes(m), R = renta(M, m), k = r.k || {};
  return `<div class="ledger">
    ${filaD("Ventas del mes (neto)", "ventas", r.ventas, $m, " main")}
    ${filaD("Costos directos de obras", "cd", r.cd, $m)}
    ${filaD("Gastos generales", "cg", r.cg, $m)}
    ${filaD("Margen bruto" + (ctx.privado ? "" : `, ${pct(r.mbp)}`), "mb", r.mb, $m)}
    <div class="row tocable" role="button" tabindex="0" data-desglose="gan" aria-label="Ganancia del mes: ver detalle"><span>Ganancia del mes${ctx.privado ? "" : `, ${pct(r.ganp)}`} <i class="ver">›</i></span><b class="num" data-k="gan" style="color:var(${ctx.privado ? "--muted" : r.gan >= 0 ? "--ok" : "--bad"})">${$m(r.gan)}</b></div>
  </div>
  ${r.cdAgendado ? `<div class="ledger" data-agendados style="margin-top:8px">${filaD("Gastos agendados aún no pagados", "ag", r.cdAgendado, $m)}</div><p class="hint" style="margin-top:4px">Cuentan el día que se pagan.</p>` : ""}
  <div class="sec">Resultado por obra</div><div class="list">${(r.OB || []).length ? r.OB.map(o => `<a class="item linkrow" data-obrames="${esc(o.id)}" href="#obras/${esc(o.id)}"><div class="body"><div class="t">${esc(o.nombre)}</div><div class="d">Venta ${$m(o.venta)}, costo ${$m(o.costo)}</div></div><b class="act num" style="color:var(${ctx.privado ? "--muted" : o.gan >= 0 ? "--ok" : "--bad"})">${$m(o.gan)}</b></a>`).join("") : `<div class="item"><div class="body"><div class="d">Sin obras con movimientos este mes.</div></div></div>`}</div>
  <div class="sec">Impuesto a la renta, Pro Pyme General</div>
  <div class="ledger">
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
  const prox = proximosCobros(M, ctx.today), Q = totalPorCobrar(M, ctx.today), en30 = addDays(ctx.today, 30);
  const cuando = x => x.cuando === "fecha" ? "se espera el " + fdate(x.f) : x.cuando === "inicio" ? "al inicio de la obra, " + fdate(x.f) : x.cuando === "termino" ? "al término de la obra, " + fdate(x.f) : x.cuando === "mes" ? "previsto para " + M.mesLabel(x.mes, true) : "sin fecha";
  const viejos = T.slice(1).some(([, L]) => L.length);
  return `${ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo="cobro">+ Cobro</button></div>`}
  <div class="ledger" data-porcobrar>${fila("Te deben ahora", "ahora", Q.ahora, $m, "", " main")}${fila("Con fecha en 30 días", "d30", Q.d30, $m)}${fila("Total por cobrar", "totalpc", Q.total, $m)}</div>
  ${F.length ? `<div class="sec">Comisiones de Flow por registrar</div><div class="list">${F.map(x => `<div class="item" data-flow="${esc(x.id)}"><div class="body"><div class="t">Cobro con Flow de ${$m(x.monto)}</div><div class="d">${esc(fdate(x.fecha))}, comisión estimada al ${String(M.flowRate()).replace(".", ",")} % + IVA</div></div>${ro ? "" : `<span class="act acts2"><button class="btn btn-pri" data-flowcom="${esc(x.id)}">Registrar</button><button class="btn" data-flowno="${esc(x.id)}">No aplica</button></span>`}</div>`).join("")}</div>` : ""}
  ${T.map(([lbl, L], i) => i && !L.length ? "" : `<div class="sec" data-tramo="${i}">${i ? esc(lbl) : "Te deben ahora"} <span class="mini">${L.length}</span></div><div class="list">${L.length ? L.map(x => { const u = !ro && i ? wa(x) : ""; return `<div class="item" role="button" tabindex="0" ${x.c === "cobros" ? `data-cobrorow="${esc(x.id)}"` : `data-irobra="${esc(x.id)}"`}><div class="mark" style="background:var(${i === 0 ? "--ok" : i === 1 ? "--warn" : "--bad"})"></div><div class="body"><div class="t">${esc(x.quien)}</div><div class="d">${esc(x.det || "")}${x.dias ? `, ${x.dias} ${x.dias === 1 ? "día" : "días"}` : ""}</div></div><div class="act" style="text-align:right"><b class="num">${$m(x.exig)}</b>${u ? `<br><a class="link" href="${esc(u)}" target="_blank" rel="noopener">Recordar</a>` : ""}</div></div>`; }).join("") : `<div class="item"><div class="body"><div class="d">Nada vencido.</div></div></div>`}</div>`).join("")}
  ${viejos ? "" : `<p class="hint">Nada con más de 30 días de atraso.</p>`}
  ${prox.length ? `<div class="sec">Próximos pagos <span class="mini">${prox.length}</span></div><div class="list" data-proximos>${prox.map(x => `<div class="item" role="button" tabindex="0" ${x.c === "cobros" ? `data-cobrorow="${esc(x.id)}"` : `data-irobra="${esc(x.id)}"`}><div class="mark" style="background:var(${x.f && x.f <= en30 ? "--warn" : "--muted"})"></div><div class="body"><div class="t">${esc(x.quien)}</div><div class="d">${esc(x.tipo + ", " + cuando(x))}</div></div><b class="act num">${$m(x.monto)}</b></div>`).join("")}</div>` : ""}
  ${registrados(ctx, $m)}`;
}

/* todos los cobros registrados: se tocan para marcarlos pagados, corregirlos o eliminarlos */
let verTodosCobros = false;
function registrados(ctx, $m) {
  const S = ctx.S, nom = c => ((S.obras || []).find(o => o.id === c.obraId) || {}).nombre || ((S.clientes || []).find(k => k.id === c.clienteId) || {}).nombre || "Sin obra ni cliente";
  const P = (S.cobros || []).filter(c => c.estado !== "Pagado" && +c.monto > 0).sort((a, b) => String(a.vence || "9").localeCompare(String(b.vence || "9")));
  const G = (S.cobros || []).filter(c => c.estado === "Pagado").sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const L = P.concat(verTodosCobros ? G : G.slice(0, 10));
  return `<div class="sec">Cobros registrados <span class="mini">${P.length + G.length}</span></div><p class="mini" style="margin:0 var(--sp-4) var(--sp-2)">Toca un cobro para marcarlo pagado, corregirlo o eliminarlo.</p>
  <div class="list" data-cobroslist>${L.length ? L.map(c => { const pag = c.estado === "Pagado"; return `<div class="item" role="button" tabindex="0" data-cobrorow="${esc(c.id)}"><div class="mark" style="background:var(${pag ? "--ok" : "--warn"})"></div><div class="body"><div class="t">${esc(nom(c))}</div><div class="d">${esc([c.tipo, pag ? "pagado " + fdate(c.fecha) : "pendiente" + (c.vence ? ", se espera " + fdate(c.vence) : ""), c.documento].filter(Boolean).join(", "))}</div></div><b class="act num">${$m(c.monto)}</b></div>`; }).join("") : `<div class="item"><div class="body"><div class="d">Sin cobros registrados.</div></div></div>`}
  ${!verTodosCobros && G.length > 10 ? `<button class="item linkrow masrow" data-todoscobros><div class="body"><div class="d">Ver los ${G.length - 10} cobros pagados anteriores</div></div></button>` : ""}</div>
  ${anuladosHTML(ctx, "cobros", ((ctx.raw || S).cobros || []).filter(esAnulado), $m, nom)}`;
}
/* anulados: guardados con su monto, fuera de caja, por cobrar, contabilidad y F29 (mejora B) */
function anuladosHTML(ctx, c, L, $m, quien) {
  if (!L.length) return "";
  L = L.slice().sort((a, b) => String(b.actualizado || 0).localeCompare(String(a.actualizado || 0), undefined, { numeric: true }));
  return `<details class="card" data-anulados="${c}" style="margin:var(--sp-3) var(--sp-4)"><summary class="pad">Anulados <span class="mini">${L.length}</span></summary><div class="list">${filasAnulados(c, L, $m, quien)}</div></details>`;
}

function gastos(ctx, m, $m) {
  const S = ctx.S, M = ctx.motor, L = (S.gastos || []).filter(g => String(g.fecha || "").startsWith(m)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const pr = (S.gastos || []).filter(g => g.porRecibir === "Sí");
  const R = ctx.raw || S, prev = (R.gastos || []).filter(esPrevisto).sort((a, b) => String(a.fechaPrevista || "9").localeCompare(String(b.fechaPrevista || "9")));
  const anu = (R.gastos || []).filter(g => esAnulado(g) && String(g.fecha || "").startsWith(m));
  const tot = L.reduce((s, g) => s + (M.gastoNum(g).total || 0), 0);
  const ob = id => ((S.obras || []).find(o => o.id === id) || {}).nombre;
  return `<div data-vista="gastos">${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-nuevo="gasto">+ Gasto</button></div>`}
  <div class="ledger"><div class="row main"><span>Total del mes, ${L.length} ${L.length === 1 ? "documento" : "documentos"}</span><b class="num" data-k="totgastos">${$m(tot)}</b></div></div>
  ${pr.length ? `<div class="sec">Facturas por recibir <span class="mini">${pr.length}</span></div><div class="list">${pr.map(g => `<div class="item" role="button" tabindex="0" data-gastopend="${esc(g.id)}"><div class="mark warn"></div><div class="body"><div class="t">${esc(g.proveedor || g.categoria)}</div><div class="d">${esc([fdate(g.fecha), g.descripcion].filter(Boolean).join(", ").slice(0, 120))}</div></div><b class="act num">${$m(M.gastoNum(g).total)}</b></div>`).join("")}</div>` : ""}
  ${prev.length ? `<div class="sec">Gastos previstos <span class="mini">${prev.length}</span></div><p class="mini" style="margin:0 var(--sp-4) var(--sp-2)">No cuentan en caja, contabilidad ni F29 hasta que los confirmes con fecha, monto y documento.</p><div class="list" data-previstos>${filasPrevistos(prev, $m, id => ob(id))}</div>` : ""}
  <div class="sec">Documentos del mes</div><div class="list">${L.length ? L.map(g => `<div class="item" role="button" tabindex="0" data-gastorow="${esc(g.id)}"><div class="body"><div class="t">${esc(g.proveedor || g.categoria || "Gasto")}</div><div class="d">${esc([fdate(g.fecha), g.categoria, g.documento, ob(g.obraId)].filter(Boolean).join(", "))}${g.foto ? ` <a class="link" href="#" data-verfoto="${esc(g.foto)}">Ver boleta</a>` : ""}</div></div><b class="act num">${$m(M.gastoNum(g).total)}</b></div>`).join("") : `<div class="item"><div class="body"><div class="d">Sin gastos en este mes.</div></div></div>`}</div>${anuladosHTML(ctx, "gastos", anu, $m, g => g.proveedor || g.categoria || "Gasto")}</div>`;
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

function caja(ctx, m, $m) {
  const P = ctx.motor.proyCaja(), dias = [30, 60, 90], M = ctx.motor, S = ctx.S;
  const q = (S.cuadraturas || []).find(x => x.id === m), acc = M.cajaAcum(m), diff = q ? (+q.saldo || 0) - acc : null;
  const mov = (S.movcaja || []).filter(x => String(x.fecha || "").startsWith(m)).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const cuadre = `<div class="sec">Cuadratura con el banco, cierre de ${esc(M.mesLabel(m, true))}</div>
  <div class="card pad">${ctx.ro ? "" : `<div class="inline"><input name="saldobanco" inputmode="numeric" placeholder="Saldo del banco, en pesos" aria-label="Saldo real del banco al cierre del mes" value="${q ? esc(money(+q.saldo)) : ""}"><button class="btn btn-pri" data-cuadsave>Guardar</button></div>`}
    ${q ? `<p class="meta" data-cuadre>Banco ${$m(+q.saldo)}, caja de la app ${$m(acc)}: <b style="color:var(${Math.abs(diff) < 1000 ? "--ok" : "--warn"})">${Math.abs(diff) < 1000 ? "cuadra" : "diferencia " + (diff > 0 ? "+" : "−") + $m(Math.abs(diff))}</b>${Math.abs(diff) >= 1000 ? (diff > 0 ? ". El banco tiene más: puede faltar registrar un cobro o un aporte, o el saldo con que partió la cuenta." : ". El banco tiene menos: puede faltar registrar un gasto, un retiro o un pago de F29.") : ""}</p>` : `<p class="meta">Anota el saldo de la cuenta de la empresa al cierre del mes: la app lo compara con su caja y te muestra si falta registrar algo.</p>`}</div>
  <div class="sec">Retiros y movimientos de caja</div>${ctx.ro ? "" : `<div class="actgrid" style="grid-template-columns:1fr"><button class="btn" data-nuevomov>+ Retiro, aporte o pago de F29</button></div>`}
  <div class="list">${mov.length ? mov.map(x => `<div class="item"><div class="mark" style="background:var(${/Aporte|suma/.test(x.tipo) ? "--ok" : "--bad"})"></div><div class="body"><div class="t">${esc(x.tipo)}</div><div class="d">${esc([fdate(x.fecha), x.medio, x.periodo ? "F29 de " + M.mesLabel(x.periodo, true) : "", x.nota].filter(Boolean).join(", ").slice(0, 140))}</div></div><b class="act num">${$m(x.monto)}</b></div>`).join("") : `<div class="item"><div class="body"><div class="d">Sin retiros, aportes ni pagos de F29 este mes.</div></div></div>`}</div>`;
  const tc = (lbl, k, v, extra = "", cls = "") => `<div class="row tocable${cls}" role="button" tabindex="0" data-cajad="${k}" aria-label="${esc(lbl)}: ver movimientos"><span>${esc(lbl)} <i class="ver">›</i></span><b class="num" data-k="${k.split("-")[0]}"${extra}>${$m(v)}</b></div>`;
  return `<div class="ledger">${tc("Caja disponible hoy", "hoy", P.caja, "", " main").replace('data-k="hoy"', 'data-k="caja"')}</div>
  ${(P.B || []).map((b, i) => `<div class="sec">Próximos ${dias[i] || (i + 1) * 30} días</div><div class="ledger" data-tramocaja="${i}">${tc("Entradas esperadas", "ent-" + i, b.ent)}${tc("Salidas esperadas", "sal-" + i, b.sal)}${tc("Caja al final", "fin-" + i, b.fin, ` style="color:var(${ctx.privado ? "--muted" : b.fin >= 0 ? "--ok" : "--bad"})"`, " main")}</div>`).join("")}
  <p class="hint">Toca un monto para ver los movimientos que lo forman. Considera cobros pendientes, gastos agendados, gastos fijos e impuestos del F29, según la fecha registrada en cada documento.</p>` + cuadre;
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
  ${ctx.ro ? "" : `<div class="actgrid"><button class="btn btn-pri" data-f29>${k.dec ? "Editar F29 presentado" : "Registrar F29 presentado"}</button><button class="btn" data-ppm>Tasa de PPM</button></div>`}
  <div class="sec">Cuadrar con el SII</div>
  <div class="card pad"><p class="meta" style="margin-top:0">En el SII entra a Registro de Compras y Ventas, elige el mes y descarga el detalle (compras o ventas). Súbelo aquí y la app lo compara con lo registrado.</p>
    <input type="file" accept=".csv,text/csv" data-rcv aria-label="Archivo del Registro de Compras y Ventas">
    <div data-rcvzona></div></div>`;
}
function rcvHTML(R, tipo, $m) {
  const n = (k, v) => `<b class="num" data-k="${k}">${v}</b>`;
  const li = (L, f) => L.length ? `<div class="list flat">${L.map(f).join("")}</div>` : "";
  return `<div data-rcvres><div class="ledger" style="margin:12px 0">
    <div class="row"><span>Cuadran</span>${n("ok", R.ok.length)}</div>
    <div class="row"><span>Con diferencia de monto</span>${n("dif", R.diferencias.length)}</div>
    <div class="row"><span>En el SII y no en la app</span>${n("faltaApp", R.faltanEnApp.length)}</div>
    <div class="row"><span>En la app y no en el SII</span>${n("faltaSII", R.faltanEnSII.length)}</div></div>
    ${R.diferencias.length ? `<div class="t" style="font-weight:700">Diferencias</div>` + li(R.diferencias, x => `<div class="item"><div class="body"><div class="t">Folio ${esc(x.sii.folio)}, ${esc(x.sii.razon || x.app.quien || "")}</div><div class="d">SII ${$m(x.sii.total)}, app ${$m(x.app.total)}</div></div></div>`) : ""}
    ${R.faltanEnApp.length ? `<div class="t" style="font-weight:700;margin-top:10px">En el SII y no en la app</div>` + li(R.faltanEnApp, d => `<div class="item"><div class="body"><div class="t">Folio ${esc(d.folio)}, ${esc(d.razon)}</div><div class="d">${esc(fdate(d.fecha))}, ${$m(d.total)}</div></div>${tipo === "compras" ? `<button class="btn act" data-agregarsii="${esc(d.folio)}">Agregar</button>` : ""}</div>`) : ""}
    ${R.faltanEnSII.length ? `<div class="t" style="font-weight:700;margin-top:10px">En la app y no en el SII</div>` + li(R.faltanEnSII, a => `<div class="item"><div class="body"><div class="t">Folio ${esc(a.folio)}, ${esc(String(a.quien || "").split(" · ")[0])}</div><div class="d">${esc(fdate(a.fecha))}, ${$m(a.total)}. Revisa que el folio esté bien escrito o que el documento sea de este mes.</div></div></div>`) : ""}</div>`;
}
function formF29(ctx, m) {
  const k = ctx.motor.contaMes(m), d = ctx.motor.f29Dec(m) || {};
  openForm(ctx, {
    titulo: `F29 de ${ctx.motor.mesLabel(m, true)}`, values: { ...d, fecha: d.fecha }, fields: [
      { k: "folio", l: "Folio del F29", t: "text" },
      { k: "fecha", l: "Fecha de presentación", t: "date", d: "today", req: 1 },
      { k: "c502", l: "Débito por facturas emitidas (cód. 502)", t: "money" },
      { k: "c511", l: "Crédito por facturas recibidas (cód. 511)", t: "money" },
      { k: "c537", l: "Total de créditos (cód. 537)", t: "money" },
      { k: "c77", l: "Remanente para el mes siguiente (cód. 77)", t: "money" },
      { k: "c563", l: "Base imponible del PPM (cód. 563)", t: "money" },
      { k: "c91", l: "Total pagado (cód. 91)", t: "money", req: 1, hint: `La app calcula ${money(k.f29)}. Escribe 0 si no hubo pago` },
      { k: "pagoCaja", l: "Registrar el pago en la caja", t: "select", o: ["Sí", "No"], d: "Sí" },
      { k: "nota", l: "Nota", t: "area", full: 1 },
    ],
    onSave: async out => {
      const cf = ctx.store.byId("config", "f29") || {}, per = { ...(cf.periodos || {}) };
      per[m] = { ...out, periodo: m };
      await ctx.store.set("config", "f29", { periodos: per });
      const ya = (ctx.S.movcaja || []).some(x => x.tipo === "Pago de impuestos (F29)" && x.periodo === m);
      if (out.pagoCaja === "Sí" && +out.c91 > 0 && !ya) await ctx.store.add("movcaja", { tipo: "Pago de impuestos (F29)", fecha: out.fecha || ctx.today, monto: Math.round(+out.c91), medio: "Otro", periodo: m, nota: "F29 presentado en el SII" + (out.folio ? ", folio " + out.folio : "") });
    },
  });
}
function formPPM(ctx) {
  const c = ctx.store.byId("config", "contabilidad") || {};
  openForm(ctx, {
    titulo: "Tasa de PPM", values: { ppm: c.ppm != null ? String(c.ppm).replace(".", ",") : "" }, fields: [
      { k: "ppm", l: "PPM (% de las ventas netas)", t: "text", req: 1, hint: "Pro Pyme General: 0,125 % en 2025 a 2027 para el año de inicio o ingresos hasta 50.000 UF; confirma con tu contador" },
    ],
    onSave: async out => {
      const v = parseFloat(String(out.ppm).replace(",", "."));
      if (!(v >= 0 && v < 10)) return "Escribe un porcentaje válido, por ejemplo 0,125";
      await ctx.store.set("config", "contabilidad", { ppm: v });
    },
  });
}
function formMov(ctx) {
  openForm(ctx, {
    titulo: "Movimiento de caja", values: {}, fields: [
      { k: "tipo", l: "Tipo", t: "select", o: ["Retiro de utilidades", "Aporte del dueño", "Pago de impuestos (F29)", "Ajuste de caja (suma)", "Ajuste de caja (resta)"], d: "Retiro de utilidades" },
      { k: "fecha", l: "Fecha", t: "date", d: "today", req: 1 },
      { k: "monto", l: "Monto", t: "money", req: 1 },
      { k: "medio", l: "Medio", t: "select", o: ["Transferencia", "Efectivo", "Otro"], d: "Transferencia" },
      { k: "periodo", l: "Mes del F29 que pagas (solo pago de F29)", t: "month" },
      { k: "nota", l: "Nota", t: "area", full: 1 },
    ],
    onSave: async out => {
      if (!(out.monto > 0)) return "El monto debe ser mayor que cero";
      if (out.tipo !== "Pago de impuestos (F29)") out.periodo = null;
      await ctx.store.add("movcaja", out);
    },
  });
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
  const cuerpo = { resumen: () => resumen(ctx, m, $m), cobros: () => cobros(ctx, $m), gastos: () => gastos(ctx, m, $m), fijos: () => fijos(ctx, $m), caja: () => caja(ctx, m, $m), conta: () => conta(ctx, m, $m) }[tab]();
  root.innerHTML = cabecera(ctx, tab, m, conMes) + `<div data-dtab="${tab}">${cuerpo}</div>` + (tab === "resumen" ? `<div class="actgrid" style="grid-template-columns:1fr"><button class="btn" data-xlsx>Exportar todo a Excel (para tu contador)</button></div>` : "");
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => ctx.go(`#dinero/${b.dataset.tab}${["resumen", "gastos", "conta", "caja"].includes(b.dataset.tab) ? "/" + m : ""}`));
  const sm = root.querySelector("[data-mes]"); if (sm) sm.onchange = () => ctx.go(`#dinero/${tab}/${sm.value}`);
  const ub = root.querySelector("[data-unlock]"); if (ub) ub.onclick = () => abrirPin(ctx);
  const abrir = (sel, fn) => root.querySelectorAll(sel).forEach(r => { const go = e => { if (e.target.closest("a,button")) return; fn(r); }; r.onclick = go; r.onkeydown = e => { if (e.key === "Enter") go(e); }; });
  abrir("[data-cobrorow]", r => { const c = ctx.store.byId("cobros", r.dataset.cobrorow); if (c) hojaCobro(ctx, c); });
  abrir("[data-irobra]", r => ctx.go("#obras/" + r.dataset.irobra));
  abrir("[data-desglose]", r => desglose(ctx, m, r.dataset.desglose));
  abrir("[data-cajad]", r => desgloseCaja(ctx, r.dataset.cajad));
  abrir("[data-gastorow],[data-gastopend]", r => { const g = ctx.store.byId("gastos", r.dataset.gastorow || r.dataset.gastopend); if (g && !ctx.ro) editar(ctx, "gastos", g); });
  abrir("[data-gastoprev]", r => { const g = ctx.store.byId("gastos", r.dataset.gastoprev); if (g && !ctx.ro) formConfirmar(ctx, g); });
  abrir("[data-anulado]", r => { const [c, id] = r.dataset.anulado.split("/"), x = ctx.store.byId(c, id); if (!x) return; if (c === "cobros") hojaCobro(ctx, x); else if (!ctx.ro) editar(ctx, c, x); });
  const tc = root.querySelector("[data-todoscobros]"); if (tc) tc.onclick = () => { verTodosCobros = true; ctx.redraw(); };
  const xb = root.querySelector("[data-xlsx]"); if (xb) xb.onclick = () => { if (ctx.privado) return avisoOcultos(ctx); docs(ctx).exportXlsx(null); };
  root.querySelectorAll("[data-nuevo]").forEach(b => b.onclick = () => ({ cobro: () => formCobro(ctx), gasto: () => formGasto(ctx), fijo: () => formFijo(ctx) })[b.dataset.nuevo]());
  root.querySelectorAll("[data-flowcom]").forEach(b => b.onclick = () => { const c = ctx.store.byId("cobros", b.dataset.flowcom); if (c) ctx.store.add("gastos", comisionFlow(ctx.motor, c, ctx.today)).then(() => ctx.toast("Comisión registrada como factura por recibir")).catch(nog); });
  root.querySelectorAll("[data-flowno]").forEach(b => b.onclick = () => ctx.store.set("cobros", b.dataset.flowno, { sinComision: true }).catch(nog));
  root.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => {
    const f = ctx.store.byId("fijos", b.dataset.pagar); if (!f) return;
    const g = pagoFijo(ctx.motor, f, ctx.today.slice(0, 7), ctx.today);
    formGasto(ctx, g, true);
  });
  const f29 = root.querySelector("[data-f29]"); if (f29) f29.onclick = () => formF29(ctx, m);
  const ppm = root.querySelector("[data-ppm]"); if (ppm) ppm.onclick = () => formPPM(ctx);
  const nm = root.querySelector("[data-nuevomov]"); if (nm) nm.onclick = () => formMov(ctx);
  const cs = root.querySelector("[data-cuadsave]"); if (cs) cs.onclick = () => {
    const v = parseMoney(root.querySelector("[name=saldobanco]").value);
    if (v == null) { ctx.toast("Escribe el saldo del banco"); return; }
    ctx.store.set("cuadraturas", m, { mes: m, saldo: v, fecha: ctx.today }).then(() => ctx.toast("Saldo del banco guardado")).catch(nog);
  };
  const rcv = root.querySelector("[data-rcv]"); if (rcv) rcv.onchange = async () => {
    const f = rcv.files && rcv.files[0]; if (!f) return;
    const txt = await f.text(), P = parseRCV(txt), zona = root.querySelector("[data-rcvzona]");
    if (!P.docs.length) { zona.innerHTML = `<p class="err">El archivo no parece ser el detalle del Registro de Compras y Ventas.</p>`; return; }
    const k = ctx.motor.contaMes(m), tipo = P.tipo || (/venta/i.test(f.name) ? "ventas" : "compras");
    const R = cuadrar(P.docs, tipo === "ventas" ? k.V : k.C);
    zona.innerHTML = `<p class="meta">${tipo === "ventas" ? "Ventas" : "Compras"}: ${P.docs.length} documentos en el archivo.</p>` + rcvHTML(R, tipo, $m);
    zona.querySelectorAll("[data-agregarsii]").forEach(b => b.onclick = () => { const d = R.faltanEnApp.find(x => x.folio === b.dataset.agregarsii); if (d) formGasto(ctx, gastoDesdeSII(d)); });
  };
  root.querySelectorAll("[data-verfoto]").forEach(a => a.onclick = e => { e.preventDefault(); ctx.store.img(a.dataset.verfoto).then(u => ctx.openSheet(u ? `<img class="fullimg" src="${u}" alt="Boleta">` : `<p class="meta">No se pudo cargar la imagen.</p>`)); });
}
