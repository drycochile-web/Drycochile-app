"""Shell de la app nueva: acceso con PIN, 5 pestañas, modo prueba, búsqueda y funcionamiento sin señal."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_visita, mock_endpoint

def main():
    srv, base = serve(); D = with_visita(data()); calls = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        # PIN correcto → Hoy
        assert pg.locator("#view").get_attribute("data-route") == "hoy"
        # 5 pestañas
        tabs = pg.locator(".tabbar a")
        assert tabs.count() == 5, tabs.count()
        assert [t.inner_text().strip() for t in tabs.all()] == ["Hoy", "Agenda", "Obras", "Dinero", "Más"]
        # franja modo prueba
        assert pg.locator("#sandbox").is_visible()
        assert "Modo prueba" in pg.locator("#sandbox").inner_text()
        # búsqueda sin tildes ni mayúsculas (registro inventado)
        pg.click("#btn-buscar"); pg.fill("#q", "EDIFICIO PRUEBA"); pg.wait_for_timeout(200)
        res = pg.locator(".res .t")
        assert 1 <= res.count() <= 20, res.count()
        assert any("Edificio Prueba" in r.inner_text() for r in res.all())
        pg.keyboard.press("Escape")
        # lo que llega desde la web aparece al volver a la app (como la app actual)
        D["solicitudes"].append({"id": "t-web", "nombre": "Solicitud Web Prueba", "estado": "Nueva", "urgencia": "Tengo una filtración activa", "fecha": "2026-12-08"})
        pg.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(800)
        assert pg.evaluate("() => !!window.__dn.byId('solicitudes','t-web')"), "no se trajo la solicitud nueva"
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("#atencion")
        assert "Filtración activa: Solicitud Web Prueba" in pg.locator("#atencion").inner_text()
        # navegación
        pg.click(".tabbar a[href='#agenda']"); pg.wait_for_selector("#view[data-route=agenda]")
        pg.click(".tabbar a[href='#hoy']"); pg.wait_for_selector("#view[data-route=hoy]")
        # sin señal: recargar tras la primera carga
        pg.wait_for_timeout(800)  # deja registrar el service worker
        pg.evaluate("() => navigator.serviceWorker.ready")
        pg.unroute("https://script.google.com/**"); ctx.set_offline(True)
        pg.reload(); pg.wait_for_selector("#view[data-route=hoy]", timeout=8000)
        assert "sin señal" in pg.locator("#netbar").inner_text().lower()
        # vuelve la señal: la barra se va sola
        ctx.set_offline(False); mock_endpoint(pg, D, calls)
        pg.evaluate("() => window.dispatchEvent(new Event('online'))")
        pg.wait_for_selector("#netbar", state="hidden", timeout=15000)  # una carga sin señal en curso puede tardar hasta su límite de 12 s
        # señal débil: el endpoint no responde y hay caché → la vista se dibuja igual
        pg.unroute("https://script.google.com/**"); pg.route("https://script.google.com/**", lambda r: None)
        pg.reload(); pg.wait_for_selector("#view[data-route=hoy] .ledger", timeout=4000)
        assert not errs, errs
        b.close()
    srv.shutdown(); print("PASS test_shell")
if __name__ == "__main__":
    main()
