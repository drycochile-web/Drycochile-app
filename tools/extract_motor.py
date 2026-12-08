"""Genera nueva/js/calc/motor.js copiando, sin cambios, las funciones de cálculo de index.html (app actual).
Así el motor nuevo usa exactamente las mismas reglas. Volver a correr si cambian los cálculos de index.html."""
import re, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
s = (ROOT / "index.html").read_text(encoding="utf-8")
body = s[s.find("})();") + 5:]
ROOTS = ["obraCalc", "obraRes", "porCobrarRes", "cobTramos", "contaMes", "misMes", "proyCaja", "gastoNum", "costoPrev", "costoReal", "pagado", "cierreEst", "revAnual", "misAnio", "flowPend", "flowRate", "idpcRate", "fijosEst", "fijoNum", "fijoGastos", "fijoAplica", "fijoAnual", "mesLabel", "ksCost", "embudo", "cajaMes", "cajaAcum", "f29Dec"]
SKIP = {"today"}
defs = {}
for m in re.finditer(r'(?m)^\s*function ([A-Za-z_$][\w$]*)\s*\(', body): defs.setdefault(m.group(1), m.start())
def extract(pos):
    i = body.index('{', pos); depth = 0; j = i; q = None
    while True:
        ch = body[j]
        if q:
            if ch == '\\': j += 2; continue
            if ch == q: q = None
        elif ch in '"\'`': q = ch
        elif ch == '/' and body[j + 1] == '/': j = body.index('\n', j); continue
        elif ch == '{': depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0: return body[pos:j + 1].strip()
        j += 1
seen, stack = [], list(ROOTS)
while stack:
    n = stack.pop()
    if n in seen or n not in defs: continue
    seen.append(n)
    for idn in set(re.findall(r'\b([A-Za-z_$][\w$]*)\s*\(', extract(defs[n]))):
        if idn in defs and idn not in seen: stack.append(idn)
def var_src(name):
    m = re.search(r'(?m)^var ' + re.escape(name) + r'=.*?;\s*$', body)
    if not m: sys.exit("var no encontrada: " + name)
    return m.group(0).strip()
cols = re.search(r'(?m)^var S=\{([^}]*)\}', body).group(1)
names = re.findall(r'([A-Za-z_$][\w$]*):\[\]', cols)
funcs = "\n".join(extract(defs[n]) for n in sorted(seen) if n not in SKIP)
out = f"""/* Generado por tools/extract_motor.py desde index.html (app actual). No editar a mano.
   Mismas reglas de cálculo que la app actual; el estado y la fecha de hoy entran como parámetros. */
const COLS = {names!r};
export function makeMotor(S, opts = {{}}) {{
  S = S || {{}};
  COLS.forEach(function (c) {{ if (!Array.isArray(S[c])) S[c] = []; }});
  var __today = opts.today;
  {var_src("IVA")}
  {var_src("OB_ACT")}
  {var_src("KS_PRE")}
  {var_src("CIERRE")}
  function today(){{return __today||iso(new Date())}}
{funcs}
  return {{ S: S, {", ".join(n for n in ROOTS)} }};
}}
"""
dest = pathlib.Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "nueva/js/calc/motor.js"
dest.write_text(out, encoding="utf-8")
print("motor.js:", len(seen) - len(SKIP & set(seen)), "funciones")
