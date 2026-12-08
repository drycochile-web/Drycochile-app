"""Más → Marketing: embudo por página y canal, origen de clientes, accesos y resumen de resultados."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data()
    D.setdefault("marketing", [])
    D["marketing"] = [m for m in D["marketing"] if m.get("id") != "resumen"] + [{"id": "resumen", "actualizado": "2026-12-01", "periodo": "últimos 30 días", "metricas": [{"canal": "Google Ads", "nombre": "Clics", "valor": "123"}], "notas": ["Nota de prueba"]}]
    with sync_playwright() as p:
        b = p.chromium.launch(); calls = []
        ctx, pg, errs = open_app(b, base, D, calls)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/marketing']")
        pg.goto(base + "/nueva/#mas/marketing"); pg.wait_for_selector("[data-embudo]")
        n_todo = pg.locator("[data-embudo] tbody tr").count()
        assert n_todo > 0, "embudo vacío"
        pg.click("[data-per='90']"); pg.wait_for_selector("[data-per='90'].on")
        assert "Nota de prueba" in pg.inner_text("#view") and "123" in pg.inner_text("#view")
        assert pg.locator("a[href^='https://ads.google.com']").count() == 1
        assert not errs, errs
    print("PASS test_marketing")

if __name__ == "__main__":
    main()
