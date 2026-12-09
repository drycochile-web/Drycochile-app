/* ---------- agenda → Google Calendar al instante ----------
   Al guardar o eliminar una actividad en la app, su evento se crea, se actualiza o se borra en el calendario de la cuenta.
   Mismo formato y misma marca «[app:ID|SELLO]» que la tarea que sincroniza cada hora, que queda como respaldo.
   Un solo sentido: los cambios se hacen en la app. Solo toca eventos con la marca de esa actividad.
   Si el calendario falla, guardar en la app no se ve afectado. Para apagarlo: CAL.ACTIVO = false. */
var CAL = { ACTIVO: true, TZ: 'America/Santiago', APP: 'https://app.drycochile.cl/nueva/#agenda', FIRMA: 'Sincronizado desde la app DrycoChile. Los cambios se hacen en la app.' };
function calDia_(s, n) { var p = String(s).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) + (n || 0) * 864e5).toISOString().slice(0, 10); }
function calFechaOk_(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}$/.test(s) && calDia_(s, 0) === s; }
function calHora_(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
/* cuándo va la actividad en el calendario; null si no tiene fecha válida */
function calCuando_(a) {
  if (!a || !calFechaOk_(a.fecha)) return null;
  var fin = calFechaOk_(a.fechaFin) && a.fechaFin > a.fecha ? a.fechaFin : a.fecha, h = calHora_(a.hora), hf = calHora_(a.horaFin);
  if (!h) return { dia: true, ini: a.fecha, fin: calDia_(fin, 1) };
  if (hf > h) return { dia: false, ini: a.fecha + ' ' + h, fin: fin + ' ' + hf };
  var min = (+h.slice(0, 2)) * 60 + (+h.slice(3)) + 60;
  if (min >= 1440) { fin = calDia_(fin, 1); min -= 1440; }
  return { dia: false, ini: a.fecha + ' ' + h, fin: fin + ' ' + ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2) };
}
function calTitulo_(a) { return (a.hecho === true ? '✓ ' : '') + String(a.titulo || a.tipo || 'Actividad'); }
function calTexto_(id, a, sello) {
  var n = String(a.notas || ''); if (n.length > 1500) n = n.slice(0, 1500) + '…';
  return 'Tipo: ' + String(a.tipo || '') + '\n\n' + (n ? n + '\n\n' : '') + 'Ver en la app: ' + CAL.APP + '\n' + CAL.FIRMA + '\n[app:' + id + '|' + (sello || '-') + ']';
}
function calFecha_(s) { return Utilities.parseDate(s, CAL.TZ, 'yyyy-MM-dd HH:mm'); }
/* día para un evento de día completo: mediodía, para que el día sea el mismo en cualquier zona horaria del script */
function calDiaJs_(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); }
/* eventos de esta actividad: los busca en los días de la fecha anterior y de la nueva; si no aparece, en todo el calendario */
function calBuscar_(cal, id, actividades, amplio) {
  var marca = '[app:' + id + '|', vistos = {}, out = [];
  function ver(evs) { evs.forEach(function (e) { var k = e.getId(); if (!vistos[k] && String(e.getDescription() || '').indexOf(marca) >= 0) { vistos[k] = 1; out.push(e); } }); }
  actividades.forEach(function (a) {
    var w = calCuando_(a); if (!w) return;
    ver(cal.getEvents(calFecha_(calDia_(w.ini.slice(0, 10), -1) + ' 00:00'), calFecha_(calDia_(w.fin.slice(0, 10), 2) + ' 00:00')));
  });
  if (!out.length && amplio) { var h = new Date().getTime(); ver(cal.getEvents(new Date(h - 400 * 864e5), new Date(h + 800 * 864e5), { search: id })); }
  return out;
}
function calSync_(id, viejo, nuevo, sello) {
  if (!CAL.ACTIVO) return;
  try {
    var w = calCuando_(nuevo); if (!w) return;
    var cal = CalendarApp.getDefaultCalendar(), evs = calBuscar_(cal, id, [viejo, nuevo], !!viejo), ev = evs[0];
    var titulo = calTitulo_(nuevo), lugar = String(nuevo.direccion || ''), texto = calTexto_(id, nuevo, sello), unDia = w.dia && calDia_(w.ini, 1) === w.fin;
    for (var i = 1; i < evs.length; i++) evs[i].deleteEvent();
    if (!ev) {
      var op = { description: texto, location: lugar };
      if (!w.dia) cal.createEvent(titulo, calFecha_(w.ini), calFecha_(w.fin), op);
      else if (unDia) cal.createAllDayEvent(titulo, calDiaJs_(w.ini), op);
      else cal.createAllDayEvent(titulo, calDiaJs_(w.ini), calDiaJs_(w.fin), op);
      return;
    }
    if (ev.getTitle() !== titulo) ev.setTitle(titulo);
    if (w.dia) { if (unDia) ev.setAllDayDate(calDiaJs_(w.ini)); else ev.setAllDayDates(calDiaJs_(w.ini), calDiaJs_(w.fin)); }
    else { var a = calFecha_(w.ini), b = calFecha_(w.fin); if (ev.isAllDayEvent() || ev.getStartTime().getTime() !== a.getTime() || ev.getEndTime().getTime() !== b.getTime()) ev.setTime(a, b); }
    if (String(ev.getLocation() || '') !== lugar) ev.setLocation(lugar);
    ev.setDescription(texto);
  } catch (e) { console.error('calendario: ' + (e && e.message || e)); }
}
function calBorrar_(id, viejo) {
  if (!CAL.ACTIVO) return;
  try { calBuscar_(CalendarApp.getDefaultCalendar(), id, [viejo], true).forEach(function (e) { e.deleteEvent(); }); }
  catch (e) { console.error('calendario: ' + (e && e.message || e)); }
}
