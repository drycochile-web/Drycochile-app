"""Avisos de la app anterior que faltaban en Hoy, y documentos de entrega de la obra:
cotización por vencer (+10 días / sin respuesta), factura por recibir, pronóstico antes del inicio, opciones no elegidas,
acta de entrega y certificado de garantía en PDF."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["cotizaciones"] += [
        {"id": "t-cv", "numero": "9100", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-11-20", "neto": 500000},
        {"id": "t-op1", "numero": "9101", "estado": "Aceptada", "clienteId": "t-cli-ana", "fecha": "2026-11-20", "neto": 100, "opciones": "Opc Prueba"},
        {"id": "t-op2", "numero": "9102", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-11-20", "neto": 100, "opciones": "Opc Prueba"}]
    D["gastos"].append({"id": "t-fr", "porRecibir": "Sí", "proveedor": "Proveedor Prueba", "fecha": "2026-12-01", "total": 119000, "documento": "Factura", "categoria": "Materiales"})
    D["obras"].append({"id": "t-clima", "nombre": "Obra Clima Prueba", "estado": "Programada", "inicio": "2026-12-09", "comuna": "Ñuñoa", "clienteId": "t-cli-ana"})
    D["obras"].append({"id": "t-term", "nombre": "Obra Terminada Prueba", "estado": "Terminada", "inicio": "2026-11-01", "termino": "2026-11-20", "garantia": 24, "neto": 1000000, "clienteId": "t-cli-ana", "direccion": "Calle Falsa 123", "comuna": "Ñuñoa"})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        ev = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("#atencion")
        # por defecto, solo lo urgente: lo rojo, lo que vence en estos días y las solicitudes sin atender
        assert "on" in pg.get_attribute("[data-fa=urgente]", "class")
        urg = pg.text_content("#atencion")
        for t in ("COT 9100", "Obra Clima Prueba", "Proyecto aceptado sin obra"): assert t in urg, (t, urg[600:1600])
        for t in ("Factura por recibir", "Opciones no elegidas", "sin respuesta", "Cierre de obra"): assert t not in urg, ("no es urgente", t)
        # una categoría: todos sus avisos, sin «ver más»
        pg.click("[data-fa=gastos]"); g = pg.text_content("#atencion")
        assert "Factura por recibir" in g and "COT 9100" not in g and pg.locator("#atencion [data-mas]").count() == 0
        pg.click("[data-fa=cotizaciones]"); c = pg.text_content("#atencion")
        assert "COT 9100" in c and "Opciones no elegidas" in c and "sin respuesta" in c and "Factura por recibir" not in c
        n_cot = pg.locator("#atencion > .item").count(); assert str(n_cot) in pg.inner_text("[data-fa=cotizaciones]")
        pg.click("[data-cotext='t-cv']"); pg.wait_for_timeout(200)   # el filtro se mantiene después de una acción
        assert "on" in pg.get_attribute("[data-fa=cotizaciones]", "class")
        assert ev("() => window.__dn.byId('cotizaciones','t-cv').validez") == 30
        pg.click("[data-fa=todo]")
        txt = pg.text_content("#atencion")
        for t in ("Cotización 9100 lleva", "Factura por recibir", "Obra Clima Prueba", "Opciones no elegidas"): assert t in txt, t   # la 9100 ya no vence: se extendió 10 días
        pg.locator("#atencion [hidden]").evaluate_all("els => els.forEach(e => e.hidden = false)")
        pg.click("[data-clima='t-clima']"); pg.wait_for_timeout(200)
        assert ev("() => window.__dn.byId('obras','t-clima').climaOk") == "2026-12-09"
        pg.click("[data-opc='t-op1']"); pg.wait_for_timeout(200)
        o2 = ev("() => window.__dn.byId('cotizaciones','t-op2')"); assert o2["estado"] == "Rechazada" and o2["motivoRechazo"], o2
        # documentos de entrega
        pg.goto(base + "/nueva/#obras/t-term"); pg.wait_for_selector("[data-acta]")
        with pg.expect_download() as dl: pg.click("[data-acta=acta]")
        assert dl.value.suggested_filename.endswith(".pdf")
        with pg.expect_download() as dl: pg.click("[data-acta=garantia]")
        assert dl.value.suggested_filename.endswith(".pdf")
        assert not errs, errs
    print("PASS test_pendientes")

if __name__ == "__main__":
    main()
