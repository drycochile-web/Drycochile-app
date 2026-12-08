"""Más: colecciones con los campos de la app actual (materiales, Acrimper, ventas, plantillas, servicios, equipo), stock, registro de cambios."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data(); calls = []
    D["productos"].append({"id": "t-prod", "nombre": "Producto Prueba", "precioVenta": 50000, "costo": 30000, "stock": 10})
    D.setdefault("cambios", []).append({"id": "t-cm", "t": 1796700000000, "u": "Nicolás", "op": "cambio", "c": "agenda", "ref": "x", "nombre": "Actividad de prueba", "det": "fecha: 2026-12-09 → 2026-12-10"})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        ev = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/c/materiales']")
        for col in ("materiales", "productos", "ventas", "plantillas", "servicios", "equipo"):
            pg.goto(base + f"/nueva/#mas/c/{col}"); pg.wait_for_selector(f"[data-col={col}]")
            assert pg.locator("[data-row]").count() == len(D.get(col, [])), (col, pg.locator("[data-row]").count())
        # stock con + y −
        pg.goto(base + "/nueva/#mas/c/productos"); pg.wait_for_selector("[data-row=t-prod]")
        pg.click("[data-row=t-prod] [data-stk='1']"); pg.wait_for_timeout(150)
        assert ev("() => window.__dn.byId('productos','t-prod').stock") == 11
        # venta descuenta stock
        pg.goto(base + "/nueva/#mas/c/ventas"); pg.click("[data-nuevo]"); pg.wait_for_selector("form [name=productoId]")
        pg.select_option("[name=productoId]", "t-prod"); pg.fill("[name=cantidad]", "3"); pg.fill("[name=comprador]", "Comprador Prueba")
        assert pg.input_value("[name=precioUnit]") in ("$50.000", "50.000"), pg.input_value("[name=precioUnit]")
        pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        assert ev("() => window.__dn.byId('productos','t-prod').stock") == 8
        # equipo: alta y edición
        pg.goto(base + "/nueva/#mas/c/equipo"); pg.click("[data-nuevo]"); pg.fill("[name=nombre]", "Maestro Prueba"); pg.fill("[name=valorDia]", "45000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        e = ev("() => window.__dn.state.equipo.find(x => x.nombre === 'Maestro Prueba')"); assert e and e["valorDia"] == 45000 and e["activo"] == "Sí", e
        pg.click(f"[data-row='{e['id']}']"); pg.wait_for_selector("form [name=rol]"); pg.fill("[name=rol]", "Aplicador"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        assert ev(f"() => window.__dn.byId('equipo','{e['id']}').rol") == "Aplicador"
        # borrar con confirmación
        pg.click(f"[data-row='{e['id']}']"); pg.wait_for_selector("[data-borrar]"); pg.click("[data-borrar]"); pg.wait_for_selector("[data-confirmar]")
        pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert not ev(f"() => window.__dn.byId('equipo','{e['id']}')")
        # registro de cambios
        pg.goto(base + "/nueva/#mas/cambios"); pg.wait_for_selector("[data-cambio]")
        assert "Actividad de prueba" in pg.locator("[data-cambios]").inner_text()
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        assert not errs, errs
        ctx.close()
        ctx2, pg2, errs2 = open_app(b, base, D, [], width=390, rol="Solo lectura")
        pg2.goto(base + "/nueva/#mas/c/productos"); pg2.wait_for_selector("[data-col=productos]")
        assert pg2.locator("[data-nuevo]").count() == 0 and pg2.locator("[data-stk]").count() == 0
        assert not errs2, errs2
        b.close()
    srv.shutdown(); print("PASS test_mas")
if __name__ == "__main__":
    main()
