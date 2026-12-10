"""Comercial: solicitudes, clientes y cotizaciones; aceptar un proyecto crea obra, cobros y tareas; rechazar; seguimiento."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all, TODAY

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["cotizaciones"].append({"id": "t-cot2", "numero": "9002", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-11-20", "neto": 1000000, "servicio": "Terrazas", "m2": 40})
    D["cotizaciones"].append({"id": "t-cot3", "numero": "9003", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-11-20", "neto": 200000})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        ev = lambda js: pg.evaluate(js)
        # desde Más se llega a Comercial
        pg.goto(base + "/nueva/#mas"); pg.click("a[href='#comercial']"); pg.wait_for_selector("#view[data-route=comercial] [data-ctab]")
        # solicitudes con embudo
        pg.goto(base + "/nueva/#comercial/solicitudes"); pg.wait_for_selector("[data-embudo]")
        assert pg.locator("[data-sol]").count() == len([s for s in D["solicitudes"] if s.get("estado") != "Descartada"])
        pg.goto(base + "/nueva/#comercial/solicitudes/t-sol"); pg.wait_for_selector("[data-solficha]")
        pg.click("[data-crearcli]"); pg.wait_for_timeout(300)
        s = ev("() => window.__dn.byId('solicitudes','t-sol')"); assert s.get("clienteId"), s
        cli = ev(f"() => window.__dn.byId('clientes', {json.dumps(s['clienteId'])})"); assert cli["nombre"] == "Solicitud Prueba Beto" and cli["telefono"] == "+56 9 3333 4444", cli
        pg.click("[data-agendar]"); pg.wait_for_selector("form [name=titulo]")
        assert pg.input_value("[name=fecha]") == "2026-12-09" and "Solicitud Prueba Beto" in pg.input_value("[name=titulo]")
        pg.keyboard.press("Escape")
        pg.select_option("[data-solestado]", "En contacto"); pg.wait_for_timeout(200)
        assert ev("() => window.__dn.byId('solicitudes','t-sol').estado") == "En contacto"
        # clientes: lista con búsqueda y ficha con historial
        pg.goto(base + "/nueva/#comercial/clientes"); pg.wait_for_selector("[data-cli]")
        pg.fill("[data-filtro]", "prueba ana"); pg.wait_for_timeout(200)
        assert pg.locator("[data-cli]:visible").count() == 1
        pg.click("[data-cli=t-cli-ana]"); pg.wait_for_selector("[data-clificha]")
        assert pg.locator("[data-clicot]").count() == 3 and pg.locator("[data-cliobra]").count() == 1
        assert pg.locator("a[data-a=wa]").get_attribute("href").startswith("https://wa.me/56911112222")
        pg.click("[data-editarcli]"); pg.fill("[name=comuna]", "Providencia"); pg.click("[data-guardar]"); pg.wait_for_timeout(200)
        assert ev("() => window.__dn.byId('clientes','t-cli-ana').comuna") == "Providencia"
        # cotizaciones: ficha, seguimiento, aceptar
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-cot2"); pg.wait_for_selector("[data-cotficha]")
        assert "wa.me/56911112222" in pg.locator("a[data-seguir]").get_attribute("href")
        pg.click("[data-aceptar]"); pg.wait_for_selector("[name=prev]")
        assert pg.input_value("[name=fecha]") == TODAY and pg.input_value("[name=inicio]") == ""
        # el costo previsto es el neto del anticipo y no se edita (regla de Nicolás, 09-12-2026)
        assert pg.locator("[name=prev]").evaluate("e => e.readOnly") and pg.input_value("[name=prev]") in ("$600.000", "••••••"), pg.input_value("[name=prev]")
        pg.fill("[name=ant]", "50"); assert pg.input_value("[name=prev]") in ("$500.000", "••••••"); pg.fill("[name=ant]", "60")
        pg.fill("[name=por]", "Ana"); pg.click("[data-aceptok]"); pg.wait_for_timeout(500)
        o = ev("() => window.__dn.state.obras.find(o => o.cotizacionId === 't-cot2')"); assert o and o["costoPrevisto"] == 600000 and o["neto"] == 1000000, o
        cb = ev(f"() => window.__dn.state.cobros.filter(c => c.obraId === {json.dumps(o['id'])})")
        assert len(cb) == 2 and sum(c["monto"] for c in cb) == 1190000, cb
        assert ev("() => window.__dn.byId('cotizaciones','t-cot2').estado") == "Aceptada"
        assert pg.locator("#view[data-route=obras]").count() == 1, "no llevó a la ficha de la obra"
        # rechazar
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-cot3"); pg.wait_for_selector("[data-rechazar]")
        pg.click("[data-rechazar]"); pg.fill("[name=motivoRechazo]", "Precio"); pg.click("[data-guardar]"); pg.wait_for_timeout(200)
        c3 = ev("() => window.__dn.byId('cotizaciones','t-cot3')"); assert c3["estado"] == "Rechazada" and c3["motivoRechazo"] == "Precio", c3
        # lista por estado
        pg.goto(base + "/nueva/#comercial/cotizaciones"); pg.wait_for_selector("[data-cot]")
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        pg.screenshot(path="/tmp/comercial_390.png", full_page=True)
        assert not errs, errs
        b.close()
    srv.shutdown(); print("PASS test_comercial")
if __name__ == "__main__":
    main()
