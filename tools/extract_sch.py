"""Genera nueva/js/sch.js con los campos de las colecciones simples de la app actual (SCH de index.html)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests/golden"))
from make_old_harness import build
COLS = ["materiales", "productos", "ventas", "plantillas", "servicios", "equipo", "clientes", "cotizaciones", "obras", "cobros", "gastos", "solicitudes", "agenda"]
def main(out):
    build("/tmp/old_harness_sch.html")
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())
        pg.goto("file:///tmp/old_harness_sch.html"); pg.wait_for_timeout(600)
        sch = pg.evaluate("cols => { const o = {}; cols.forEach(c => { const s = __T.SCH[c]; o[c] = { label: s.label, one: s.one, filter: s.filter || null, fields: s.fields.map(f => { const x = {}; ['k','l','t','o','d','req','full','hint','ref'].forEach(k => { if (f[k] !== undefined) x[k] = f[k]; }); return x; }) }; }); return o; }", COLS)
        b.close()
    txt = "/* Generado por tools/extract_sch.py desde index.html (app actual). No editar a mano. */\nexport const SCH = " + json.dumps(sch, ensure_ascii=False, indent=1) + ";\n"
    pathlib.Path(out).write_text(txt, encoding="utf-8"); print("sch.js:", ", ".join(sch))
if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else ROOT / "nueva/js/sch.js")
