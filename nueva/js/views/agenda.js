/* Agenda: vistas día, semana, mes y lista; arrastrar para mover; ficha con acciones y lista de terreno. */
import { esc, fdate, addDays, weekday, dayName, monthName } from "../util.js";
import { expandir, conflictos, enlaces, region, PLANTILLAS, avisoChoque } from "../calc/agenda.js";
import { descartada } from "../calc/estados.js";
import { formActividad } from "./forms.js";
import { eliminar } from "./registros.js";
import { atrasadas } from "../calc/edicion.js";
import { visitaDeActividad } from "../calc/comercial.js";
import { bloqueMes, bloqueTodos } from "./previstos.js";
import { descartarActividad } from "./descartar.js";

const H0 = 7, H1 = 20;
const VISTAS = [["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"], ["lista", "Lista"]];
const lunes = d => addDays(d, -((weekday(d) + 6) % 7));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const hh = h => +String(h).split(":")[0];
const evHTML = (a, extra = "", txt) => `<div class="ev${extra}" data-id="${esc(a.id)}" data-tipo="${esc(TIPOS.includes(a.tipo) ? a.tipo : "Otro")}" title="${esc(a.titulo)}">${txt ?? esc((a.hora ? a.hora + " " : "") + (a.titulo || ""))}</div>`;
const TIPOS = ["Visita técnica", "Inicio de obra", "Trabajo en obra", "Revisión de obra", "Entrega", "Seguimiento", "Compra de materiales"];
/* si el título parte con el tipo («Visita técnica · Cliente»), se muestra lo que sigue: el color ya dice el tipo */
export const corto = t => { const p = String(t || "").split(" · "); return p[1] && /^(Visita técnica|Inicio de obra|Entrega|Seguimiento|Tentativo|Reunión|Tarea)$/i.test(p[0]) ? (/^Tentativo$/i.test(p[0]) ? p.slice(0, 2).join(" · ") : p[1]) : p[0]; };

function parse(sub, today) {
  const [v, x] = String(sub || "").split("/");
  if (v === "a") return { vista: "ficha", id: x };
  const vista = VISTAS.some(([k]) => k === v) ? v : (globalThis.innerWidth >= 700 ? "semana" : "dia");
  return { vista, dia: /^\d{4}-\d{2}-\d{2}$/.test(x || "") ? x : today };
}

/* ---------- vistas ---------- */
function vDia(S, dia, conf) {
  const occ = expandir(S.agenda, dia, dia).map(o => o.act);
  const sinHora = occ.filter(a => !a.hora), conH = occ.filter(a => a.hora).sort((a, b) => a.hora.localeCompare(b.hora));
  let html = sinHora.length ? `<div class="allday">${sinHora.map(a => evHTML(a, a.hecho ? " done" : "")).join("")}</div>` : "";
  html += `<div class="cal-day">`;
  for (let h = H0; h <= H1; h++) {
    const here = conH.filter(a => hh(a.hora) === h || (h === H0 && hh(a.hora) < H0) || (h === H1 && hh(a.hora) > H1));
    let travel = "";
    here.forEach(a => {
      const prev = conH[conH.indexOf(a) - 1];
      if (prev && region(prev.direccion) && region(a.direccion) && region(prev.direccion) !== region(a.direccion)) travel = `<div class="travel">Traslado ${region(a.direccion) === "V" ? "a la V Región" : "a Santiago"}, cerca de 1 h 30</div>`;
    });
    html += `<div class="slot" data-dia="${dia}" data-hora="${h}"><div class="h">${h}:00</div><div class="c">${travel}${here.map(a => evHTML(a, (conf.has(a.id) ? " conflict" : "") + (a.hecho ? " done" : ""), `${esc(a.titulo || "")}<small>${esc([a.hora + (a.horaFin ? " a " + a.horaFin : ""), a.direccion].filter(Boolean).join(", "))}</small>`)).join("")}</div></div>`;
  }
  return html + `</div>`;
}
function vSemana(S, dia, today, conf) {
  const d0 = lunes(dia), dias = Array.from({ length: 7 }, (_, i) => addDays(d0, i));
  const occ = expandir(S.agenda, d0, dias[6]);
  let h = `<div class="cal-week"><div></div>${dias.map(d => `<div class="dh${d === today ? " today" : ""}">${dayName(d).slice(0, 3)}<b>${+d.slice(8)}</b></div>`).join("")}`;
  h += `<div class="hr">día</div>${dias.map(d => `<div class="cell allcell" data-dia="${d}">${occ.filter(o => o.dia === d && (!o.act.hora || !o.primero)).map(o => evHTML(o.act, o.act.hecho ? " done" : "", esc(corto(o.act.titulo)))).join("")}</div>`).join("")}`;
  for (let hr = H0; hr <= H1; hr++) {
    h += `<div class="hr">${hr}</div>` + dias.map(d => `<div class="cell" data-dia="${d}" data-hora="${hr}">${occ.filter(o => o.dia === d && o.primero && o.act.hora && (hh(o.act.hora) === hr || (hr === H0 && hh(o.act.hora) < H0) || (hr === H1 && hh(o.act.hora) > H1))).map(o => evHTML(o.act, (conf.has(o.act.id) ? " conflict" : "") + (o.act.hecho ? " done" : ""), esc(o.act.hora + " " + corto(o.act.titulo)))).join("")}</div>`).join("");
  }
  return h + `</div><p class="hint">Arrastra una actividad a otro día u hora para moverla. En el celular, mantén presionado y arrastra.</p>`;
}
function vMes(S, dia, today) {
  const m = dia.slice(0, 7), d0 = lunes(m + "-01"), dias = Array.from({ length: 42 }, (_, i) => addDays(d0, i));
  const occ = expandir(S.agenda, dias[0], dias[41]);
  return `<div class="cal-month">${["L", "M", "M", "J", "V", "S", "D"].map(x => `<div class="wd">${x}</div>`).join("")}${dias.map(d => `<div class="d${d.slice(0, 7) !== m ? " out" : ""}${d === today ? " today" : ""}" data-dia="${d}"><span class="n">${+d.slice(8)}</span>${celdaMes(occ.filter(o => o.dia === d))}</div>`).join("")}</div>`;
}
/* En el mes: primero lo que dura varios días, luego por hora; hasta 3 y «+N». */
function celdaMes(L) {
  const o = L.slice().sort((x, y) => (!!y.act.fechaFin - !!x.act.fechaFin) || String(x.act.hora || "99").localeCompare(String(y.act.hora || "99")));
  return o.slice(0, 3).map(x => evHTML(x.act, (x.primero ? "" : " cont") + (x.act.hecho ? " done" : ""), esc(corto(x.act.titulo)))).join("") + (o.length > 3 ? `<span class="masev">+${o.length - 3}</span>` : "");
}
function vLista(S, today, ro) {
  const pend = atrasadas(S, today);
  const occ = expandir(S.agenda, today, addDays(today, 60)).filter(o => o.primero || o.dia === today);
  const fila = (a, dia) => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="mark" style="background:var(--t-${tv(a.tipo)})"></div><span class="time">${esc(a.hora || "")}</span><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc([a.tipo, a.direccion].filter(Boolean).join(", "))}</div></div>${a.descartada ? '<span class="pill">Descartada</span>' : a.hecho ? '<span class="pill ok">Hecha</span>' : ""}</a>`;
  /* atrasadas: se descartan desde la lista, sin abrirlas */
  const filaAtr = a => `<div class="item"><div class="mark" style="background:var(--t-${tv(a.tipo)})"></div><a class="body" href="#agenda/a/${esc(a.id)}" style="color:inherit;text-decoration:none"><div class="t">${esc(a.titulo)}</div><div class="d">${esc([cap(fdate(a.fecha)), a.tipo, a.direccion].filter(Boolean).join(", "))}</div></a>${ro ? "" : `<button class="btn act" data-descartaract="${esc(a.id)}">Descartar</button>`}</div>`;
  let h = pend.length ? `<div class="sec">Atrasadas</div><div class="list">${pend.map(filaAtr).join("")}</div>` : "";
  let cur = "";
  for (const o of occ) {
    if (o.dia !== cur) { h += (cur ? "</div>" : "") + `<div class="sec">${o.dia === today ? "Hoy" : o.dia === addDays(today, 1) ? "Mañana" : cap(fdate(o.dia, true))}</div><div class="list">`; cur = o.dia; }
    h += fila(o.act, o.dia);
  }
  return h + (cur ? "</div>" : "") + (!occ.length && !pend.length ? `<div class="list"><div class="item"><div class="body"><div class="d">Nada agendado. Usa «Nueva actividad» para agregar una visita, un inicio o una entrega.</div></div></div>` : "");
}
const tv = t => ({ "Visita técnica": "visita", "Inicio de obra": "inicio", "Trabajo en obra": "trabajo", "Revisión de obra": "revision", "Entrega": "entrega", "Seguimiento": "seguimiento", "Compra de materiales": "compra" }[t] || "otro");

/* ---------- ficha ---------- */
function ficha(ctx, a) {
  const S = ctx.S, cl = (S.clientes || []).find(c => c.id === a.clienteId) || null;
  const E = enlaces(a, cl), vc = ctx.limitado ? null : visitaDeActividad(S, a);
  const choques = conflictos(S.agenda, a.fecha).filter(p => p.includes(a.id)).map(p => S.agenda.find(x => x.id === (p[0] === a.id ? p[1] : p[0]))).filter(Boolean);
  const otraRegion = !!region(a.direccion) && expandir(S.agenda, a.fecha, a.fecha).some(o => o.act.id !== a.id && o.act.hora && region(o.act.direccion) && region(o.act.direccion) !== region(a.direccion));
  const lista = a.checklist || (PLANTILLAS[a.tipo] || []).map(t => ({ t, ok: false }));
  const btn = (k, u, txt, ico) => u ? `<a data-a="${k}" href="${esc(u)}" target="_blank" rel="noopener">${ico}${txt}</a>` : `<a data-a="${k}" aria-disabled="true" class="off">${ico}${txt}</a>`;
  const I = { tel: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>', map: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>', wa: '<svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>', cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M9 14h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' };
  return `<span class="pill" style="background:var(--blue-soft);color:var(--ink-action)">${esc(a.tipo || "Actividad")}</span>
    ${a.descartada ? ' <span class="pill">Descartada</span>' : ""}<h3 style="margin-top:8px">${esc(a.titulo)}</h3>
    <div class="meta">${esc(cap(fdate(a.fecha, true)))}${a.fechaFin ? " al " + esc(fdate(a.fechaFin, true)) : ""}${a.hora ? ", " + esc(a.hora) + (a.horaFin ? " a " + esc(a.horaFin) : "") : ""}${a.direccion ? "<br>" + esc(a.direccion) : ""}${cl ? "<br>" + esc(cl.nombre) : ""}</div>
    ${choques.length ? `<div class="warnbox" style="margin-top:12px"><span>Choca con ${choques.map(x => `«${esc(corto(x.titulo))}» (${esc(x.hora)})`).join(" y ")}${choques.some(x => region(x.direccion) && region(a.direccion) && region(x.direccion) !== region(a.direccion)) ? ". Considera el traslado entre Santiago y la V Región" : ""}.</span></div>`
      : (otraRegion && a.hora ? `<div class="okbox" style="margin-top:12px"><span>Hay tiempo para el traslado entre Santiago y la V Región.</span></div>` : "")}
    <div class="actions">${btn("tel", E.tel, "Llamar", I.tel)}${btn("maps", E.maps, "Cómo llegar", I.map)}${btn("wa", E.whatsapp, "Confirmar", I.wa)}${btn("gcal", E.gcal, "Calendario", I.cal)}</div>
    ${vc ? `<a class="btn btn-big" data-visgastos href="#comercial/cotizaciones/${esc(vc.id)}" style="margin-bottom:12px">Gastos de la visita, COT ${esc(vc.numero || "")}</a>` : ""}
    ${E.waze ? `<p class="hint" style="margin:-4px 0 12px"><a data-a="waze" href="${esc(E.waze)}" target="_blank" rel="noopener">Abrir en Waze</a></p>` : ""}
    ${lista.length ? `<div style="font-weight:700">En terreno</div><ul class="check">${lista.map((it, i) => `<li data-chk="${i}" role="checkbox" aria-checked="${!!it.ok}" tabindex="0"><span class="box${it.ok ? " on" : ""}">${it.ok ? "✓" : ""}</span>${esc(it.t)}</li>`).join("")}</ul>` : ""}
    ${a.notas ? `<details class="notas"><summary>Notas</summary><p>${esc(a.notas)}</p></details>` : ""}
    ${ctx.ro ? "" : `<div class="row2">${a.hecho ? `<button class="btn btn-big" data-pendiente>Marcar como pendiente</button>` : `<button class="btn btn-pri btn-big" data-hecha>Marcar como hecha</button>`}<button class="btn btn-big" data-editar>Editar</button></div><p style="text-align:center;margin:14px 0 0">${a.hecho ? "" : `<button class="linkbtn" data-descartar>Descartar</button> · `}<button class="linkbtn" data-eliminar style="color:var(--bad)">Eliminar actividad</button></p>`}`;
}
function abrirFicha(ctx, a) {
  const nog = () => ctx.toast("No se pudo guardar. Revisa tu conexión.");
  const vuelta = () => history.replaceState(null, "", "#agenda/dia/" + a.fecha);
  ctx.openSheet(ficha(ctx, a), sh => {
    if (ctx.ro) return;
    sh.querySelectorAll("[data-chk]").forEach(li => {
      const tog = () => {
        const lista = (a.checklist || (PLANTILLAS[a.tipo] || []).map(t => ({ t, ok: false }))).map(x => ({ ...x }));
        lista[+li.dataset.chk].ok = !lista[+li.dataset.chk].ok;
        ctx.store.set("agenda", a.id, { checklist: lista }).catch(nog);
      };
      li.onclick = tog; li.onkeydown = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); tog(); } };
    });
    const h = sh.querySelector("[data-hecha]");
    if (h) h.onclick = () => {
      if (a.tipo !== "Visita técnica") { ctx.store.set("agenda", a.id, { hecho: true }).catch(nog); return; }
      sh.innerHTML = `<div class="grab"></div><h3>¿Cobraste la visita?</h3><p class="meta">${esc(a.titulo)}</p><div class="row2" style="margin-top:16px"><button class="btn btn-pri btn-big" data-cobro="Sí">Sí</button><button class="btn btn-big" data-cobro="No">No</button></div>`;
      sh.querySelectorAll("[data-cobro]").forEach(b => b.onclick = () => ctx.store.set("agenda", a.id, { hecho: true, cobroVisita: b.dataset.cobro }).catch(nog));
    };
    const p = sh.querySelector("[data-pendiente]"); if (p) p.onclick = () => ctx.store.set("agenda", a.id, { hecho: false, descartada: null }).catch(nog);
    const dc = sh.querySelector("[data-descartar]"); if (dc) dc.onclick = () => { history.replaceState(null, "", "#agenda/dia/" + a.fecha); ctx.closeLayer(); descartarActividad(ctx, a); };
    sh.querySelector("[data-eliminar]").onclick = () => { history.replaceState(null, "", "#agenda/dia/" + a.fecha); eliminar(ctx, "agenda", a); };
    sh.querySelector("[data-editar]").onclick = () => { history.replaceState(null, "", "#agenda/dia/" + a.fecha); formActividad(ctx, { ...a }); };
  }, vuelta);
}

/* ---------- nueva actividad, también desde cliente, solicitud o cotización ---------- */
function nueva(ctx, dia) {
  const S = ctx.S;
  ctx.openSheet(`<h3 style="margin-bottom:16px">Nueva actividad</h3><div class="quick">
    <button data-desde="blanco"><i>+</i>En blanco</button><button data-desde="cliente"><i>☺</i>Desde un cliente</button>
    <button data-desde="solicitud"><i>✉</i>Desde una solicitud</button><button data-desde="cotizacion"><i>✓</i>Desde cotización aceptada</button></div>`, sh => {
    sh.querySelectorAll("[data-desde]").forEach(b => b.onclick = () => {
      const k = b.dataset.desde;
      if (k === "blanco") return formActividad(ctx, {});
      const L = k === "cliente" ? S.clientes.map(c => [c.id, c.nombre]).sort((x, y) => String(x[1]).localeCompare(String(y[1])))
        : k === "solicitud" ? S.solicitudes.filter(s => s.estado !== "Descartada").map(s => [s.id, `${s.nombre}${s.comuna ? ", " + s.comuna : ""}`])
        : S.cotizaciones.filter(c => c.estado === "Aceptada").map(c => [c.id, `COT ${c.numero} ${nombreCli(S, c.clienteId) || c.cliente || ""}`]);
      ctx.openSheet(`<h3>${{ cliente: "Elige el cliente", solicitud: "Elige la solicitud", cotizacion: "Elige la cotización aceptada" }[k]}</h3>
        <div class="form"><div class="field full"><select name="desdeId">${L.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("")}</select></div>
        <button class="btn btn-pri btn-big" data-seguir style="grid-column:span 2">Seguir</button></div>`, s2 => {
        s2.querySelector("[data-seguir]").onclick = () => formActividad(ctx, prefill(S, k, s2.querySelector("[name=desdeId]").value));
      });
    });
  });
}
const nombreCli = (S, id) => ((S.clientes || []).find(c => c.id === id) || {}).nombre;
function prefill(S, k, id) {
  if (k === "cliente") { const c = S.clientes.find(x => x.id === id) || {}; return { tipo: "Visita técnica", titulo: `Visita técnica, ${c.nombre || ""}`, clienteId: c.id, direccion: [c.direccion, c.comuna].filter(Boolean).join(", ") || null }; }
  if (k === "solicitud") { const s = S.solicitudes.find(x => x.id === id) || {}; return { tipo: "Visita técnica", titulo: `Visita técnica, ${s.nombre || ""}`, clienteId: s.clienteId || null, direccion: s.comuna || null, notas: [s.telefono ? "Teléfono: " + s.telefono : "", (s.servicios || []).length ? "Servicios: " + [].concat(s.servicios).join(", ") : "", s.m2 ? s.m2 + " m²" : ""].filter(Boolean).join("\n") || null }; }
  const c = S.cotizaciones.find(x => x.id === id) || {}, o = S.obras.find(x => x.cotizacionId === c.id || (x.cotizaciones || []).includes(c.id)) || {}, cl = S.clientes.find(x => x.id === c.clienteId) || {};
  return { tipo: "Inicio de obra", titulo: `Inicio de obra, COT ${c.numero || ""} ${cl.nombre || ""}`.trim(), clienteId: c.clienteId || null, obraId: o.id || null, direccion: [o.direccion || cl.direccion, o.comuna || cl.comuna].filter(Boolean).join(", ") || null };
}

/* ---------- arrastrar (escuchas de documento instaladas una sola vez) ---------- */
let DR = null, st = null, instalado = false;
function finDrag() { if (st) { clearTimeout(st.timer); st.el.classList.remove("dragging"); document.body.classList.remove("drag-on"); } st = null; }
function instalarArrastre() {
  if (instalado) return; instalado = true;
  document.addEventListener("pointerdown", e => {
    if (!DR || !DR.root.isConnected) return;
    const el = e.target.closest && e.target.closest(".ev[data-id]");
    if (!el || !DR.root.contains(el) || e.button > 0) return;
    const src = el.closest("[data-dia]");
    st = { el, id: el.dataset.id, src: src && src.dataset.dia, x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", on: false };
    if (st.touch) st.timer = setTimeout(() => { if (st) { st.on = true; el.classList.add("dragging"); document.body.classList.add("drag-on"); } }, 400);
  });
  document.addEventListener("pointermove", e => {
    if (!st) return;
    const d = Math.hypot(e.clientX - st.x, e.clientY - st.y);
    if (!st.on) { if (st.touch) { if (d > 10) finDrag(); return; } if (d > 6) { st.on = true; st.el.classList.add("dragging"); document.body.classList.add("drag-on"); } }
    if (st && st.on) e.preventDefault();
  }, { passive: false });
  document.addEventListener("pointerup", e => {
    if (!st || !DR) return;
    const s = st, ctx = DR.ctx; finDrag();
    if (!s.on || ctx.ro) { if (!s.on) location.hash = "#agenda/a/" + s.id; return; }
    const tg = document.elementFromPoint(e.clientX, e.clientY);
    const cell = tg && tg.closest("[data-dia]"); if (!cell) return;
    const a = ctx.store.byId("agenda", s.id); if (!a) return;
    /* se corre la diferencia entre el día arrastrado y el día donde se suelta (sirve para actividades de varios días) */
    const delta = Math.round((Date.parse(cell.dataset.dia) - Date.parse(s.src || a.fecha)) / 864e5);
    const nd = addDays(a.fecha, delta), upd = { fecha: nd };
    if (a.fechaFin) upd.fechaFin = addDays(a.fechaFin, delta);
    const oh = a.hora ? hh(a.hora) : null;
    if (cell.dataset.hora && a.hora && oh >= H0 && oh <= H1) {
      const dm = (+cell.dataset.hora - oh) * 60;
      const mv = h => { const [x, y] = h.split(":").map(Number), t = x * 60 + y + dm; return t >= 0 && t < 1440 ? String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0") : null; };
      if (dm) { const h1 = mv(a.hora), h2 = a.horaFin ? mv(a.horaFin) : ""; if (h1 && h2 !== null) { upd.hora = h1; if (a.horaFin) upd.horaFin = h2; } }
    }
    if (nd === a.fecha && !upd.hora) return;
    ctx.store.set("agenda", s.id, upd).catch(() => ctx.toast("No se pudo mover. Revisa tu conexión."));
    const av = avisoChoque(DR.ctx.S, { ...a, ...upd }, a.id);   /* mejora E: solo avisa */
    ctx.toast("Actividad movida al " + fdate(nd, true) + (upd.hora || a.hora ? ", " + (upd.hora || a.hora) : "") + (av ? ". " + av.replace(/ Se guardó igual\.$/, "") : ""));
  });
  document.addEventListener("pointercancel", finDrag);
  /* con el arrastre activo, el dedo no desplaza la página (si no, el navegador cancela el arrastre) */
  document.addEventListener("touchmove", e => { if (st && st.on) e.preventDefault(); }, { passive: false });
}

/* descartadas o canceladas (mejora B): fuera del calendario y de pendientes; aquí se ven las de los últimos 30 días en adelante */
function descartadasHTML(ctx) {
  const desde = addDays(ctx.today, -30), L = ((ctx.raw || ctx.S).agenda || []).filter(a => descartada(a) && (a.fecha || "") >= desde).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  if (!L.length) return "";
  return `<details class="card" data-descartadas style="margin:var(--sp-3) var(--sp-4)"><summary class="pad">Descartadas <span class="mini">${L.length}</span></summary><div class="list">${L.map(a => `<a class="item linkrow" href="#agenda/a/${esc(a.id)}"><div class="body"><div class="t">${esc(a.titulo)}</div><div class="d">${esc([cap(fdate(a.fecha)), a.hora, a.tipo].filter(Boolean).join(", "))}</div></div><span class="pill">Descartada</span></a>`).join("")}</div></details>`;
}

export function vAgenda(root, ctx, sub) {
  const S = ctx.S, P = parse(sub, ctx.today);
  if (!S.agenda) S.agenda = [];
  let vista = P.vista, dia = P.dia, act = null;
  if (vista === "ficha") { act = S.agenda.find(a => a.id === P.id) || ctx.store.byId("agenda", P.id); vista = "dia"; dia = act ? act.fecha : ctx.today; }   /* una descartada no sale en el calendario, pero su ficha se abre */
  const conf = new Set(conflictos(S.agenda, dia).flat());
  const paso = { dia: 1, semana: 7, mes: 0, lista: 0 }[vista];
  const mover = n => vista === "mes" ? (() => { const [y, m] = dia.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 10); })() : addDays(dia, n * paso);
  const titulo = vista === "dia" ? cap(fdate(dia, true)) : vista === "semana" ? `Semana del ${+lunes(dia).slice(8)} de ${monthName(+lunes(dia).slice(5, 7))}` : vista === "mes" ? cap(monthName(+dia.slice(5, 7))) + " " + dia.slice(0, 4) : "Próximas";
  root.innerHTML = `<div class="ag-head"><h2>${esc(titulo)}</h2>
    <div class="seg" role="tablist">${VISTAS.map(([k, n]) => `<button role="tab" aria-selected="${k === vista}" class="${k === vista ? "on" : ""}" data-v="${k}">${n}</button>`).join("")}</div>
    <div class="agnav">${vista !== "lista" ? `<button class="btn" data-mv="-1" aria-label="Anterior">‹</button><button class="btn" data-hoy>Hoy</button><button class="btn" data-mv="1" aria-label="Siguiente">›</button>` : ""}${ctx.ro ? "" : `<button class="btn btn-pri" data-nueva>Nueva actividad</button>`}</div></div>
    <div data-vista="${vista}">${vista === "dia" ? vDia(S, dia, conf) : vista === "semana" ? vSemana(S, dia, ctx.today, new Set(expandir(S.agenda, lunes(dia), addDays(lunes(dia), 6)).flatMap(o => conflictos(S.agenda, o.dia).flat()))) : vista === "mes" ? vMes(S, dia, ctx.today) + bloqueMes(S, dia.slice(0, 7)) : vLista(S, ctx.today, ctx.ro) + descartadasHTML(ctx) + bloqueTodos(S)}</div>`;
  root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => ctx.go(`#agenda/${b.dataset.v}/${dia}`));
  root.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => ctx.go(`#agenda/${vista}/${mover(+b.dataset.mv)}`));
  const hb = root.querySelector("[data-hoy]"); if (hb) hb.onclick = () => ctx.go(`#agenda/${vista}/${ctx.today}`);
  const nb = root.querySelector("[data-nueva]"); if (nb) nb.onclick = () => nueva(ctx, dia);
  root.querySelectorAll("[data-descartaract]").forEach(b => b.onclick = () => { const a = ctx.store.byId("agenda", b.dataset.descartaract); if (a) descartarActividad(ctx, a); });
  if (vista === "mes") root.querySelectorAll(".cal-month .d").forEach(c => c.addEventListener("click", e => { if (!e.target.closest(".ev")) ctx.go(`#agenda/dia/${c.dataset.dia}`); }));
  DR = { root, ctx }; instalarArrastre();
  if (act) abrirFicha(ctx, act);
}
