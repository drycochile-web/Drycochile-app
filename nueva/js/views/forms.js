/* Formularios: hoja genérica y carga rápida (gasto, cobro, visita, cliente).
   Campos y valores por defecto iguales a la app actual, para que los documentos tengan la misma forma. */
import { previstoAnticipo } from "../calc/obras.js";
import { esc, money } from "../util.js";
import { PLANTILLAS, avisoChoque } from "../calc/agenda.js";
import { comprimir } from "../foto.js";

const opt = (L, v) => L.map(o => Array.isArray(o) ? o : [o, o]).map(([k, n]) => `<option value="${esc(k)}"${String(v ?? "") === String(k) ? " selected" : ""}>${esc(n)}</option>`).join("");
export function mensaje(e) { const m = String(e && e.message || e); return /PERM/.test(m) ? "tu tipo de acceso no permite este cambio" : /espacio/.test(m) ? m : m === "NET" ? "sin conexión" : "revisa tu conexión e inténtalo de nuevo"; }
export const parseMoney = s => { const d = String(s ?? "").replace(/[^\d-]/g, ""); return d ? +d : null; };

function fieldHTML(f, v) {
  const req = f.req ? " required" : "", id = "f_" + f.k;
  let inp;
  if (f.t === "multi") inp = `<div class="multi" id="${id}" data-multi="${f.k}">${(f.o || []).map(([k, n]) => `<label><input type="checkbox" value="${esc(k)}"${[].concat(v || []).includes(k) ? " checked" : ""}> ${esc(n)}</label>`).join("") || `<span class="d">Sin opciones</span>`}</div>`;
  else if (f.t === "select") inp = `<select id="${id}" name="${f.k}"${req}>${f.blank ? `<option value="">${esc(f.blank)}</option>` : ""}${opt(f.o, v)}</select>`;
  else if (f.t === "file") inp = `<input id="${id}" name="${f.k}" type="file" accept="image/*"${f.varias ? " multiple" : ""}>`;   /* sin «capture»: el teléfono deja elegir entre cámara y galería */
  else if (f.t === "list") inp = `<input id="${id}" name="${f.k}" value="${esc([].concat(v || []).join(", "))}">`;
  else if (f.t === "area") inp = `<textarea id="${id}" name="${f.k}" rows="3">${esc(v ?? "")}</textarea>`;
  else if (f.t === "money") inp = `<input id="${id}" name="${f.k}" inputmode="numeric" value="${v != null && v !== "" ? esc(money(v)) : ""}"${req}>`;
  else inp = `<input id="${id}" name="${f.k}" type="${f.t === "money" ? "text" : f.t || "text"}" value="${esc(v ?? "")}"${req}>`;
  return `<div class="field${f.full ? " full" : ""}"><label for="${id}">${esc(f.l)}</label>${inp}${f.hint ? `<small>${esc(f.hint)}</small>` : ""}</div>`;
}

/** Abre una hoja con un formulario. onSave(datos) devuelve una promesa o un texto de error. */
export function openForm(ctx, { titulo, fields, values = {}, onSave, guardar = "Guardar", onMount, extra = "" }) {
  ctx.openSheet(`<h3>${esc(titulo)}</h3><form class="form" novalidate>${fields.map(f => fieldHTML(f, values[f.k] ?? (f.d === "today" ? ctx.today : f.d))).join("")}
    <p class="err" data-err></p><button class="btn btn-pri btn-big" type="submit" data-guardar>${esc(guardar)}</button>${extra}</form>`, (sh, close) => {
    const F = sh.querySelector("form");
    if (onMount) onMount(sh, close);
    F.querySelectorAll("input[inputmode=numeric]").forEach(i => i.addEventListener("blur", () => { const n = parseMoney(i.value); i.value = n != null ? money(n) : ""; }));
    let guardando = false;
    /* lee el formulario; con validar = true se detiene en el primer campo obligatorio vacío */
    const leer = validar => {
      const out = {}, err = sh.querySelector("[data-err]");
      for (const f of fields) {
        const el = F.elements[f.k];
        if (f.t === "file") { out[f.k] = f.varias ? [...(el.files || [])] : (el.files && el.files[0] || null); if (validar && f.req && !(f.varias ? out[f.k].length : out[f.k])) { err.textContent = `Falta: ${f.l}`; return null; } continue; }
        if (f.t === "multi") { out[f.k] = [...sh.querySelectorAll(`[data-multi="${f.k}"] input:checked`)].map(i => i.value); continue; }
        if (f.t === "list") { const t = el.value.trim(); out[f.k] = t ? t.split(",").map(x => x.trim()).filter(Boolean) : []; continue; }
        let v = el.value.trim();
        if (f.t === "money") v = parseMoney(v); else if (f.t === "number") v = v === "" ? null : +v; else if (v === "") v = null;
        if (validar && f.req && (v == null || v === "")) { err.textContent = `Falta: ${f.l}`; el.focus(); return null; }
        out[f.k] = v;
      }
      return out;
    };
    const inicial = leer(false);   /* lo que mostraba el formulario al abrir: sirve para guardar solo lo que cambió */
    F.onsubmit = async e => {
      e.preventDefault();
      if (guardando) return;
      const err = sh.querySelector("[data-err]"), btn = sh.querySelector("[data-guardar]");
      err.textContent = "";
      const out = leer(true); if (!out) return;
      guardando = true; btn.disabled = true; btn.textContent = "Guardando…";
      let r;
      try { r = await onSave(out, inicial); }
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
    titulo: values.cotizacionId ? "Gasto de la visita" : "Nuevo gasto", values, fields: [
      { k: "total", l: "Monto total del documento", t: "money", req: 1, hint: "Factura o boleta: el total pagado, con IVA. Honorarios: el monto bruto" },
      ...(values.fijoId ? [] : [{ k: "pagado", l: "¿Ya se pagó?", t: "select", o: [["Sí", "Sí, ya se pagó"], ["No", "No, es un gasto previsto"]], d: "Sí", hint: "Un gasto previsto no cuenta en caja, contabilidad ni F29 hasta que lo confirmes" }]),
      { k: "documento", l: "Documento", t: "select", o: ["Factura", "Boleta", "Boleta de honorarios", "Sin documento"], d: "Factura" },
      ...(values.cotizacionId ? [] : [{ k: "obraId", l: "Obra", t: "select", o: obrasOpts(S), blank: "Sin obra" }]),   /* gasto de una visita técnica: va a su cotización, no a una obra */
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
      if (values.fijoId) out.fijoId = values.fijoId;
      if (values.cotizacionId) { out.cotizacionId = values.cotizacionId; out.obraId = null; }
      const gk = ctx.motor.gastoNum(out); out.monto = gk.neto; out.iva = gk.iva; out.ret = gk.ret;
      const previsto = out.pagado === "No"; delete out.pagado;
      if (previsto) { out.previsto = true; out.fechaPrevista = out.fecha || null; out.fecha = null; }   /* mejora C */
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
      if (values.cotizacionId) out.cotizacionId = values.cotizacionId;
      await ctx.store.add("cobros", out);
    },
  });
}
/* cliente de una solicitud: el asociado o uno nuevo con su origen (igual que solCliente de la app anterior) */
export async function clienteDeSolicitud(ctx, r) {
  if (r.clienteId && ctx.store.byId("clientes", r.clienteId)) return r.clienteId;
  const tipo = { "Comunidad o edificio": "Comunidad / edificio", "Comunidad": "Comunidad / edificio", "Empresa": "Empresa", "Empresa o industria": "Empresa" }[r.tipoCliente] || "Persona";
  const id = await ctx.store.add("clientes", { nombre: r.nombre || "Sin nombre", tipo, telefono: r.telefono || null, email: r.email || null, comuna: r.comuna || null, direccion: null, contacto: null, rut: null, origen: r.canal || r.origen || "Solicitud", notas: "Desde la solicitud del " + (r.fecha || "") + "." });
  await ctx.store.set("solicitudes", r.id, { clienteId: id });
  return id;
}
export function formActividad(ctx, values = {}, { onSaved } = {}) {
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
      /* mejora E: si a menos de 90 minutos hay otra actividad, o una obra inicia o se entrega ese día, avisa; se guarda igual */
      const av = avisoChoque(ctx.S, out, values.id), avisar = () => { if (av) setTimeout(() => ctx.toast(av), 60); };
      if (values.id) { await ctx.store.set("agenda", values.id, out); avisar(); return; }
      const lista = PLANTILLAS[out.tipo];
      if (lista) out.checklist = lista.map(t => ({ t, ok: false }));
      if (out.tipo === "Visita técnica") out.cobroVisita = "Sin definir";
      out.hecho = false;
      await ctx.store.add("agenda", out);
      if (onSaved) await onSaved(out);
      avisar();
    },
  });
}
export function formCliente(ctx, values = {}) {
  openForm(ctx, {
    titulo: values.id ? "Editar cliente" : "Nuevo cliente", values, fields: [
      { k: "nombre", l: "Nombre o razón social", t: "text", req: 1, full: 1 },
      { k: "tipo", l: "Tipo", t: "select", o: ["Persona", "Empresa", "Comunidad / edificio", "Inmobiliaria / constructora"], d: "Persona" },
      { k: "contacto", l: "Persona de contacto", t: "text" },
      { k: "rut", l: "RUT", t: "text" },
      { k: "telefono", l: "Teléfono", t: "tel" },
      { k: "email", l: "Correo", t: "email" },
      { k: "comuna", l: "Comuna", t: "text" },
      { k: "direccion", l: "Dirección", t: "text", full: 1 },
      { k: "notas", l: "Notas", t: "area", full: 1 },
    ],
    onSave: async out => { if (values.id) await ctx.store.set("clientes", values.id, out); else await ctx.store.add("clientes", out); },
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

/* ---------- formularios de obra ---------- */
export function formPrevisto(ctx, o) {
  const ant = previstoAnticipo(o);
  if (ant != null) {   /* regla de Nicolás: el previsto es el neto del anticipo; aquí solo se reparte la mano de obra */
    const pct = o.anticipoPct != null && o.anticipoPct !== "" ? +o.anticipoPct : 60;
    return openForm(ctx, {
      titulo: "Costo previsto de la obra", values: { moPrevista: o.moPrevista }, fields: [
        { k: "moPrevista", l: "De eso, mano de obra", t: "money", full: 1, hint: `El costo previsto es el anticipo: ${pct} % del neto, ${money(ant)}. Cambia solo si cambia el neto o el anticipo de la obra.` },
      ],
      onSave: async out => {
        if (out.moPrevista != null && out.moPrevista > ant) return "La mano de obra no puede ser mayor que el costo previsto";
        await ctx.store.set("obras", o.id, { costoPrevisto: ant, moPrevista: out.moPrevista });
      },
    });
  }
  openForm(ctx, {
    titulo: "Costo previsto de la obra", values: { costoPrevisto: o.costoPrevisto, moPrevista: o.moPrevista }, fields: [
      { k: "costoPrevisto", l: "Costo previsto neto", t: "money", req: 1, full: 1, hint: "Esta obra no tiene neto ni anticipo: escribe materiales, mano de obra y otros, sin IVA" },
      { k: "moPrevista", l: "De eso, mano de obra", t: "money", full: 1 },
    ],
    onSave: async out => {
      if (!(out.costoPrevisto > 0)) return "El costo previsto debe ser mayor que cero";
      if (out.moPrevista != null && out.moPrevista > out.costoPrevisto) return "La mano de obra no puede ser mayor que el costo previsto";
      await ctx.store.set("obras", o.id, { costoPrevisto: out.costoPrevisto, moPrevista: out.moPrevista });
    },
  });
}
export function formManoObra(ctx, o) {
  const eq = (ctx.S.equipo || []).filter(e => e.activo !== "No");
  openForm(ctx, {
    titulo: "Pago de mano de obra", values: {}, fields: [
      { k: "proveedor", l: "Persona", t: "text", req: 1, full: 1, hint: eq.length ? "Equipo: " + eq.map(e => e.nombre).join(", ") : "" },
      { k: "dias", l: "Días", t: "number", req: 1 },
      { k: "valorDia", l: "Valor por día", t: "money", req: 1 },
      { k: "fecha", l: "Fecha de pago", t: "date", d: "today", req: 1 },
      { k: "descripcion", l: "Detalle", t: "text", full: 1 },
    ],
    onSave: async out => {
      const total = Math.round((+out.dias || 0) * (+out.valorDia || 0));
      if (!(total > 0)) return "Escribe los días y el valor por día";
      const g = { documento: "Sin documento", fecha: out.fecha, total, proveedor: out.proveedor, categoria: "Mano de obra", obraId: o.id, descripcion: out.descripcion || `${out.dias} ${+out.dias === 1 ? "día" : "días"}`, dias: +out.dias, valorDia: out.valorDia, porRecibir: "No", ivaManual: null, obraOrigenId: null, folio: null };
      const gk = ctx.motor.gastoNum(g); g.monto = gk.neto; g.iva = gk.iva; g.ret = gk.ret;
      await ctx.store.add("gastos", g);
    },
  });
}
export function formAdicional(ctx, o, adicional) {
  openForm(ctx, {
    titulo: "Adicional aprobado por el cliente", values: {}, fields: [
      { k: "desc", l: "Qué se agrega", t: "text", req: 1, full: 1 },
      { k: "neto", l: "Valor neto", t: "money", req: 1, full: 1, hint: "Se suma al valor de la obra y a lo que se cobra" },
    ],
    onSave: async out => {
      const p = adicional(o, { desc: out.desc, neto: out.neto, fecha: ctx.today });
      if (!p) return "El valor debe ser mayor que cero";
      await ctx.store.set("obras", o.id, p);
    },
  });
}
export function formBitacora(ctx, o) {
  openForm(ctx, {
    titulo: "Registro de bitácora", values: {}, fields: [
      { k: "tipo", l: "Tipo de registro", t: "select", o: ["Humedad del soporte", "Prueba de agua", "Termografía", "Consumo de material", "Avance", "Incidencia", "Nota"], d: "Avance" },
      { k: "fecha", l: "Fecha", t: "date", d: "today", req: 1 },
      { k: "valor", l: "Medición o resultado", t: "text", hint: "Ej: 3,8 %, 48 h sin filtración, 2,0 kg/m²" },
      { k: "nota", l: "Detalle", t: "area", full: 1 },
    ],
    onSave: async out => { await ctx.store.add("bitacora", { ...out, obraId: o.id }); },
  });
}
export function formFoto(ctx, o) {
  openForm(ctx, {
    titulo: "Fotos de la obra", values: {}, guardar: "Subir fotos", fields: [
      { k: "etapa", l: "Etapa", t: "select", o: ["Antes", "Proceso", "Después"], d: "Proceso" },
      { k: "archivo", l: "Fotos (puedes elegir varias)", t: "file", varias: 1, full: 1 },
    ],
    onSave: async out => {
      if (!out.archivo.length) return "Elige o toma al menos una foto";
      if (out.archivo.length > 12) return "Sube hasta 12 fotos por vez";
      for (const f of out.archivo) {
        const src = await ctx.store.saveImage(await comprimir(f));
        await ctx.store.add("fotos", { obraId: o.id, etapa: out.etapa, fecha: ctx.today, src, autor: (ctx.store.user && ctx.store.user.nombre) || "" });
      }
    },
  });
}
