"""Más → Análisis: rentabilidad por servicio, comuna y origen (con montos ocultos sin PIN) y registros duplicados."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data(); calls = []
    D["clientes"] += [{"id": "t-dup-1", "nombre": "Duplicado Prueba", "telefono": "+56 9 8888 7777"},
                      {"id": "t-dup-2", "nombre": "Otro Prueba", "telefono": "988887777"}]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/analisis']")
        pg.goto(base + "/nueva/#mas/analisis"); pg.wait_for_selector("[data-rent]")
        # montos visibles por defecto; con el ojo de arriba se ocultan (10-12-2026)
        assert "•" not in pg.locator("[data-rent]").inner_text()
        pg.click("#btn-privado"); pg.wait_for_timeout(200); assert "•" in pg.locator("[data-rent]").inner_text()
        pg.click("#btn-privado"); pg.wait_for_timeout(200)
        for k in ("servicio", "comuna", "origen"):
            pg.click(f"[data-dim={k}]"); pg.wait_for_selector(f"[data-rent][data-dim-on={k}]")
        pg.click("[data-todas]"); pg.wait_for_selector("[data-rent][data-alcance=todas]")
        dup = pg.locator("[data-dups]").inner_text()
        assert "Duplicado Prueba" in dup and "Otro Prueba" in dup, dup
        assert pg.locator("[data-dups] a[href='#comercial/clientes/t-dup-1']").count() == 1
        assert not [c for c in calls if c["fn"] in ("put", "del")]
        assert not errs, errs
        pg.screenshot(path="/tmp/analisis_390.png", full_page=True)
    print("PASS test_analisis")

if __name__ == "__main__":
    main()
