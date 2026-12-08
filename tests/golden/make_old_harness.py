"""Genera una copia de index.html (app actual) con today() controlable y funciones expuestas en window.__T."""
import sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "index.html"
def build(out):
    s = SRC.read_text(encoding="utf-8")
    a = "function today(){return iso(new Date())}"
    if a not in s: sys.exit("no encontré today() en index.html")
    s = s.replace(a, "function today(){return window.__TODAY||iso(new Date())}", 1)
    b = "\ngo();start();\n"
    if s.count(b) != 1: sys.exit("no encontré go();start(); único en index.html")
    expo = ("\nwindow.__T={S:S,obraCalc:obraCalc,obraRes:obraRes,porCobrarRes:porCobrarRes,cobTramos:cobTramos,"
            "misMes:misMes,contaMes:contaMes,proyCaja:proyCaja,go:function(r,a){location.hash='#'+r;go()},"
            "unlock:function(){privOpen=true},SCH:SCH};")
    s = s.replace(b, expo + b, 1)
    pathlib.Path(out).write_text(s, encoding="utf-8")
if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "/tmp/old_harness.html")
