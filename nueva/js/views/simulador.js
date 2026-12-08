/* Simulador de caja: cuánto entra y sale en cada etapa de la obra y qué anticipo evita poner dinero propio.
   Cálculo idéntico a la app anterior (ksSim, ksMin en docs.js). */
import { esc } from "../util.js";
import { OCULTO } from "../priv.js";
import { makeDocs } from "../calc/docs.js";
import { mensaje } from "./forms.js";
import { tomarPreset } from "./cotizador.js";

let KS = null;
export function vSimulador(root, ctx, preset = tomarPreset()) {
  const D = makeDocs({ today: ctx.today, S: ctx.S });
  D.ks = KS; if (!D.ks || preset) { D.ksLoad(preset && preset.id || ""); if (preset) Object.assign(D.ks, preset); }
  const ks = KS = D.ks, m = D.money, $ = n => ctx.privado ? OCULTO : m(n), L = D.ksCots(), cot = ctx.store.byId("cotizaciones", ks.id), k = cot ? D.ksCost(cot) : null;
  const nom = id => ((ctx.S.clientes || []).find(c => c.id === id) || {}).nombre || "";
  const chips = (key, o) => `<div class="chips">${o.map(([v, t]) => `<button class="chip${String(ks[key]) === String(v) ? " on" : ""}" data-ksc="${key}" data-v="${v}">${esc(t)}</button>`).join("")}</div>`;
  const inp = (key, l, hint) => `<div class="field"><label for="ks_${key}">${esc(l)}</label><input id="ks_${key}" data-ksn="${key}" inputmode="numeric" value="${ks[key] ? Math.round(ks[key]).toLocaleString("es-CL") : ""}">${hint ? `<small>${esc(hint)}</small>` : ""}</div>`;
  const rng = (key, l, a, b) => `<div class="field full"><label for="ks_${key}">${esc(l)}: <b>${ks[key]} %</b></label><input id="ks_${key}" type="range" min="${a}" max="${b}" step="5" value="${ks[key]}" data-ksr="${key}"></div>`;
  let res = `<div class="warnbox" style="margin:0 var(--sp-4)"><span>Faltan los costos: ingresa el valor neto y los materiales netos (y la mano de obra) para simular la caja.</span></div>`;
  if (ks.neto && ks.mat > 0) {
    const r = D.ksSim(ks.neto, ks.mat, ks.mo, ks), low = D.ksLow(r), ok = Math.min(low, 0) >= 0, gan = ks.neto - ks.mat - ks.mo, mn = D.ksMin(ks.neto, ks.mat, ks.mo, ks);
    res = `<div class="${ok ? "okbox" : "warnbox"}" data-ksveredicto style="margin:0 var(--sp-4);display:block"><b>${ok ? "Se ejecuta sin poner dinero tuyo" : "Debes poner " + $(-low) + " de tu caja"}</b><div class="mini">${ok ? "El saldo nunca baja de cero durante la obra." : "Se recupera con los pagos siguientes. Prueba subir el anticipo, usar 3 pagos o comprar por tramo."}</div></div>
    <div class="ledger"><div class="row"><span>Total con IVA</span><b class="num">${$(r.T)}</b></div><div class="row"><span>Saldo más bajo</span><b class="num"${low < 0 ? ' style="color:var(--bad)"' : ""}>${$(low)}</b></div>
      <div class="row main"><span>Ganancia final</span><b class="num" style="color:${gan < 0 ? "var(--bad)" : "var(--ok)"}">${$(gan)}${ks.neto && !ctx.privado ? " · " + Math.round(gan / ks.neto * 100) + " %" : ""}</b></div></div>
    <p class="mini" style="margin:0 var(--sp-4)">${mn === null ? "Con este esquema ningún anticipo alcanza: prueba 3 pagos o compra por tramo." : `Anticipo mínimo para este esquema: <b>${mn} %</b>`}</p>
    <div class="actgrid" style="grid-template-columns:1fr 1fr">${mn !== null && mn !== ks.a1 ? `<button class="btn" data-ksmin="${mn}">Usar ${mn} %</button>` : ""}${ks.id && !ctx.ro ? `<button class="btn btn-pri" data-kssave>Guardar en la cotización</button>` : ""}</div>
    <div class="list" data-ksev>${r.ev.map((e, i) => { const mv = e.i - e.s; return `<div class="item"><div class="body"><div class="t">${i + 1}. ${esc(e.t)}</div></div><div class="act" style="text-align:right"><b class="num" style="color:${mv >= 0 ? "var(--ok)" : "var(--bad)"}">${mv >= 0 ? "+" : ""}${$(mv)}</b><br><span class="mini"${e.b < 0 ? ' style="color:var(--bad)"' : ""}>saldo ${$(e.b)}</span></div></div>`; }).join("")}</div>`;
  }
  const cmp = L.map(c => { const kc = D.ksCost(c); if (kc.mat == null || !(+c.neto > 0)) return null; const mn = D.ksMin(+c.neto, kc.mat, kc.mo || 0, ks); return { c, mn }; }).filter(Boolean).slice(0, 30);
  root.innerHTML = `<div class="pagehead"><a class="back" href="#mas">‹ Más</a><h1>Simulador de caja</h1><p>Cuánto entra y sale en cada etapa de la obra, y qué anticipo evita poner dinero propio.</p></div>
  <div class="card pad"><div class="form" style="margin-top:0">
    <div class="field full"><label for="ks_sel">Cotización</label><select id="ks_sel" data-kssel><option value="">Personalizado</option>${L.map(x => `<option value="${esc(x.id)}"${x.id === ks.id ? " selected" : ""}>COT ${esc(x.numero)}, ${esc(String(nom(x.clienteId) || x.servicio || "").slice(0, 40))}, ${esc(x.estado)}</option>`).join("")}</select></div>
    ${inp("neto", "Valor neto de la obra")}${inp("mat", "Materiales e insumos netos", cot && k.mat == null ? "Ingresa el costo de materiales (con factura)" : "Con factura: su IVA es crédito")}${inp("mo", "Mano de obra", cot && k.mo == null ? "Ingresa técnicos × días × valor día" : "Sin IVA, se paga dentro de cada tramo")}</div>
    <div class="mini" style="margin-top:12px">Forma de pago</div>${chips("pagos", [[2, "2 pagos"], [3, "3 pagos"]])}
    <div class="form" style="margin-top:0">${rng("a1", "Anticipo al aceptar", 10, 90)}${ks.pagos === 3 ? rng("a2", "Pago de avance (acta firmada al terminar el tramo 1)", 0, 60) : ""}</div>
    <p class="mini">Pago de recepción: ${100 - ks.a1 - (ks.pagos === 3 ? ks.a2 : 0)} %</p>
    <div class="mini" style="margin-top:12px">Tramos de ejecución</div>${chips("tramos", [[1, "1"], [2, "2"], [3, "3"]])}
    <div class="mini">Compra de materiales</div>${chips("compra", [["ini", "Todo al inicio"], ["tramo", "Por tramo"]])}
    <div class="mini">IVA del anticipo (F29)</div>${chips("iva", [["post", "Postergado"], ["dur", "Se paga en la obra"]])}
    <p class="mini">Postergado: se paga hasta 2 meses después, cuando ya entró el último pago.</p></div>
  <div class="sec">Resultado</div>${res}
  ${cmp.length ? `<div class="sec">Anticipo mínimo por cotización</div><div class="list">${cmp.map(({ c, mn }) => `<button class="item linkrow" data-kspick="${esc(c.id)}"><div class="body"><div class="t">COT ${esc(c.numero)}, ${esc(nom(c.clienteId) || c.servicio || "")}</div><div class="d">${esc(c.estado || "")}</div></div><div class="act"><b>${mn === null ? "no alcanza" : mn + " %"}</b></div></button>`).join("")}</div>` : ""}
  <p class="mini" style="margin:var(--sp-3) var(--sp-4) var(--sp-6)">Supuestos: materiales con factura (su IVA se recupera como crédito) y mano de obra sin IVA, pagada dentro de cada tramo. Con 3 pagos, el avance entra al firmar el acta del tramo 1. No incluye gastos generales ni impuesto a la renta.</p>`;
  const otra = () => vSimulador(root, ctx);
  root.querySelector("[data-kssel]").onchange = e => { D.ksLoad(e.target.value); KS = D.ks; otra(); };
  root.querySelectorAll("[data-ksn]").forEach(el => el.onchange = () => { ks[el.dataset.ksn] = +String(el.value).replace(/\D/g, "") || 0; otra(); });
  root.querySelectorAll("[data-ksr]").forEach(el => el.onchange = () => { ks[el.dataset.ksr] = +el.value; if (ks.pagos === 3 && ks.a1 + ks.a2 > 100) ks.a2 = 100 - ks.a1; otra(); });
  root.querySelectorAll("[data-ksc]").forEach(b => b.onclick = () => { const key = b.dataset.ksc, v = b.dataset.v; ks[key] = key === "pagos" || key === "tramos" ? +v : v; if (ks.pagos === 3 && ks.a1 + ks.a2 > 100) ks.a2 = 100 - ks.a1; otra(); });
  root.querySelectorAll("[data-kspick]").forEach(b => b.onclick = () => { D.ksLoad(b.dataset.kspick); KS = D.ks; otra(); scrollTo(0, 0); });
  const mn = root.querySelector("[data-ksmin]"); if (mn) mn.onclick = () => { ks.a1 = +mn.dataset.ksmin; otra(); };
  const sv = root.querySelector("[data-kssave]"); if (sv) sv.onclick = () => {
    const r3 = 100 - ks.a1 - (ks.pagos === 3 ? ks.a2 : 0);
    const pg = (ks.pagos === 3 ? [{ p: ks.a1, t: "Anticipo" }, { p: ks.a2, t: "Avance (acta firmada)" }, { p: r3, t: "Recepción" }] : [{ p: ks.a1, t: "Anticipo" }, { p: 100 - ks.a1, t: "Saldo final" }]).filter(x => x.p > 0);
    ctx.store.set("cotizaciones", ks.id, { simMat: Math.round(ks.mat), simMo: Math.round(ks.mo), pagos: pg })
      .then(() => ctx.toast(`Forma de pago ${pg.map(x => x.p).join("/")} guardada en la COT ${cot ? cot.numero : ""}`), e => ctx.toast("No se pudo guardar: " + mensaje(e)));
  };
}
