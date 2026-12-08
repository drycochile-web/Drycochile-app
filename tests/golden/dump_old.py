"""Corre la app actual (arnés) con los datos de referencia y guarda sus cifras en golden.json."""
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from make_old_harness import build
FIX = pathlib.Path(os.environ.get("DRYCO_FIXTURES", "/home/claude/dryco-fixtures"))
TODAY = os.environ.get("DRYCO_TODAY", "2026-12-08")
def meses(desde="2025-10", hasta=TODAY[:7]):
    y, m = map(int, desde.split("-")); out = []
    while f"{y:04d}-{m:02d}" <= hasta:
        out.append(f"{y:04d}-{m:02d}"); m += 1
        if m == 13: y, m = y + 1, 1
    return out
def main():
    data = json.loads((FIX / "data.json").read_text())
    build("/tmp/old_harness.html")
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())
        pg.add_init_script(f"window.__TODAY={json.dumps(TODAY)}")
        pg.goto("file:///tmp/old_harness.html"); pg.wait_for_timeout(800)
        pg.evaluate("d=>{var S=__T.S;Object.keys(d).forEach(function(c){if(Array.isArray(S[c])){S[c].length=0;d[c].forEach(function(x){S[c].push(x)})}})}", data)
        pg.evaluate("()=>__T.unlock()")
        g = pg.evaluate("""ms=>{var T=__T,S=T.S,o={meses:{},conta:{},obras:{}};
          ms.forEach(function(m){o.meses[m]=T.misMes(m);o.conta[m]=T.contaMes(m)});
          S.obras.forEach(function(x){o.obras[x.id]={calc:T.obraCalc(x),res:T.obraRes(x)}});
          o.porCobrar=T.porCobrarRes();o.tramos=T.cobTramos();o.proy=T.proyCaja();
          return JSON.parse(JSON.stringify(o))}""", meses())
        g["today"] = TODAY
        b.close()
    if errs: print("pageerror:", errs[:5])
    (FIX / "golden.json").write_text(json.dumps(g, ensure_ascii=False, indent=1))
    print("golden.json:", len(g["meses"]), "meses,", len(g["obras"]), "obras, errores:", len(errs))
if __name__ == "__main__":
    main()
