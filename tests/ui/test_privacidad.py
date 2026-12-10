"""Montos visibles por defecto (pedido de Nicolás, 10-12-2026): sin PIN. El botón del ojo arriba los oculta cuando quiere
mostrar la app a alguien, queda así al recargar, y se muestran de nuevo con el mismo botón o con «Mostrar», sin PIN."""
import hashlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(b"drycochile:2468").hexdigest()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        caja = lambda: pg.locator("#k-caja").inner_text().strip()
        pg.wait_for_selector("#k-caja")
        assert caja() != "••••••" and "$" in caja(), caja()                 # visibles aunque haya PIN privado guardado
        assert pg.locator("[data-unlock]").count() == 0
        btn = pg.locator("#btn-privado"); assert btn.get_attribute("aria-pressed") == "false" and btn.get_attribute("aria-label") == "Ocultar montos"
        btn.click(); pg.wait_for_timeout(200)
        assert caja() == "••••••" and btn.get_attribute("aria-pressed") == "true" and btn.get_attribute("aria-label") == "Mostrar montos"
        pg.reload(); pg.wait_for_selector("#k-caja"); assert caja() == "••••••"   # sigue oculto al volver a abrir
        # con montos ocultos, abrir un cobro avisa y no muestra nada
        pg.goto(base + "/nueva/#dinero/cobros"); pg.wait_for_timeout(300)
        if pg.locator("[data-cobrorow]").count():
            pg.locator("[data-cobrorow]").first.click(); pg.wait_for_timeout(200)
            assert pg.locator("[data-cobrohoja]").count() == 0 and "ojo" in pg.locator(".toast").inner_text()
        # «Mostrar» en la fila de montos ocultos: sin PIN
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("[data-unlock]"); assert "Mostrar" in pg.locator("[data-unlock]").inner_text()
        pg.click("[data-unlock]"); pg.wait_for_timeout(200)
        assert pg.locator("[name=pinpriv]").count() == 0 and caja() != "••••••"
        assert pg.locator("#btn-privado").get_attribute("aria-pressed") == "false"
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_privacidad")

main()
