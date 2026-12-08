const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fmtDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });

export function today(d = new Date()) { return (globalThis.__TODAY) || fmtDay.format(d); }
function parts(iso) { const [y, m, d] = iso.split("-").map(Number); return { y, m, d }; }
export function addDays(iso, n) {
  const { y, m, d } = parts(iso);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function weekday(iso) { const { y, m, d } = parts(iso); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
export function money(n) {
  const v = Math.round(+n || 0), s = "$" + Math.abs(v).toLocaleString("es-CL").replace(/,/g, ".");
  return v < 0 ? "−" + s : s;
}
export function fdate(iso, long = false) {
  if (!iso) return "";
  const { m, d } = parts(iso);
  return long ? `${DIAS[weekday(iso)]} ${d} de ${MESES[m - 1]}` : `${d} ${MESES[m - 1].slice(0, 3)}`;
}
export function monthName(m) { return MESES[m - 1]; }
export function dayName(iso) { return DIAS[weekday(iso)]; }
export function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
export function fold(s) { return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
