/* Pedidos de materiales dentro de la ficha de obra: armar con lista sugerida, editar cantidades y precios,
   texto para el proveedor, confirmar el pago (crea la compra de la obra), recibir con sobrante a bodega y eliminar. */
import { esc, fdate, money } from "../util.js";
import { OCULTO } from "../priv.js";
import { abrirPin } from "./pin.js";
import { openForm, parseMoney } from "./forms.js";
import { sistemasPedido, sugerirPedidos, numLinea, totalPedido, nombreProveedor, telProveedor, textoProveedor, controlPedidos, compraDePedido, sobranteOps } from "../calc/pedidos.js";

const PILL = { Borrador: "warn", Pagado: "ok", Recibido: "" };
const pct = x => Math.round(x * 100) + " %";
const deci = n => String(Math.round((+n || 0) * 100) / 100).replace(".", ",");
const delObra = (S, o) => (S.pedidos || []).filter(p => p.obraId === o.id).sort((a, b) => (+a.creado || 0) - (+b.creado || 0));
const nog = ctx => ctx.toast("No se pudo guardar. Revisa tu conexión.");

/** Sección de la ficha de obra (HTML). */
export function seccionPedidos(ctx, o) {
  const S = ctx.S, P = ctx.privado, m = n => P ? OCULTO : money(n), L = delObra(S, o);
  const c = controlPedidos(ctx.motor, o, S.pedidos || []);
  const col = c.pct == null ? "var(--muted)" : c.pct > 1 ? "var(--bad)" : c.pct >= 0.85 ? "var(--warn)" : "var(--ok)";
  const ctl = (L.length || c.prev) ? `<div class="card pad" data-pedctl="${c.nivel}"><div class="pbar"><div class="pl"><span>Materiales comprados y pedidos</span><span class="num">${m(c.total)}${c.prev ? ` de ${m(c.prev)}` : ""}${c.pct != null ? ` · ${pct(c.pct)}` : ""}</span></div><div class="track"><i style="width:${c.pct == null ? 0 : Math.min(100, Math.round(c.pct * 100))}%;background:${col}"></i></div></div>
    <p class="meta" style="margin:6px 0 0">Comprado ${m(c.real)}${c.enPedidos ? `, en pedidos sin pagar ${m(c.enPedidos)} neto` : ""}.${c.nivel === "bad" ? " Los pedidos superan el costo previsto de materiales." : c.nivel === "sin" ? " Escribe el costo previsto para controlar los pedidos." : ""}</p></div>` : "";
  return `<div class="sec">Pedidos de materiales <span class="mini">${L.length}</span></div>${ctl}
  <div class="list">${L.length ? L.map(p => `<div class="item" role="button" tabindex="0" data-pedido="${esc(p.id)}"><div class="mark" style="background:var(${p.estado === "Borrador" ? "--warn" : "--ok"})"></div><div class="body"><div class="t">${esc(nombreProveedor(p.proveedor))}</div><div class="d"><span class="pill ${PILL[p.estado] || ""}">${esc(p.estado)}</span> ${((n) => n + (n === 1 ? " producto" : " productos"))((p.lineas || []).filter(l => numLinea(l).cantidad > 0).length)}${p.pagado ? ", pagado " + esc(fdate(p.pagado)) : ""}</div></div><b class="act num">${m(totalPedido(p))}</b></div>`).join("")
    : `<div class="item"><div class="body"><div class="d">Sin pedidos. Arma la lista de materiales y confírmala cuando la pagues.</div></div></div>`}</div>
  ${ctx.ro ? "" : `<div class="actgrid" style="grid-template-columns:1fr"><button class="btn" data-armarpedido>+ Armar pedido</button></div>`}`;
}

/** Conecta los botones de la sección. */
export function enlazarPedidos(root, ctx, o) {
  const b = root.querySelector("[data-armarpedido]"); if (b) b.onclick = () => armarPedido(ctx, o);
  root.querySelectorAll("[data-pedido]").forEach(r => {
    const go = e => { if (e.target.closest("a,button")) return; const p = ctx.store.byId("pedidos", r.dataset.pedido); if (p) hojaPedido(ctx, p, o); };
    r.onclick = go; r.onkeydown = e => { if (e.key === "Enter") go(e); };
  });
}

function armarPedido(ctx, o) {
  const S = ctx.S, sis = sistemasPedido(S);
  openForm(ctx, { titulo: "Armar pedido de materiales", guardar: "Armar pedido",
    values: { m2: o.m2 || "", merma: 10 },
    fields: [
      { k: "sistema", l: "Sistema", t: "select", o: sis, blank: "Sin lista sugerida (pedido vacío)", full: 1, hint: "La lista usa el rendimiento de los materiales de ese sistema en el catálogo" },
      { k: "m2", l: "Superficie (m²)", t: "number" },
      { k: "ml", l: "Metros lineales de sellos (opcional)", t: "number", hint: "Para selladores y refuerzos que rinden por metro lineal" },
      { k: "merma", l: "Merma (%)", t: "number" },
    ],
    onSave: async out => {
      const L = out.sistema ? sugerirPedidos(S, { obraId: o.id, sistema: out.sistema, m2: out.m2, ml: out.ml, merma: out.merma ?? 10 })
        : [{ obraId: o.id, proveedor: "", estado: "Borrador", sistema: null, lineas: [], total: 0 }];
      if (!L.length) return "El catálogo no tiene materiales para ese sistema";
      const ids = [];
      for (const p of L) ids.push(await ctx.store.add("pedidos", p));
      ctx.toast(L.length === 1 ? "Pedido armado. Revisa cantidades y precios." : `Se armaron ${L.length} pedidos, uno por proveedor. Revisa cantidades y precios.`);
      if (L.length === 1) { const p = ctx.store.byId("pedidos", ids[0]); if (p) setTimeout(() => hojaPedido(ctx, p, o), 0); }
    } });
}

/** Hoja del pedido: líneas editables con total al momento y acciones según el estado. */
export function hojaPedido(ctx, p0, o) {
  if (ctx.privado) { ctx.toast("Los pedidos llevan montos: ingresa tu PIN privado"); return abrirPin(ctx); }
  const S = ctx.S, ro = ctx.ro;
  const st = { proveedor: p0.proveedor || "", notas: p0.notas || "", lineas: (p0.lineas || []).map(l => ({ ...l })) };
  const mats = (S.materiales || []).slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));

  const lineaHTML = (l, i) => {
    const n = numLinea(l), info = [l.necesaria != null ? "Necesario " + deci(l.necesaria) : "", l.bodega ? "en bodega " + deci(l.bodega) : ""].filter(Boolean).join(", ");
    return `<div class="pedl" data-linea="${i}">
      <div class="pedl-n">${l.materialId ? `<b>${esc(l.nombre)}</b>` : `<input data-ln="${i}" value="${esc(l.nombre)}" placeholder="Producto" aria-label="Producto"${ro ? " disabled" : ""}>`}${info ? `<small>${esc(info)}</small>` : ""}</div>
      <label class="pedl-q"><span>Cantidad${l.unidad ? " (" + esc(l.unidad) + ")" : ""}</span><input data-q="${i}" inputmode="decimal" value="${esc(l.cantidad === "" || l.cantidad == null ? "" : deci(n.cantidad))}"${ro ? " disabled" : ""}></label>
      <label class="pedl-p"><span>Precio c/IVA</span><input data-pr="${i}" inputmode="numeric" value="${n.precio ? esc(money(n.precio)) : ""}"${ro ? " disabled" : ""}></label>
      <b class="num pedl-s" data-sub="${i}">${money(Math.round(n.subtotal))}</b>${ro ? "" : `<button class="btn pedl-x" type="button" data-quitar="${i}" aria-label="Quitar ${esc(l.nombre || "línea")}">×</button>`}</div>`;
  };

  const render = sh => {
    const p = ctx.store.byId("pedidos", p0.id) || p0;
    sh.querySelector("[data-pedhoja]").innerHTML = `<span class="pill ${PILL[p.estado] || ""}">${esc(p.estado)}</span>
      <h3 style="margin:8px 0 2px">Pedido ${esc(nombreProveedor(st.proveedor))}</h3><p class="meta">${esc(o.nombre || "")}${p.gastoId ? ", compra registrada" : ""}</p>
      <div class="form" style="margin-top:10px"><div class="field full"><label for="ped_prov">Proveedor</label><input id="ped_prov" data-prov value="${esc(st.proveedor)}" placeholder="Nombre y teléfono del proveedor"${ro ? " disabled" : ""}></div></div>
      <div class="pedls">${st.lineas.length ? st.lineas.map(lineaHTML).join("") : `<p class="meta">Sin productos todavía.</p>`}</div>
      ${ro ? "" : `<div class="pedadd"><select data-addmat aria-label="Agregar producto del catálogo"><option value="">+ Producto del catálogo</option>${mats.map(m => `<option value="${esc(m.id)}">${esc(m.nombre)}</option>`).join("")}</select><button class="btn" type="button" data-addlibre>+ Línea libre</button></div>`}
      <div class="ledger" style="margin:12px 0"><div class="row main"><span>Total con IVA</span><b class="num" data-pedtotal>${money(totalPedido(st))}</b></div></div>
      <div class="form"><div class="field full"><label for="ped_notas">Notas</label><textarea id="ped_notas" data-notas rows="2"${ro ? " disabled" : ""}>${esc(st.notas)}</textarea></div></div>
      <p class="err" data-err></p>
      ${ro ? "" : `<button class="btn btn-pri btn-big" type="button" data-pedguardar>Guardar cambios</button>
      <div class="actgrid" style="grid-template-columns:1fr 1fr;margin:10px 0 0"><button class="btn" type="button" data-pedtexto>Texto para el proveedor</button>${p.estado === "Borrador" ? `<button class="btn" type="button" data-pedpagar>Confirmar pago</button>` : ""}${p.estado === "Pagado" ? `<button class="btn" type="button" data-pedrecibido>Marcar recibido</button>` : ""}<button class="btn" type="button" data-pedborrar>Eliminar pedido</button></div>`}`;
    bind(sh);
  };

  const recalc = (sh, i) => {
    if (i != null) { const s = sh.querySelector(`[data-sub="${i}"]`); if (s) s.textContent = money(Math.round(numLinea(st.lineas[i]).subtotal)); }
    sh.querySelector("[data-pedtotal]").textContent = money(totalPedido(st));
  };

  const bind = sh => {
    const q = s => sh.querySelector(s), qa = s => sh.querySelectorAll(s);
    const pv = q("[data-prov]"); if (pv) pv.oninput = () => { st.proveedor = pv.value; };
    const nt = q("[data-notas]"); if (nt) nt.oninput = () => { st.notas = nt.value; };
    qa("[data-ln]").forEach(i => i.oninput = () => { st.lineas[+i.dataset.ln].nombre = i.value; });
    qa("[data-q]").forEach(i => i.oninput = () => { st.lineas[+i.dataset.q].cantidad = i.value; recalc(sh, +i.dataset.q); });
    qa("[data-pr]").forEach(i => {
      i.oninput = () => { st.lineas[+i.dataset.pr].precio = parseMoney(i.value) || 0; recalc(sh, +i.dataset.pr); };
      i.onblur = () => { const n = parseMoney(i.value); i.value = n ? money(n) : ""; };
    });
    qa("[data-quitar]").forEach(b => b.onclick = () => { st.lineas.splice(+b.dataset.quitar, 1); render(sh); });
    const am = q("[data-addmat]"); if (am) am.onchange = () => {
      const m = mats.find(x => x.id === am.value); if (!m) return;
      st.lineas.push({ materialId: m.id, nombre: m.nombre || "", unidad: m.unidad || "", necesaria: null, bodega: +m.stock || 0, cantidad: 1, precio: Math.round(+m.precio || 0) });
      if (!st.proveedor && m.proveedor) st.proveedor = m.proveedor;
      render(sh);
    };
    const al = q("[data-addlibre]"); if (al) al.onclick = () => { st.lineas.push({ materialId: null, nombre: "", unidad: "", necesaria: null, bodega: 0, cantidad: 1, precio: 0 }); render(sh); const ins = sh.querySelectorAll("[data-ln]"); if (ins.length) ins[ins.length - 1].focus(); };
    const on = (s, fn) => { const b = q(s); if (b) b.onclick = fn; };
    on("[data-pedguardar]", async () => { const r = await guardar(sh); if (r === "preg") hojaPedido(ctx, ctx.store.byId("pedidos", p0.id) || p0, o); else if (r) { ctx.toast("Pedido guardado"); render(sh); } });
    on("[data-pedtexto]", async () => { if (await guardar(sh)) textoHoja(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedpagar]", async () => { if (await guardar(sh)) pagarPedido(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedrecibido]", async () => { if (await guardar(sh)) recibirPedido(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedborrar]", () => borrarPedido(ctx, ctx.store.byId("pedidos", p0.id) || p0));
  };

  /* guarda las líneas (números limpios); si ya hay compra y cambió el total, pregunta si la actualiza */
  const guardar = async sh => {
    const err = sh.querySelector("[data-err]"); err.textContent = "";
    const lineas = st.lineas.filter(l => l.materialId || String(l.nombre || "").trim()).map(l => { const n = numLinea(l); return { ...l, nombre: String(l.nombre || "").trim(), cantidad: n.cantidad, precio: Math.round(n.precio) }; });
    const p = ctx.store.byId("pedidos", p0.id) || p0, data = { proveedor: st.proveedor.trim(), notas: st.notas.trim() || null, lineas };
    data.total = totalPedido(data);
    const antes = totalPedido(p);
    try { await ctx.store.set("pedidos", p0.id, data); }
    catch { err.textContent = "No se pudo guardar. Revisa tu conexión."; return false; }
    st.lineas = lineas.map(l => ({ ...l }));
    if (p.gastoId && data.total !== antes && ctx.store.byId("gastos", p.gastoId)) { await preguntarCompra(ctx, p.gastoId, data.total); return "preg"; }
    return true;
  };

  /* sin teclado al abrir: la hoja se abre para revisar, no para escribir de inmediato */
  ctx.openSheet(`<div data-pedhoja></div>`, sh => { render(sh); setTimeout(() => { const a = document.activeElement; if (a && sh.contains(a) && a.matches("input,textarea,select")) a.blur(); }, 0); });
}

/* pedido ya pagado con otro total: ¿se actualiza el monto de la compra ligada? */
function preguntarCompra(ctx, gastoId, total) {
  return new Promise(res => {
    const g = ctx.store.byId("gastos", gastoId);
    ctx.openSheet(`<h3>¿Actualizo también la compra?</h3><p class="meta">El pedido ahora suma ${esc(money(total))}. La compra registrada es de ${esc(money(g.total))}.</p>
      <div class="row2"><button class="btn btn-pri btn-big" data-si>Actualizar a ${esc(money(total))}</button><button class="btn btn-big" data-no>Dejar ${esc(money(g.total))}</button></div>`, (sh, close) => {
      sh.querySelector("[data-no]").onclick = () => { close(); res(false); };
      sh.querySelector("[data-si]").onclick = async () => {
        const nuevo = { ...g, total }, k = ctx.motor.gastoNum(nuevo);
        try { await ctx.store.set("gastos", gastoId, { total, monto: k.neto, iva: k.iva, ret: k.ret }); ctx.toast("Compra actualizada a " + money(total)); }
        catch { nog(ctx); }
        close(); res(true);
      };
    }, () => res(false));
  });
}

function textoHoja(ctx, p, o) {
  const txt = textoProveedor(p, o), tel = telProveedor(p.proveedor);
  ctx.openSheet(`<h3>Texto para ${esc(nombreProveedor(p.proveedor))}</h3><p class="meta">Revísalo y envíalo tú.</p>
    <textarea class="pedtxt" data-txt rows="9" readonly>${esc(txt)}</textarea>
    <div class="row2"><button class="btn btn-big" data-copiar>Copiar</button>${tel ? `<a class="btn btn-pri btn-big" data-wa href="https://wa.me/${tel}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Abrir WhatsApp</a>` : ""}</div>`, sh => {
    sh.querySelector("[data-copiar]").onclick = async () => {
      try { await navigator.clipboard.writeText(txt); ctx.toast("Texto copiado"); }
      catch { const t = sh.querySelector("[data-txt]"); t.select(); ctx.toast("Selecciona y copia el texto"); }
    };
  });
}

function pagarPedido(ctx, p, o) {
  if (!(totalPedido(p) > 0)) { ctx.toast("El pedido no tiene montos: escribe cantidades y precios"); return hojaPedido(ctx, p, o); }
  openForm(ctx, { titulo: "Confirmar pago del pedido", guardar: "Confirmar pago",
    values: { total: totalPedido(p), documento: "Factura", porRecibir: "No" },
    fields: [
      { k: "total", l: "Monto pagado, con IVA", t: "money", req: 1, hint: "El total de la factura o boleta. Si es distinto del pedido, se registra este" },
      { k: "documento", l: "Documento", t: "select", o: ["Factura", "Boleta", "Sin documento"] },
      { k: "fecha", l: "Fecha del pago", t: "date", d: "today", req: 1 },
      { k: "folio", l: "N° de documento", t: "text" },
      { k: "porRecibir", l: "¿Falta recibir la factura?", t: "select", o: ["No", "Sí"] },
    ],
    onSave: async out => {
      if (!(out.total > 0)) return "El monto debe ser mayor que cero";
      const g = compraDePedido(p, out, o), k = ctx.motor.gastoNum(g);
      g.monto = k.neto; g.iva = k.iva; g.ret = k.ret;
      const gid = await ctx.store.add("gastos", g);
      await ctx.store.set("pedidos", p.id, { estado: "Pagado", gastoId: gid, pagado: out.fecha });
      ctx.toast("Pedido pagado: la compra quedó registrada en la obra");
    } });
}

function recibirPedido(ctx, p, o) {
  const L = (p.lineas || []).filter(l => l.materialId && numLinea(l).cantidad > 0);
  ctx.openSheet(`<h3>Marcar recibido</h3><p class="meta">Si sobra material, escribe cuánto: se suma al stock de bodega.</p>
    <form class="form" novalidate>${L.map(l => `<div class="field full"><label for="sob_${esc(l.materialId)}">Sobrante de ${esc(l.nombre)}${l.unidad ? " (" + esc(l.unidad) + ")" : ""}</label><input id="sob_${esc(l.materialId)}" data-sob="${esc(l.materialId)}" inputmode="decimal" placeholder="0"></div>`).join("") || `<p class="meta">El pedido no tiene productos del catálogo.</p>`}
    <p class="err" data-err></p><button class="btn btn-pri btn-big" type="submit" data-guardar>Marcar recibido</button></form>`, (sh, close) => {
    sh.querySelector("form").onsubmit = async e => {
      e.preventDefault();
      const sob = {}; sh.querySelectorAll("[data-sob]").forEach(i => { if (i.value.trim()) sob[i.dataset.sob] = i.value; });
      try {
        for (const op of sobranteOps(ctx.S, sob)) await ctx.store.set(op.c, op.id, op.data);
        await ctx.store.set("pedidos", p.id, { estado: "Recibido", recibido: ctx.today });
        close(); ctx.toast("Pedido recibido" + (Object.keys(sob).length ? ": el sobrante pasó a bodega" : ""));
      } catch { sh.querySelector("[data-err]").textContent = "No se pudo guardar. Revisa tu conexión."; }
    };
  });
}

function borrarPedido(ctx, p) {
  const comp = p.gastoId && ctx.store.byId("gastos", p.gastoId);
  ctx.openSheet(`<h3>¿Eliminar el pedido de ${esc(nombreProveedor(p.proveedor))}?</h3><p class="meta">${comp ? "La compra ya registrada en la obra se mantiene; si también quieres borrarla, hazlo desde Gastos." : "Se borra la lista de materiales."}</p>
    <div class="row2"><button class="btn btn-pri btn-big" data-si>Eliminar pedido</button><button class="btn btn-big" data-no>Cancelar</button></div>`, (sh, close) => {
    sh.querySelector("[data-no]").onclick = close;
    sh.querySelector("[data-si]").onclick = async () => { try { await ctx.store.remove("pedidos", p.id); close(); ctx.toast("Pedido eliminado"); } catch { nog(ctx); } };
  });
}
