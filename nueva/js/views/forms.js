/* Formularios: hoja genérica y carga rápida (gasto, cobro, visita, cliente).
   Campos y valores por defecto iguales a la app actual, para que los documentos tengan la misma forma. */
import { esc, money } from "../util.js";
import { PLANTILLAS } from "../calc/agenda.js";
import { comprimir } from "../foto.js";

const opt = (L, v) => L.map(o => Array.isArray(o) ? o : [o, o]).map(([k, n]) => `<option value="${esc(k)}"${String(v ?? "") === String(k) ? " selected" : ""}>${esc(n)}</option>`).join("");
export function mensaje(e) { const m = String(e && e.message || e); return /PERM/.test(m) ? "tu tipo de acceso no permite este cambio" : /espacio/.test(m) ? m : m === "NET" ? "sin conexión" : "revisa tu conexión e inténtalo de nuevo"; }
export const parseMoney = s => { const d = String(s ?? "").replace(/[^\d-]/g, ""); return d ? +d : null; };

function fieldHTML(f, v) {
  const req = f.req ? " required" : "", id = "f_" + f.k;
  let inp;
  if (f.t === "select") inp = `<select id="${id}" name="${f.k}"${req}>${f.blank ? `<option value="">${esc(f.blank)}</option>` : ""}${opt(f.o, v)}</select>`;
  else if (f.t === "file") inp = `<input id="${id}" name="${f.k}" type="file" accept="image/*" capture="environment">`;
  else if (f.t === "area") inp = `<textarea id="${id}" name="${f.k}" rows="3">${esc(v ?? "")}</textarea>`;
  else if (f.t === "money") inp = `<input id="${id}" name="${f.k}" inputmode="numeric" value="${v != null && v !== "" ? esc(money(v)) : ""}"${req}>`;
  else inp = `<input id="${id}" name="${f.k}" type="${f.t || "text"}" value="${esc(v ?? "")}"${req}>`;
  return `<div class="field${f.full ? " full" : ""}"><label for="${id}">${esc(f.l)}</label>${inp}${f.hint ? `<small>${esc(f.hint)}</small>` : ""}</div>`;
}

/** Abre una hoja con un formulario. onSave(datos) devuelve una promesa o un texto de error. */
export function openForm(ctx, { titulo, fields, values = {}, onSave, guardar = "Guardar" }) {
  ctx.openSheet(`<h3>${esc(titulo)}</h3><form class="form" novalidate>${fields.map(f => fieldHTML(f, values[f.k] ?? (f.d === "today" ? ctx.today : f.d))).join("")}
    <p class="err" data-err></p><button class="btn btn-pri btn-big" type="submit" data-guardar>${esc(guardar)}</button></form>`, (sh, close) => {
    const F = sh.querySelector("form");
    F.querySelectorAll("input[inputmode=numeric]").forEach(i => i.addEventListener("blur", () => { const n = parseMoney(i.value); i.value = n != null ? money(n) : ""; }));
    let guardando = false;
    F.onsubmit = async e => {
      e.preventDefault();
      if (guardando) return;
      const out = {}, err = sh.querySelector("[data-err]"), btn = sh.querySelector("[data-guardar]");
      err.textContent = "";
      for (const f of fields) {
        const el = F.elements[f.k];
        if (f.t === "file") { out[f.k] = el.files && el.files[0] || null; continue; }
        let v = el.value.trim();
        if (f.t === "money") v = parseMoney(v); else if (f.t === "number") v = v === "" ? null : +v; else if (v === "") v = null;
        if (f.req && (v == null || v === "")) { sh.querySelector("[data-err]").textContent = `Falta: ${f.l}`; el.focus(); return; }
        out[f.k] = v;
      }
      guardando = true; btn.disabled = true; btn.textContent = "Guardando…";
      let r;
      try { r = await onSave(out); }
      catch (x) { r = "No se pudo guardar: " + mensaje(x); }
      guardando = false; btn.disabled = false; btn.textContent = guardar;
      if (typeof r === "string") { err.textContent = r; return; }
      close(); ctx.toast(ctx.store.offline ? "Guardado en el equipo: se enviará cuando haya señal" : "Guardado");
    };
  });
}

const obrasOpts = S => (S.obras || []).slice().sort((a, b) => (a.estado === "Terminada") - (b.estado === "Terminada") || String(a.nombre).localeCompare(String(b.nombre))).map(o => [o.id, o.nombre + (o.estado === "Terminada" ? " (terminada)" : "")]);
const clientesOpts = S => (S.clientes || []).slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))).map(c => [c.id, c.nombre]);

export function formGasto(ctx, values = {}) {
  const S = ctx.S;
  openForm(ctx, {
    titulo: "Nuevo gasto", values, fields: [
      { k: "total", l: "Monto total del documento", t: "money", req: 1, hint: "Factura o boleta: el total pagado, con IVA. Honorarios: el monto bruto" },
      { k: "documento", l: "Documento", t: "select", o: ["Factura", "Boleta", "Boleta de honorarios", "Sin documento"], d: "Factura" },
      { k: "obraId", l: "Obra", t: "select", o: obrasOpts(S), blank: "Sin obra" },
      { k: "categoria", l: "Categoría", t: "select", o: ["Materiales", "Mano de obra", "Productos para venta", "Transporte y combustible", "Herramientas y equipos", "Publicidad", "Administración", "Otros"], d: "Materiales" },
      { k: "proveedor", l: "Proveedor o persona", t: "text" },
      { k: "fecha", l: "Fecha del documento", t: "date", d: "today", req: 1 },
      { k: "folio", l: "N° de documento", t: "text" },
      { k: "descripcion", l: "Descripción", t: "text", full: 1 },
      { k: "foto", l: "Foto de la boleta o factura (opcional)", t: "file", full: 1 },
    ],
    onSave: async out => {
      if (!(out.total > 0)) return "El monto debe ser mayor que cero";
      const archivo = out.foto; delete out.foto;
      if (archivo) out.foto = await ctx.store.saveImage(await comprimir(archivo));
      if (out.categoria === "Mano de obra" && (out.documento === "Factura" || out.documento === "Boleta")) { out.documento = "Sin documento"; out.folio = null; }
      out.porRecibir = "No"; out.ivaManual = null; out.obraOrigenId = null;
      const gk = ctx.motor.gastoNum(out); out.monto = gk.neto; out.iva = gk.iva; out.ret = gk.ret;
      await ctx.store.add("gastos", out);
    },
  });
}
export function formCobro(ctx, values = {}) {
  openForm(ctx, {
    titulo: "Nuevo cobro", values, fields: [
      { k: "monto", l: "Monto total", t: "money", req: 1, hint: "Lo que paga el cliente, con IVA si lleva documento" },
      { k: "obraId", l: "Obra", t: "select", o: obrasOpts(ctx.S), blank: "Sin obra" },
      { k: "clienteId", l: "Cliente (si no hay obra)", t: "select", o: clientesOpts(ctx.S), blank: "Sin cliente" },
      { k: "estado", l: "Estado", t: "select", o: ["Pagado", "Pendiente"], d: "Pagado" },
      { k: "tipo", l: "Tipo", t: "select", o: ["Anticipo", "Estado de pago", "Saldo final", "Visita técnica", "Otro"], d: "Anticipo" },
      { k: "doc", l: "Documento", t: "select", o: ["Factura", "Boleta", "Sin documento"], d: "Factura" },
      { k: "medio", l: "Medio de pago", t: "select", o: ["Transferencia", "Flow (tarjeta)", "Efectivo", "Cheque", "Otro"], d: "Transferencia" },
      { k: "fecha", l: "Fecha de pago", t: "date", d: "today", hint: "Si está pendiente, déjala vacía" },
      { k: "vence", l: "Fecha esperada de pago", t: "date", hint: "Para cobros pendientes" },
      { k: "documento", l: "N° de documento (folio)", t: "text" },
    ],
    onSave: async out => {
      if (!(out.monto > 0)) return "El monto debe ser mayor que cero";
      if (out.estado === "Pendiente" && out.fecha === ctx.today) out.fecha = null;
      if (out.obraId) { const o = ctx.store.byId("obras", out.obraId); if (o && o.clienteId && !out.clienteId) out.clienteId = o.clienteId; }
      out.porEmitir = "No";
      await ctx.store.add("cobros", out);
    },
  });
}
export function formActividad(ctx, values = {}) {
  const tipo = values.tipo || "Visita técnica";
  openForm(ctx, {
    titulo: values.id ? "Editar actividad" : "Nueva actividad", values: { tipo, ...values }, fields: [
      { k: "titulo", l: "Actividad", t: "text", req: 1, full: 1 },
      { k: "tipo", l: "Tipo", t: "select", o: ["Visita técnica", "Inicio de obra", "Trabajo en obra", "Revisión de obra", "Entrega", "Seguimiento", "Compra de materiales", "Reunión", "Tarea", "Otro"] },
      { k: "fecha", l: "Fecha", t: "date", req: 1 },
      { k: "hora", l: "Hora de inicio", t: "time" },
      { k: "horaFin", l: "Hora de término", t: "time" },
      { k: "fechaFin", l: "Termina otro día (opcional)", t: "date", hint: "Para trabajos de varios días" },
      { k: "clienteId", l: "Cliente", t: "select", o: clientesOpts(ctx.S), blank: "Sin cliente" },
      { k: "obraId", l: "Obra", t: "select", o: obrasOpts(ctx.S), blank: "Sin obra" },
      { k: "direccion", l: "Dirección", t: "text", full: 1 },
      { k: "notas", l: "Notas", t: "area", full: 1 },
    ],
    onSave: async out => {
      if (out.fechaFin && out.fechaFin <= out.fecha) out.fechaFin = null;
      if (out.horaFin && out.hora && out.horaFin <= out.hora) return "La hora de término debe ser después del inicio";
      if (values.id) { await ctx.store.set("agenda", values.id, out); return; }
      const lista = PLANTILLAS[out.tipo];
      if (lista) out.checklist = lista.map(t => ({ t, ok: false }));
      if (out.tipo === "Visita técnica") out.cobroVisita = "Sin definir";
      out.hecho = false;
      await ctx.store.add("agenda", out);
    },
  });
}
export function formCliente(ctx, values = {}) {
  openForm(ctx, {
    titulo: "Nuevo cliente", values, fields: [
      { k: "nombre", l: "Nombre o razón social", t: "text", req: 1, full: 1 },
      { k: "tipo", l: "Tipo", t: "select", o: ["Persona", "Empresa", "Comunidad / edificio", "Inmobiliaria / constructora"], d: "Persona" },
      { k: "telefono", l: "Teléfono", t: "tel" },
      { k: "email", l: "Correo", t: "email" },
      { k: "comuna", l: "Comuna", t: "text" },
      { k: "direccion", l: "Dirección", t: "text", full: 1 },
    ],
    onSave: async out => { await ctx.store.add("clientes", out); },
  });
}

export function openQuick(ctx) {
  ctx.openSheet(`<h3 style="margin-bottom:16px">Agregar</h3><div class="quick">
    <button data-quick="gasto"><i>$</i>Gasto</button><button data-quick="cobro"><i>+</i>Cobro</button>
    <button data-quick="visita"><i>◷</i>Visita</button><button data-quick="cliente"><i>☺</i>Cliente</button></div>`, sh => {
    const F = { gasto: formGasto, cobro: formCobro, visita: c => formActividad(c, { tipo: "Visita técnica" }), cliente: formCliente };
    sh.querySelectorAll("[data-quick]").forEach(b => b.onclick = () => F[b.dataset.quick](ctx));
  });
}
