"""Maquetas de la app nueva: secciones presentes, sin palabras prohibidas, capturas a 390 y 1280."""
import pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
PAGE = ROOT / "nueva" / "mockups" / "index.html"
SECS = ["m-hoy", "m-agenda-semana", "m-agenda-mes", "m-agenda-dia", "m-actividad", "m-mas-menu"]
PROHIBIDAS = ["sin costo", "gratis", "sin compromiso", "imagen referencial", "imagen real de proyecto", "anticorrosivo"]
def main():
    assert PAGE.exists(), f"no existe {PAGE}"
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in [(390, 844), (1280, 800)]:
            pg = b.new_page(viewport={"width": w, "height": h})
            errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto(PAGE.as_uri()); pg.wait_for_timeout(300)
            for s in SECS:
                assert pg.query_selector("#" + s), f"falta #{s}"
            txt = pg.inner_text("body").lower()
            for x in PROHIBIDAS:
                assert x not in txt, f"palabra prohibida: {x}"
            assert not errs, errs
            for s in SECS:
                pg.locator("#" + s).screenshot(path=f"/tmp/mock_{s}_{w}.png")
            pg.close()
        b.close()
    print("PASS test_mockups")
if __name__ == "__main__":
    main()
