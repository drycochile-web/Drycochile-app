"""Una cotización que es solo una visita técnica cobrada: no es obra, no avisa «sin obra»
y tiene su sección para agregar gastos (quedan asociados a la cotización, sin obra)."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = ""   # montos a la vista
    for c in D["cotizaciones"]:
        if c["id"] == "cot-1391": c.pop("soloVisita", None)
    D["cotizaciones"] += [
        {"id": "t-vis", "numero": "9301", "estado": "Aceptada", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 150000, "soloVisita": "Sí", "descripcion": "Visita técnica e informe"},
        {"id": "t-vis2", "numero": "9302", "estado": "Aceptada", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 90000, "descripcion": "Visita técnica"}]
    D["cobros"].append({"id": "t-cobvis", "clienteId": "t-cli-ana", "obraId": None, "estado": "Pagado", "tipo": "Visita técnica", "monto": 178500, "fecha": "2026-12-07", "doc": "Factura", "notas": "COT 9301: visita técnica"})
    D["gastos"].append({"id": "t-gvis", "cotizacionId": "t-vis", "obraId": None, "categoria": "Materiales", "documento": "Factura", "total": 11900, "fecha": "2026-12-08", "proveedor": "Proveedor Visita"})
    D["agenda"].append({"id": "t-agvis", "titulo": "Visita técnica e informe (COT 9301)", "tipo": "Visita técnica", "fecha": "2026-12-09", "hora": "15:30", "clienteId": "t-cli-ana", "hecho": False})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        ev = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("#atencion")
        txt = pg.text_content("#atencion")
        assert "9301" not in txt, "una visita técnica no es un proyecto sin obra"
        assert "9302" in txt
        assert "sin obra" not in txt.replace("Proyecto aceptado sin obra", ""), "el gasto de la visita no cuenta como gasto sin obra"
        # ficha de la cotización: sección de gastos de la visita, sin «Crear la obra»
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-vis"); pg.wait_for_selector("[data-visita]")
        assert pg.locator("[data-aceptar]").count() == 0
        assert "Proveedor Visita" in pg.inner_text("[data-visita]")
        pg.click("[data-visgasto]"); pg.wait_for_selector("form [name=total]")
        assert pg.locator("form [name=obraId]").count() == 0, "el gasto de una visita no pide obra"
        pg.fill("[name=total]", "23800"); pg.fill("[name=proveedor]", "Peaje Prueba"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        g = [x for x in ev("() => window.__dn.state.gastos") if x.get("proveedor") == "Peaje Prueba"]
        assert len(g) == 1 and g[0]["cotizacionId"] == "t-vis" and not g[0].get("obraId") and g[0]["categoria"] == "Transporte y combustible", g
        t = pg.inner_text("[data-visita]")
        assert "Peaje Prueba" in t and "$150.000" in t and "$30.000" in t and "$120.000" in t, t   # cobrado neto, gastos netos (10.000 + 20.000) y resultado
        # los gastos y cobros de la visita se corrigen desde aquí (pedido de Nicolás, 10-12-2026)
        assert pg.locator("[data-visita] [data-visgastorow]").count() == 2 and pg.locator("[data-visita] [data-viscobrorow]").count() == 1
        pg.click("[data-visita] [data-visgastorow=t-gvis]"); pg.wait_for_selector("form [name=total]")
        pg.fill("[name=total]", "35700"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        assert ev("() => window.__dn.byId('gastos','t-gvis').total") == 35700
        pg.click("[data-visita] [data-viscobrorow=t-cobvis]"); pg.wait_for_selector("[data-cobrohoja]")
        assert "178.500" in pg.inner_text("[data-cobrohoja]")
        pg.evaluate("() => { const d = document.querySelector('#layer [data-close]'); if (d) d.click(); }")
        # desde la agenda de la visita se llega a sus gastos
        pg.goto(base + "/nueva/#agenda/a/t-agvis"); pg.wait_for_selector("a[data-visgastos]")
        assert pg.locator("a[data-visgastos]").get_attribute("href") == "#comercial/cotizaciones/t-vis"
        pg.click("a[data-visgastos]"); pg.wait_for_selector("[data-visita]")
        # marcar otra cotización aceptada como visita (y deshacerlo)
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-vis2"); pg.wait_for_selector("[data-esvisita]")
        pg.click("[data-esvisita]"); pg.wait_for_selector("[data-visita]")
        assert ev("() => window.__dn.byId('cotizaciones','t-vis2').soloVisita") == "Sí"
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("#atencion"); assert "9302" not in pg.text_content("#atencion")
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-vis2"); pg.click("[data-novisita]"); pg.wait_for_selector("[data-aceptar]")
        assert ev("() => window.__dn.byId('cotizaciones','t-vis2').soloVisita") != "Sí"
        assert not errs, errs
    print("PASS test_visita_cot")

if __name__ == "__main__":
    main()
