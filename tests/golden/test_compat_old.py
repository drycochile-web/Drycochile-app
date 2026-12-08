"""Compatibilidad: una actividad editada en la app nueva (horaFin, fechaFin, checklist) se abre en la app actual sin errores."""
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from make_old_harness import build
FIX = pathlib.Path(os.environ.get("DRYCO_FIXTURES", "/home/claude/dryco-fixtures"))

def main():
    data = json.loads((FIX / "data.json").read_text())
    a = {"id": "t-visita-vina", "titulo": "Visita técnica, Edificio Prueba", "tipo": "Visita técnica", "fecha": "2026-12-09", "hora": "15:30", "direccion": "Av. Libertad 1200, Viña del Mar"}
    data["agenda"].append(a)
    a.update({"horaFin": "16:30", "fechaFin": "2026-12-10", "checklist": [{"t": "Medir m²", "ok": True}, {"t": "Fotos del estado", "ok": False}], "cobroVisita": "Sí", "hecho": True})
    build("/tmp/old_harness.html")
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())
        pg.add_init_script("window.__TODAY='2026-12-08'")
        pg.goto("file:///tmp/old_harness.html"); pg.wait_for_timeout(800)
        pg.evaluate("d=>{var S=__T.S;Object.keys(d).forEach(function(c){if(Array.isArray(S[c])){S[c].length=0;d[c].forEach(function(x){S[c].push(x)})}})}", data)
        pg.evaluate("()=>{__T.unlock();__T.go('agenda')}"); pg.wait_for_timeout(500)
        html = pg.content()
        # la app actual lista próximas: la visita (hecha, fecha 09-12 futura) debe aparecer
        assert "Edificio Prueba" in html, "la actividad no aparece en la agenda de la app actual"
        pg.evaluate("()=>{var g=document.getElementById('gate');if(g)g.remove()}")
        pg.locator("text=Edificio Prueba").first.click(timeout=5000); pg.wait_for_timeout(500)
        assert pg.locator("text=Visita técnica, Edificio Prueba").count() >= 1
        b.close()
    assert not errs, errs
    print("PASS test_compat_old")
if __name__ == "__main__":
    main()
