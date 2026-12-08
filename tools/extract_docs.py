"""Genera nueva/js/calc/docs.js copiando, sin cambios, de index.html (app anterior) el motor de PDF y los cálculos
de los cotizadores: cotización (cotTotals, buildCotPDF), costos y margen, Impelast, actas y fichas.
Así los PDF y los montos salen idénticos a la app anterior. Volver a correr si cambian en index.html."""
import re, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
s = (ROOT / "index.html").read_text(encoding="utf-8")
body = s[s.find("})();") + 5:]
ROOTS = ("exportXlsx,paqPDF,paqText,paqList,paqTot,buildCotPDF,cotTotals,cotFileName,nextCot,qpInit,qpTplFor,qpApplyTpl,qpSetClient,qpFromCot,qpFull,czInit,czCalc,czMats,czOn,sistList,"
         "ipInit,ipCalc,ipItems,ipRango,ipDefImp,ipDefManos,ipManosTxt,ksLoad,ksSim,ksCots,ksCost,ksMin,fichaPDF,buildFichaPDF,actaPDF").split(",")
EXTRA_EXPORTS = ["SERV", "SIST", "CZD", "IPT", "IPP", "IPK", "IPTXT", "IPSERV", "IPMANOS", "SERVMAP", "EMP", "obsFormat", "plItems", "sorter", "clean", "money", "num", "costoM2Data", "solServ", "ksLow", "matLinks", "mdHTML", "cobroNum", "solEtapas", "solPagina", "canalNorm", "canalCli", "cotProy"]
SKIP = {"fetch", "XLSX", "downloads", "toast", "byId", "qp", "cz", "ip", "ks", "czTouched", "ipTouched", "today", "toast", "render", "go", "save", "patch", "byId", "closeSheet", "openSheet", "esc", "header", "need", "secTitle", "add", "push", "m", "cb", "obj", "calcH", "thead", "rowMet"}
EXTRA_VARS = {"PDFDoc"}
IDN = re.compile(r'\b([A-Za-z_$][\w$]*)\b')

def scan(i, stop):
    """devuelve el índice donde termina la expresión: en `stop` a profundidad 0, fuera de cadenas y comentarios"""
    depth = 0; q = None; j = i
    while True:
        ch = body[j]
        if q:
            if ch == '\\': j += 2; continue
            if ch == q: q = None
        elif ch in '"\'`': q = ch
        elif ch == '/' and body[j + 1] == '/': j = body.index('\n', j); continue
        elif ch == '/' and body[j + 1] == '*': j = body.index('*/', j) + 2; continue
        elif ch == '/' and re.search(r'[(,=:\[!&|?{};+\-]\s*$|\breturn\s*$', body[max(0, j - 12):j]):
            j += 1; cls = False   # literal de expresión regular: se salta entero
            while True:
                c2 = body[j]
                if c2 == '\\': j += 2; continue
                if cls and c2 == ']': cls = False
                elif not cls and c2 == '[': cls = True
                elif not cls and c2 == '/': break
                j += 1
        elif ch in '{([': depth += 1
        elif ch in '})]':
            depth -= 1
            if depth == 0 and stop == '}' and ch == '}': return j + 1
        elif ch == ';' and depth == 0 and stop == ';': return j + 1
        elif ch == '\n' and depth == 0 and stop == ';' and j > i + 5: return j
        j += 1

funcs, vars_, protos = {}, {}, {}
for m in re.finditer(r'(?m)^[ \t]*function ([A-Za-z_$][\w$]*)\s*\(', body): funcs.setdefault(m.group(1), m.start())
for m in re.finditer(r'(?m)^var ([A-Za-z_$][\w$]*)\s*=', body): vars_.setdefault(m.group(1), m.start())
for m in re.finditer(r'(?m)^[ \t]*([A-Za-z_$][\w$]*)\.prototype\.', body): protos.setdefault(m.group(1), []).append(m.start())

def src(n):
    if n in funcs: p = funcs[n]; return body[p:scan(body.index('{', p), '}')].strip()
    p = vars_[n]; return body[p:scan(p, ';')].strip().rstrip(';') + ';'
seen, stack = [], list(ROOTS) + EXTRA_EXPORTS
while stack:
    n = stack.pop()
    if n in seen or n in SKIP or (n not in funcs and n not in vars_): continue
    seen.append(n)
    code = src(n) + "".join(body[p:scan(p, ';')] for p in protos.get(n, []))
    code = re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', '""', code)
    refs = {v for v in re.findall(r'[(,]\s*([A-Za-z_$][\w$]*)\s*(?=[,)])', code) if v in funcs}   # funciones pasadas por nombre, ej. .map(obraRes)
    for idn in refs | set(re.findall(r'\b([A-Za-z_$][\w$]*)\s*\(', code)) | {v for v in IDN.findall(code) if re.fullmatch(r'[A-Z][A-Z0-9_]+', v) or v in EXTRA_VARS}:
        if idn not in seen and (idn in funcs or idn in vars_): stack.append(idn)
order = sorted(seen, key=lambda n: (n not in vars_, funcs.get(n, vars_.get(n, 0))))
parts = []
for n in order:
    parts.append(src(n))
    for p in protos.get(n, []): parts.append(body[p:scan(p, ';')].strip())
EXPORTS = ROOTS + [n for n in EXTRA_EXPORTS if n in seen]
out = f"""/* Generado por tools/extract_docs.py desde index.html (app anterior). No editar a mano.
   Motor de PDF y cálculos de los cotizadores, idénticos a la app anterior. La fecha de hoy entra como parámetro. */
export function makeDocs(opts = {{}}) {{
  var __today = opts.today, S = opts.S || {{}};
  ["obras","gastos","cobros","ventas","cotizaciones","clientes","materiales","productos","agenda","solicitudes","fijos","movcaja","fotos","plantillas","servicios","guias","equipo","config"].forEach(function(c){{if(!Array.isArray(S[c]))S[c]=[]}});  /* colecciones vacías: la planilla no trae las que no tienen filas */
  function today(){{return __today||iso(new Date())}}
  var downloads = opts.downloads || null;
  var fetch = opts.fetch || globalThis.fetch;  var XLSX = opts.XLSX || globalThis.XLSX;  /* fotos «img/…»: la app nueva las pide a la planilla */  /* {{save({{filename,data}})}}: la app nueva descarga o comparte el PDF */
  function toast(m){{opts.toast && opts.toast(m)}}
  function byId(c,id){{return (S[c]||[]).filter(function(x){{return x.id===id}})[0]||null}}
  var qp=null,cz=null,czTouched=false,ip=null,ipTouched=false,ks=null;
  function esc(s){{return String(s==null?"":s).replace(/[&<>"']/g,function(c){{return {{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}}[c]}})}}
{chr(10).join(parts)}
  return {{ {", ".join(EXPORTS)},
    get qp(){{return qp}}, set qp(v){{qp=v}}, get cz(){{return cz}}, set cz(v){{cz=v}}, get ip(){{return ip}}, set ip(v){{ip=v}}, get ks(){{return ks}}, set ks(v){{ks=v}},
    tocarCz(){{czTouched=true}}, tocarIp(){{ipTouched=true}} }};
}}
"""
dest = pathlib.Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "nueva/js/calc/docs.js"
dest.write_text(out, encoding="utf-8")
print(len(seen), "piezas:", ", ".join(sorted(seen)))
