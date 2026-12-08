"""Luz verde: la app nueva es la principal. Mismo ícono (raíz) y misma sesión que la app actual; la actual queda de respaldo."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, mock_endpoint, TODAY

def ctx_page(b, D, calls, init=""):
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    ctx.add_init_script(f"globalThis.__TODAY={json.dumps(TODAY)};" + init)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.route("https://cdnjs.cloudflare.com/**", lambda r: r.abort())
    mock_endpoint(pg, D, calls)
    return ctx, pg, errs

def main():
    srv, base = serve(); D = data()
    with sync_playwright() as p:
        b = p.chromium.launch()
        # 1. con la sesión de la app actual (dryco_tok) entra directo, sin pedir PIN, y en modo real
        calls = []
        ctx, pg, errs = ctx_page(b, D, calls, "try{localStorage.setItem('dryco_tok','TOKVIEJO')}catch(e){}")
        pg.goto(base + "/nueva/"); pg.wait_for_selector("#view[data-route=hoy]", timeout=8000)
        assert pg.locator("#login").is_hidden()
        assert pg.locator("#sandbox").is_hidden(), "en producción no debe verse el modo prueba"
        ga = [c for c in calls if c["fn"] == "getAll"]; assert ga and ga[0]["args"][0] == "TOKVIEJO", ga
        assert not errs, errs
        ctx.close()
        # 2. al entrar con PIN en la app nueva, la app actual (respaldo) también queda con la sesión
        calls = []
        ctx, pg, errs = ctx_page(b, D, calls)
        pg.goto(base + "/nueva/"); pg.fill("#pin", "1234"); pg.click("#entrar"); pg.wait_for_selector("#view[data-route=hoy]")
        assert pg.evaluate("() => localStorage.getItem('dryco_tok')") == "TOK"
        # 3. el ícono (raíz, sin sección) abre la app nueva
        pg.goto(base + "/"); pg.wait_for_url("**/nueva/**", timeout=8000)
        pg.wait_for_selector("#view[data-route=hoy]")
        # 4. lo que aún vive en la app anterior se abre ahí, con botón para volver
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("[data-legacy]")
        hrefs = [a.get_attribute("href") for a in pg.locator("[data-legacy]").all()]
        assert hrefs and all(h.startswith("../?desde=nueva#") for h in hrefs), hrefs
        pg.goto(base + "/?desde=nueva#cotpdf"); pg.wait_for_selector("#dn-volver", timeout=8000)
        assert "/nueva/" in pg.locator("#dn-volver").get_attribute("href")
        assert pg.url.endswith("#cotpdf"), pg.url
        # 5. la app anterior completa sigue disponible como respaldo (con sección explícita no redirige)
        pg.goto(base + "/#panel"); pg.wait_for_timeout(800)
        assert "/nueva/" not in pg.url, pg.url
        assert not errs, errs
    print("PASS test_luzverde")

if __name__ == "__main__":
    main()
