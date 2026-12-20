import json
"""Cotizadores en la app nueva: cotización con PDF (desde cero, desde una solicitud y editando), costos y margen, e Impelast."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        ev = lambda js: pg.evaluate(js)
        # nueva cotización desde Comercial
        pg.goto(base + "/nueva/#comercial/cotizaciones"); pg.click("a[href='#comercial/cotizar/nueva']"); pg.wait_for_selector("[data-qsum]")
        num = pg.input_value("#q_numero"); assert num.isdigit(), num
        pg.fill("#q_cliente_nombre", "Cliente Nuevo Prueba"); pg.fill("#q_cliente_comuna", "Ñuñoa"); pg.fill("#q_cliente_direccion", "Calle Falsa 456")
        pg.fill("#q_m2", "50"); pg.fill("#q_valorM2", "30000")
        assert "$1.785.000" in pg.locator("[data-qsum]").inner_text(), pg.locator("[data-qsum]").inner_text()  # 50 × 30.000 + IVA
        pg.click("[data-qextra]"); pg.fill("[data-q='extras.0.t']", "Canaleta"); pg.fill("[data-q='extras.0.cant']", "10"); pg.fill("[data-q='extras.0.precio']", "5000")
        assert "$1.844.500" in pg.locator("[data-qsum]").inner_text()
        pg.click("[data-qgo=save]"); pg.wait_for_selector("[data-cotficha]")
        c = ev(f"() => window.__dn.state.cotizaciones.find(x => x.numero === '{num}')")
        # mejoras A y F (20-12-2026): id «cot-N» con el número reservado del correlativo, y borrador hasta tener costo previsto
        assert c and c["id"] == "cot-" + num and c["neto"] == 1550000 and c["estado"] == "Borrador" and c["pdf"]["cliente"]["nombre"] == "Cliente Nuevo Prueba", c
        cli = ev(f"() => window.__dn.byId('clientes', '{c['clienteId']}')"); assert cli and cli["nombre"] == "Cliente Nuevo Prueba" and cli["comuna"] == "Ñuñoa", cli
        sig = ev("() => (window.__dn.byId('config','correlativo')||{}).siguiente"); assert sig == int(num) + 1, (sig, num)
        # PDF desde la ficha
        with pg.expect_download() as dl:
            pg.click("[data-cotpdf]")
        assert dl.value.suggested_filename.startswith(f"COT{num}-2026"), dl.value.suggested_filename
        # editar: vuelve con sus valores y actualiza la misma cotización
        pg.click(f"a[href='#comercial/cotizar/c={c['id']}']"); pg.wait_for_selector("[data-qsum]")
        assert pg.input_value("#q_cliente_nombre") == "Cliente Nuevo Prueba" and pg.input_value("#q_m2") == "50"
        assert "se actualizará" in pg.locator("#view").inner_text()
        pg.fill("#q_m2", "60"); pg.click("[data-qgo=save]"); pg.wait_for_selector("[data-cotficha]")
        assert ev(f"() => window.__dn.byId('cotizaciones','{c['id']}').neto") == 60 * 30000 + 50000
        n_cot = ev("() => window.__dn.state.cotizaciones.length")
        # desde una solicitud: crea el cliente y deja la solicitud «Cotizada»
        n_cli = ev("() => window.__dn.state.clientes.length")
        pg.goto(base + "/nueva/#comercial/solicitudes/t-sol"); pg.click("a[href='#comercial/cotizar/s=t-sol']"); pg.wait_for_selector("#q_cliente_nombre")
        pg.wait_for_function("() => document.querySelector('#q_cliente_nombre') && document.querySelector('#q_cliente_nombre').value === 'Solicitud Prueba Beto'")
        assert pg.input_value("#q_m2") == "40"
        assert ev("() => window.__dn.state.clientes.length") == n_cli and not ev("() => window.__dn.byId('solicitudes','t-sol').clienteId"), "abrir el enlace no debe guardar nada"
        pg.fill("#q_cliente_direccion", "Av. Prueba 1"); pg.fill("#q_valorM2", "25000"); pg.click("[data-qgo=save]"); pg.wait_for_selector("[data-cotficha]")
        assert ev("() => window.__dn.state.cotizaciones.length") == n_cot + 1
        s = ev("() => window.__dn.byId('solicitudes','t-sol')"); assert s["estado"] == "Cotizada" and s["cotizacionId"] and s["clienteId"], s
        cl = ev(f"() => window.__dn.byId('clientes', {json.dumps(s['clienteId'])})"); assert cl["origen"] and cl["direccion"] == "Av. Prueba 1" and ev("() => window.__dn.state.clientes.length") == n_cli + 1, cl
        # costos y margen → cotización
        pg.goto(base + "/nueva/#comercial/costos"); pg.wait_for_selector("[data-czres]")
        antes = pg.locator("[data-czres]").inner_text()
        pg.fill("#cz_m2", "150"); pg.locator("#cz_m2").dispatch_event("change"); pg.wait_for_timeout(200)
        assert pg.locator("[data-czres]").inner_text() != antes
        pg.click("[data-czmk]"); pg.wait_for_selector("[data-qsum]")
        assert pg.input_value("#q_m2") == "150"
        # Impelast → cotización con garantía de 4 años
        pg.goto(base + "/nueva/#comercial/impelast"); pg.wait_for_selector("[data-ipres]")
        pg.select_option("#ip_estado", "activa"); pg.wait_for_selector("[data-ipres]")
        pg.click("[data-ipmk]"); pg.wait_for_selector("[data-qsum]")
        assert pg.input_value("#q_garantia") == "48" and "Impelast" in pg.input_value("#q_proyecto")
        assert pg.locator("[data-q^='items.']").count() > 0
        # con los montos ocultos (ojo de arriba), costos e Impelast no muestran montos
        pg.goto(base + "/nueva/#comercial/costos"); pg.wait_for_selector("[data-czres]")
        pg.click("#btn-privado"); pg.wait_for_timeout(200)
        assert "••" in pg.locator("[data-czres]").inner_text()
        pg.screenshot(path="/tmp/costos_390.png", full_page=True)
        pg.goto(base + "/nueva/#comercial/cotizar"); pg.wait_for_selector("[data-qsum]"); pg.screenshot(path="/tmp/cotizar_390.png", full_page=True)
        assert not [x for x in calls if x["fn"] in ("put", "del")], "en modo prueba no debe escribir"
        assert not errs, errs
    print("PASS test_cotizador")

if __name__ == "__main__":
    main()
