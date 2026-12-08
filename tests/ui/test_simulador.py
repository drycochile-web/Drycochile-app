"""Más → Simulador de caja: veredicto, anticipo mínimo, forma de pago guardada en la cotización y paso desde Costos y margen."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["cotizaciones"].append({"id": "t-cot-sim", "numero": "9002", "estado": "Enviada", "clienteId": "t-cli-ana", "neto": 8000000, "simMat": 3000000, "simMo": 900000, "fecha": "2026-12-01"})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        pg.goto(base + "/nueva/#mas"); pg.wait_for_selector("a[href='#mas/caja']")
        pg.goto(base + "/nueva/#mas/caja"); pg.wait_for_selector("[data-ksveredicto]")
        assert pg.locator("[data-ksev] .item").count() >= 5
        pg.click("[data-ksc=pagos][data-v='2']"); pg.wait_for_selector("[data-ksc=pagos][data-v='2'].on")
        pg.select_option("[data-kssel]", "t-cot-sim"); pg.wait_for_selector("[data-kssave]")
        assert pg.input_value("#ks_neto") == "8.000.000" and pg.input_value("#ks_mat") == "3.000.000"
        pg.click("[data-kssave]"); pg.wait_for_timeout(300)
        pgs = pg.evaluate("() => window.__dn.byId('cotizaciones','t-cot-sim').pagos")
        assert pgs and sum(x["p"] for x in pgs) == 100, pgs
        pg.goto(base + "/nueva/#comercial/costos"); pg.wait_for_selector("[data-ksgocz]"); pg.click("[data-ksgocz]")
        pg.wait_for_selector("[data-kssel]"); assert pg.input_value("[data-kssel]") == ""
        assert pg.input_value("#ks_neto") not in ("", "10.000.000")
        assert not errs, errs
        pg.screenshot(path="/tmp/sim_390.png", full_page=True)
    print("PASS test_simulador")

if __name__ == "__main__":
    main()
