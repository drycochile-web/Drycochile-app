"""Más → Biblioteca técnica: guías con su contenido, búsqueda, ficha de servicio en PDF y fichas de materiales."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data(); calls = []
    D["guias"].append({"id": "t-guia", "titulo": "Guía Prueba Fragüe", "servicio": "Terrazas", "resumen": "Resumen de prueba", "contenido": "## Paso uno\n- punto a\n- punto b\n\n| A | B |\n|---|---|\n| 1 | 2 |", "url": "https://drycochile.cl/"})
    D["servicios"].append({"id": "t-serv", "nombre": "Servicio Prueba", "titulo": "Servicio Prueba", "resumen": "Ficha de prueba", "problemas": "Filtraciones", "solucion": "Sellado", "proceso": "Paso 1\nPaso 2", "fotos": ""})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/biblioteca']")
        pg.goto(base + "/nueva/#mas/biblioteca"); pg.wait_for_selector("[data-bib]")
        pg.fill("#bibq", "guia prueba frague"); pg.wait_for_timeout(200)
        assert pg.locator("[data-guia]").count() == 1
        pg.click("[data-guia=t-guia]"); pg.wait_for_selector(".md table")
        assert "punto a" in pg.locator(".md").inner_text()
        pg.fill("#bibq", "servicio prueba"); pg.wait_for_timeout(200)
        with pg.expect_download() as dl:
            pg.click("[data-ficha=t-serv]:not([data-share])")
        assert dl.value.suggested_filename.endswith(".pdf"), dl.value.suggested_filename
        assert not errs, errs
    print("PASS test_biblioteca")

if __name__ == "__main__":
    main()
