"""Acceso por rol, igual que la app anterior: Equipo, Solo lectura, Ventas y Terreno ven solo agenda, servicios, Acrimper, ventas y tarjeta."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve()
    with sync_playwright() as p:
        b = p.chromium.launch()
        for rol in ("Equipo", "Solo lectura", "Ventas", "Terreno"):
            D = with_all(data()); calls = []
            ctx, pg, errs = open_app(b, base, D, calls, rol=rol, login=False)
            pg.fill("#pin", "1234"); pg.click("#entrar"); pg.wait_for_selector("#view[data-route=agenda]", timeout=8000)
            vis = [a.inner_text().strip() for a in pg.locator(".tabbar a").all() if a.is_visible()]
            assert vis == ["Agenda", "Más"], (rol, vis)
            assert pg.locator("#fab").is_hidden(), rol
            for r in ("hoy", "obras", "dinero", "comercial", "comercial/cotizaciones", "mas/cambios", "mas/c/materiales", "mas/c/equipo"):
                pg.goto(base + "/nueva/#" + r); pg.wait_for_timeout(250)
                assert pg.locator("#view").get_attribute("data-route") == "agenda", (rol, r)
            pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("[data-salir]")
            txt = pg.locator("#view").inner_text()
            for no in ("Comercial", "Materiales", "Registro de cambios", "Cotizador", "Marketing", "Usuarios", "Equipo", "Biblioteca", "Simulador"):
                assert no not in txt, (rol, no)
            for si in ("Servicios", "Acrimper", "Ventas", "Mi tarjeta", "Salir"):
                assert si in txt, (rol, si)
            pg.goto(base + "/nueva/#mas/c/servicios"); pg.wait_for_selector("[data-col=servicios]")
            pg.click("#btn-buscar"); pg.fill("#q", "Prueba"); pg.wait_for_timeout(250)
            tipos = {t.inner_text() for t in pg.locator(".res .d").all()}
            assert tipos <= {"Agenda"}, (rol, tipos)
            assert not errs, errs
            ctx.close()
        # el administrador sigue viendo todo
        D = with_all(data()); calls = []
        ctx, pg, errs = open_app(b, base, D, calls)
        vis = [a.inner_text().strip() for a in pg.locator(".tabbar a").all() if a.is_visible()]
        assert vis == ["Hoy", "Agenda", "Obras", "Dinero", "Más"], vis
        assert pg.locator("#fab").is_visible()
    print("PASS test_roles")

if __name__ == "__main__":
    main()
