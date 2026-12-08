"""Más → Usuarios y respaldo: lista de usuarios, validación del PIN, guardar con saveUser y respaldo en Drive."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data()
    with sync_playwright() as p:
        b = p.chromium.launch()
        calls = []
        ctx, pg, errs = open_app(b, base, D, calls, sandbox=False)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/usuarios']")
        pg.goto(base + "/nueva/#mas/usuarios"); pg.wait_for_selector("[data-usedit=u-prueba]")
        assert "(tú)" not in pg.locator("[data-usedit=u-prueba]").inner_text()
        pg.click("[data-usnew]"); pg.fill("#us_n", "Nuevo Prueba"); pg.fill("#us_p", "12")
        pg.click("[data-ussave]"); assert "4 a 8" in pg.locator("[data-uerr]").inner_text()
        pg.fill("#us_p", "4321"); pg.click("[data-ussave]"); pg.wait_for_selector("[data-usnew]")
        sv = [c for c in calls if c["fn"] == "saveUser"]
        assert sv and json.loads(sv[-1]["args"][1])["nombre"] == "Nuevo Prueba" and sv[-1]["args"][2] == "4321", sv
        pg.click("[data-backup]"); pg.wait_for_selector("[data-impmsg] a[href*='drive.google.com']")
        bk = [c for c in calls if c["fn"] == "saveFile"]
        assert bk and bk[-1]["args"][1].startswith("Respaldo app DrycoChile") and bk[-1]["args"][3] == "application/json", bk
        assert not errs, errs
        ctx.close()
        # un rol limitado no ve la sección
        calls = []
        ctx, pg, errs = open_app(b, base, D, calls, rol="Equipo")
        pg.goto(base + "/nueva/#mas/usuarios"); pg.wait_for_timeout(500)
        assert not [c for c in calls if c["fn"] == "listUsers"]
        assert not errs, errs
    print("PASS test_usuarios")

if __name__ == "__main__":
    main()
