"""Corregir errores sin buscar el botón (pedido de Nicolás, 10-12-2026): toda edición tiene «Eliminar» arriba, junto al título,
y una mano de obra se corrige con su propio formulario (persona, días, valor por día) y su total se recalcula."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        st = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-add=mo]")
        pg.click("[data-add=mo]"); pg.fill("[name=proveedor]", "550000"); pg.fill("[name=dias]", "5"); pg.fill("[name=valorDia]", "110000"); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        g = st("() => window.__dn.state.gastos.slice(-1)[0]")
        # corregir la mano de obra con su formulario
        pg.locator(f"[data-gastorow='{g['id']}']").first.click(); pg.wait_for_selector("form [name=dias]")
        assert pg.input_value("[name=proveedor]") == "550000" and pg.input_value("[name=dias]") == "5"
        assert pg.locator(".sheet [data-borrar-arriba]").is_visible()
        pg.fill("[name=proveedor]", "Maestro Prueba"); pg.fill("[name=dias]", "4"); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        g2 = st(f"() => window.__dn.byId('gastos','{g['id']}')")
        assert g2["proveedor"] == "Maestro Prueba" and g2["dias"] == 4 and g2["total"] == 440000 and g2["monto"] == 440000, g2
        # eliminar desde arriba
        pg.locator(f"[data-gastorow='{g['id']}']").first.click(); pg.wait_for_selector("[data-borrar-arriba]")
        pg.click("[data-borrar-arriba]"); pg.wait_for_selector("[data-confirmar]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(400)
        assert st(f"() => window.__dn.byId('gastos','{g['id']}')") is None
        # cualquier otra edición también lo tiene arriba (un gasto normal, un cobro)
        pg.click("[data-add=gasto]"); pg.fill("[name=total]", "11900"); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        g3 = st("() => window.__dn.state.gastos.slice(-1)[0]")
        pg.locator(f"[data-gastorow='{g3['id']}']").first.click(); pg.wait_for_selector("form [name=total]")
        assert pg.locator(".sheet [data-borrar-arriba]").is_visible()
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_corregir")

main()
