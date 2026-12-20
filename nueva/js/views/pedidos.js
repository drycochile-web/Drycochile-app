/* Pedidos de materiales dentro de la ficha de obra: armar con lista sugerida, editar cantidades y precios,
   texto para el proveedor, confirmar el pago (crea la compra de la obra), recibir con sobrante a bodega y eliminar. */
import { esc, fdate, money } from "../util.js";
import { formAnular, reactivarReg } from "./estados.js";
import { OCULTO } from "../priv.js";
import { abrirPin, avisoOcultos } from "./pin.js";
import { openForm, parseMoney } from "./forms.js";
import { sistemasPedido, catalogoPorProveedor, proveedoresCatalogo, materialNuevo, pedidosDesdeSeleccion, agregarABorradores, numLinea, totalPedido, nombreProveedor, telProveedor, textoProveedor, controlPedidos, compraDePedido, sobranteOps } from "../calc/pedidos.js";

const PILL = { Borrador: "warn", Pagado: "ok", Recibido: "", Anulado: "" };
const pct = x => Math.round(x * 100) + " %";
const deci = n => String(Math.round((+n || 0) * 100) / 100).replace(".", ",");
const delObra = (S, o) => (S.pedidos || []).filter(p => p.obraId === o.id).sort((a, b) => (+a.creado || 0) - (+b.creado || 0));
const nog = ctx => ctx.toast("No se pudo guardar. Revisa tu conexión.");

/** Sección de la ficha de obra (HTML). */
export function seccionPedidos(ctx, o) {
  const S = ctx.S, P = ctx.privado, m = n => P ? OCULTO : money(n), L = delObra(ctx.raw || S, o);   /* la lista muestra también los anulados; el control de costo no los cuenta */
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

/** Armar pedidos: buscador del catálogo por proveedor y marca; lo elegido queda en un borrador por proveedor. */
function armarPedido(ctx, o) {
  if (ctx.privado) return avisoOcultos(ctx);
  elegirProductos(ctx, { titulo: "Armar pedido de materiales", o, conSuperficie: true, boton: n => `Armar pedido con ${n} ${n === 1 ? "producto" : "productos"}`,
    alElegir: async (ids, op) => {
      const { actualizar, crear } = agregarABorradores(ctx.S, o.id, pedidosDesdeSeleccion(ctx.S, { obraId: o.id, ids, ...op }));
      for (const u of actualizar) await ctx.store.set("pedidos", u.id, u.data);
      const nuevos = []; for (const p of crear) nuevos.push(await ctx.store.add("pedidos", p));
      const n = actualizar.length + crear.length;
      ctx.toast(n === 1 ? "Pedido listo. Revisa cantidades y precios." : `${n} pedidos listos, uno por proveedor. Revisa cantidades y precios.`);
      const unico = n === 1 && ctx.store.byId("pedidos", (actualizar[0] && actualizar[0].id) || nuevos[0]);
      if (unico) setTimeout(() => hojaPedido(ctx, unico, o), 0);
    } });
}

/** Hoja con buscador: proveedores, marcas y productos con casilla. Lo marcado se mantiene al buscar. */
function elegirProductos(ctx, { titulo, o, conSuperficie, boton, alElegir, pedidoId }) {
  const S = ctx.S, sel = new Set(), sis = sistemasPedido(S);
  const precio = n => (+n > 0 ? money(+n) + " c/IVA" : "sin precio");
  ctx.openSheet(`<h3>${esc(titulo)}</h3>
    <input type="search" class="search pickq" data-buscar placeholder="Buscar producto, marca o proveedor" aria-label="Buscar producto, marca o proveedor" autocomplete="off">
    ${conSuperficie ? `<details class="pickopc"><summary>Cantidades sugeridas y productos de un sistema</summary><div class="form">
      <div class="field full"><label for="pk_sis">Marcar los productos de un sistema</label><select id="pk_sis" data-sis><option value="">Elegir sistema</option>${sis.map(x => `<option>${esc(x)}</option>`).join("")}</select></div>
      <div class="field"><label for="pk_m2">Superficie (m²)</label><input id="pk_m2" data-m2 inputmode="decimal" value="${esc(o.m2 || "")}"></div>
      <div class="field"><label for="pk_ml">Metros lineales de sellos</label><input id="pk_ml" data-ml inputmode="decimal"></div>
      <div class="field"><label for="pk_mer">Merma (%)</label><input id="pk_mer" data-mer inputmode="decimal" value="10"></div>
      <small class="full meta">Con la superficie, cada producto trae la cantidad según su rendimiento, descontando la bodega. Sin superficie, va 1 de cada uno.</small></div></details>` : ""}
    <button class="btn pickotro" type="button" data-otro>+ Producto de otro proveedor</button>
    <div class="picklist" data-picklista></div>
    <div class="pickfoot"><p class="err" data-err></p><button class="btn btn-pri btn-big" data-pickok disabled>Elige productos</button></div>`, (sh, close) => {
    const lista = sh.querySelector("[data-picklista]"), ok = sh.querySelector("[data-pickok]"), q = sh.querySelector("[data-buscar]");
    const pintarBoton = () => { ok.disabled = !sel.size; ok.textContent = sel.size ? boton(sel.size) : "Elige productos"; };
    const pintar = () => {
      const C = catalogoPorProveedor(S, q.value);
      lista.innerHTML = C.length ? C.map(g => `<section class="pickprov"><h4>${esc(g.proveedor)} <span class="mini">${g.marcas.reduce((s, m) => s + m.items.length, 0)}</span></h4>${g.marcas.map(mk => `<div class="pickmarca">${esc(mk.marca)}</div>${mk.items.map(m => `<label class="pickitem"><input type="checkbox" value="${esc(m.id)}"${sel.has(m.id) ? " checked" : ""}><span class="body"><span class="t">${esc(m.nombre)}</span><span class="d">${esc([m.unidad, precio(m.precio), +m.stock > 0 ? "en bodega " + deci(m.stock) : ""].filter(Boolean).join(" · "))}</span></span></label>`).join("")}`).join("")}</section>`).join("")
        : `<p class="meta">No hay productos con «${esc(q.value)}» en el catálogo. Usa «+ Producto de otro proveedor».</p>`;
      lista.querySelectorAll("input[type=checkbox]").forEach(cb => cb.onchange = () => { cb.checked ? sel.add(cb.value) : sel.delete(cb.value); pintarBoton(); });
    };
    q.oninput = pintar;
    sh.querySelector("[data-otro]").onclick = () => otroProveedor(ctx, { o, nombre: q.value.trim(), pedidoId });
    const ss = sh.querySelector("[data-sis]"); if (ss) ss.onchange = () => { (S.materiales || []).filter(m => m.sistema === ss.value).forEach(m => sel.add(m.id)); ss.value = ""; pintar(); pintarBoton(); };
    let ocupado = false;
    ok.onclick = async () => {
      if (ocupado || !sel.size) return; ocupado = true; ok.disabled = true;
      const v = k => { const i = sh.querySelector(`[data-${k}]`); return i ? i.value : ""; };
      try { await alElegir([...sel], { m2: v("m2"), ml: v("ml"), merma: v("mer") || 10 }, close); }
      catch { sh.querySelector("[data-err]").textContent = "No se pudo guardar. Revisa tu conexión."; ocupado = false; ok.disabled = false; return; }
      if (sh.isConnected) close();
    };
    pintar(); pintarBoton();
  });
}

/** Hoja del pedido: líneas editables con total al momento y acciones según el estado. */
export function hojaPedido(ctx, p0, o) {
  if (ctx.privado) return avisoOcultos(ctx);
  const S = ctx.S, ro = ctx.ro;
  const st = { proveedor: p0.proveedor || "", notas: p0.notas || "", lineas: (p0.lineas || []).map(l => ({ ...l })) };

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
      ${ro ? "" : `<div class="pedadd"><button class="btn" type="button" data-addprod>+ Agregar productos</button><button class="btn" type="button" data-addlibre>+ Línea libre</button></div>`}
      <div class="ledger" style="margin:12px 0"><div class="row main"><span>Total con IVA</span><b class="num" data-pedtotal>${money(totalPedido(st))}</b></div></div>
      <div class="form"><div class="field full"><label for="ped_notas">Notas</label><textarea id="ped_notas" data-notas rows="2"${ro ? " disabled" : ""}>${esc(st.notas)}</textarea></div></div>
      <p class="err" data-err></p>
      ${ro ? "" : `<button class="btn btn-pri btn-big" type="button" data-pedguardar>Guardar cambios</button>
      <div class="actgrid" style="grid-template-columns:1fr 1fr;margin:10px 0 0"><button class="btn" type="button" data-pedtexto>Texto para el proveedor</button>${p.estado === "Borrador" ? `<button class="btn" type="button" data-pedpagar>Confirmar pago</button>` : ""}${p.estado === "Pagado" ? `<button class="btn" type="button" data-pedrecibido>Marcar recibido</button>` : ""}<button class="btn" type="button" data-pedborrar>Eliminar pedido</button>${p.estado === "Anulado" ? `<button class="btn" type="button" data-pedreactivar>Reactivar pedido</button>` : `<button class="btn" type="button" data-pedanular>Anular pedido</button>`}</div>`}`;
    bind(sh);
  };

  const recalc = (sh, i) => {
    if (i != null) { const s = sh.querySelector(`[data-sub="${i}"]`); if (s) s.textContent = money(Math.round(numLinea(st.lineas[i]).subtotal)); }
    sh.querySelector("[data-pedtotal]").textContent = money(totalPedido(st));
  };

  const bind = sh => {
    const q = s => sh.querySelector(s), qa = s => sh.querySelectorAll(s);
    const on = (s, fn) => { const b = q(s); if (b) b.onclick = fn; };
    const pv = q("[data-prov]"); if (pv) pv.oninput = () => { st.proveedor = pv.value; };
    const nt = q("[data-notas]"); if (nt) nt.oninput = () => { st.notas = nt.value; };
    qa("[data-ln]").forEach(i => i.oninput = () => { st.lineas[+i.dataset.ln].nombre = i.value; });
    qa("[data-q]").forEach(i => i.oninput = () => { st.lineas[+i.dataset.q].cantidad = i.value; recalc(sh, +i.dataset.q); });
    qa("[data-pr]").forEach(i => {
      i.oninput = () => { st.lineas[+i.dataset.pr].precio = parseMoney(i.value) || 0; recalc(sh, +i.dataset.pr); };
      i.onblur = () => { const n = parseMoney(i.value); i.value = n ? money(n) : ""; };
    });
    qa("[data-quitar]").forEach(b => b.onclick = () => { st.lineas.splice(+b.dataset.quitar, 1); render(sh); });
    on("[data-addprod]", async () => {
      const r = await guardar(sh); if (!r) return;
      elegirProductos(ctx, { titulo: "Agregar productos al pedido", o, pedidoId: p0.id, conSuperficie: false, boton: n => `Agregar ${n} ${n === 1 ? "producto" : "productos"}`,
        alElegir: async ids => {
          const p = ctx.store.byId("pedidos", p0.id) || p0, ya = new Set((p.lineas || []).map(l => l.materialId).filter(Boolean));
          const N = pedidosDesdeSeleccion(ctx.S, { obraId: o.id, ids, m2: o.m2 }), nuevas = N.flatMap(x => x.lineas).filter(l => !ya.has(l.materialId));
          const data = { lineas: [...(p.lineas || []), ...nuevas] };
          if (!String(p.proveedor || "").trim() && N.length === 1) data.proveedor = N[0].proveedor;
          data.total = totalPedido(data);
          await ctx.store.set("pedidos", p0.id, data);
          setTimeout(() => hojaPedido(ctx, ctx.store.byId("pedidos", p0.id), o), 0);
        } });
    });
    const al = q("[data-addlibre]"); if (al) al.onclick = () => { st.lineas.push({ materialId: null, nombre: "", unidad: "", necesaria: null, bodega: 0, cantidad: 1, precio: 0 }); render(sh); const ins = sh.querySelectorAll("[data-ln]"); if (ins.length) ins[ins.length - 1].focus(); };
    on("[data-pedguardar]", async () => { const r = await guardar(sh); if (r === "preg") hojaPedido(ctx, ctx.store.byId("pedidos", p0.id) || p0, o); else if (r) { ctx.toast("Pedido guardado"); render(sh); } });
    on("[data-pedtexto]", async () => { if (await guardar(sh)) textoHoja(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedpagar]", async () => { if (await guardar(sh)) pagarPedido(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedrecibido]", async () => { if (await guardar(sh)) recibirPedido(ctx, ctx.store.byId("pedidos", p0.id), o); });
    on("[data-pedborrar]", () => borrarPedido(ctx, ctx.store.byId("pedidos", p0.id) || p0));
    /* mejora B: anulado conserva el pedido con su total, fuera del control de costos */
    on("[data-pedanular]", () => { ctx.closeLayer(); formAnular(ctx, "pedidos", ctx.store.byId("pedidos", p0.id) || p0); });
    on("[data-pedreactivar]", () => { ctx.closeLayer(); reactivarReg(ctx, "pedidos", ctx.store.byId("pedidos", p0.id) || p0); });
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

/** Producto de un proveedor que no está en el catálogo (o de otro proveedor para un producto que ya tienes).
   Se guarda en el catálogo si se quiere, y va al borrador de ese proveedor en la obra, o al pedido abierto. */
function otroProveedor(ctx, { o, nombre, pedidoId }) {
  const provs = proveedoresCatalogo(ctx.S), unidades = ["unidad", "tineta", "kg", "litro", "galón", "cartucho", "rollo", "m²", "saco", "caja", "kit"];
  openForm(ctx, { titulo: "Producto de otro proveedor", guardar: pedidoId ? "Agregar al pedido" : "Agregar al pedido de ese proveedor",
    values: { nombre, cantidad: 1, guardarCat: "Sí", unidad: "unidad" },
    fields: [
      { k: "nombre", l: "Producto", t: "text", req: 1, full: 1 },
      { k: "proveedor", l: "Proveedor", t: "text", req: 1, full: 1, hint: provs.length ? "Escribe uno nuevo o uno que ya tienes: " + provs.map(x => x.nombre).join(", ") : "" },
      { k: "telefono", l: "Teléfono del proveedor (opcional)", t: "tel", hint: "Para enviarle el pedido por WhatsApp" },
      { k: "marca", l: "Marca", t: "text" },
      { k: "unidad", l: "Unidad", t: "select", o: unidades },
      { k: "precio", l: "Precio por unidad, con IVA", t: "money" },
      { k: "cantidad", l: "Cantidad", t: "number" },
      { k: "guardarCat", l: "¿Guardar en el catálogo de materiales?", t: "select", o: ["Sí", "No"], hint: "Así queda en el buscador para los próximos pedidos" },
    ],
    onSave: async out => {
      const conocido = provs.find(x => x.nombre.toLowerCase() === String(out.proveedor || "").trim().toLowerCase());
      const m = materialNuevo({ ...out, proveedor: conocido ? conocido.contacto : out.proveedor });
      if (!m.nombre) return "Falta: Producto";
      const cant = Math.max(0, +out.cantidad || 0) || 1;
      const mid = out.guardarCat === "Sí" ? await ctx.store.add("materiales", m) : null;
      const linea = { materialId: mid, nombre: m.nombre, unidad: m.unidad, necesaria: null, bodega: 0, cantidad: cant, precio: m.precio || 0 };
      if (pedidoId) {
        const p = ctx.store.byId("pedidos", pedidoId), data = { lineas: [...(p.lineas || []), linea] };
        if (!String(p.proveedor || "").trim()) data.proveedor = m.proveedor || "";
        data.total = totalPedido(data);
        await ctx.store.set("pedidos", pedidoId, data);
        setTimeout(() => hojaPedido(ctx, ctx.store.byId("pedidos", pedidoId), o), 0);
        return;
      }
      const nuevo = { obraId: o.id, proveedor: m.proveedor || "", estado: "Borrador", sistema: null, lineas: [linea] }; nuevo.total = totalPedido(nuevo);
      const { actualizar, crear } = agregarABorradores(ctx.S, o.id, [nuevo]);
      let id = null;
      for (const u of actualizar) { await ctx.store.set("pedidos", u.id, u.data); id = u.id; }
      for (const c of crear) id = await ctx.store.add("pedidos", c);
      ctx.toast(mid ? "Producto agregado al pedido y guardado en el catálogo" : "Producto agregado al pedido");
      setTimeout(() => hojaPedido(ctx, ctx.store.byId("pedidos", id), o), 0);
    } });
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
