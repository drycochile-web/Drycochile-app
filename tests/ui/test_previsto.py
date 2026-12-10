"""Costo previsto = neto del anticipo (regla de Nicolás, 09-12-2026): se corrige solo en obras no terminadas, la ficha lo explica
y el formulario solo reparte la mano de obra. Las obras sin neto siguen con previsto escrito a mano."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["obras"] += [
        {"id": "t-obra-ant", "nombre": "Obra Anticipo", "estado": "Programada", "neto": 3000000, "anticipoPct": 60, "costoPrevisto": 1498328, "moPrevista": 550000, "clienteId": "t-cli-ana"},
        {"id": "t-obra-alta", "nombre": "Obra Mano Alta", "estado": "En curso", "neto": 1000000, "anticipoPct": 50, "costoPrevisto": 900000, "moPrevista": 700000},
        {"id": "t-obra-term", "nombre": "Obra Terminada Prueba", "estado": "Terminada", "neto": 900000, "anticipoPct": 60, "costoPrevisto": 300000},
    ]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        st = lambda js: pg.evaluate(js)
        pg.wait_for_timeout(500)
        o = st("() => window.__dn.byId('obras','t-obra-ant')"); assert o["costoPrevisto"] == 1800000 and o["moPrevista"] == 550000, o
        a = st("() => window.__dn.byId('obras','t-obra-alta')"); assert a["costoPrevisto"] == 500000 and a["moPrevista"] is None, a
        t = st("() => window.__dn.byId('obras','t-obra-term')"); assert t["costoPrevisto"] == 300000, t
        # ficha: lo explica y el formulario solo pide la mano de obra
        pg.goto(base + "/nueva/#obras/t-obra-ant"); pg.wait_for_selector("[data-previsto]")
        assert "anticipo de 60 % del neto" in pg.locator("#view").inner_text()
        # lo que no se gasta del anticipo se suma a la ganancia (pedido de Nicolás, 09-12-2026)
        sa = pg.locator("[data-saldoant]").inner_text(); assert "se suma a la ganancia" in sa and ("$1.800.000" in sa or "••••••" in sa), sa
        pg.click("[data-previsto]"); pg.wait_for_selector("form [name=moPrevista]")
        assert pg.locator("form [name=costoPrevisto]").count() == 0
        pg.fill("[name=moPrevista]", "2000000"); pg.click("[data-guardar]"); pg.wait_for_timeout(200)
        assert "no puede ser mayor" in pg.locator("[data-err]").inner_text()
        pg.fill("[name=moPrevista]", "600000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        o = st("() => window.__dn.byId('obras','t-obra-ant')"); assert o["costoPrevisto"] == 1800000 and o["moPrevista"] == 600000, o
        # cambia el neto (adicional): el previsto se corrige solo
        st("() => window.__dn.set('obras','t-obra-ant',{neto:3500000})"); pg.wait_for_timeout(400)
        assert st("() => window.__dn.byId('obras','t-obra-ant').costoPrevisto") == 2100000
        # obra sin neto: sigue a mano
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-previsto]"); pg.click("[data-previsto]")
        assert pg.locator("form [name=costoPrevisto]").count() == 1
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_previsto")

main()
