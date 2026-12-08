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
        txt = pg.text_content("#atencion")
        for t in ("COT 9100", "Factura por recibir", "Obra Clima Prueba", "Opciones no elegidas"): assert t in txt, (t, txt[:800])
        pg.locator("#atencion [hidden]").evaluate_all("els => els.forEach(e => e.hidden = false)")
        pg.click("[data-cotext='t-cv']"); pg.wait_for_timeout(200)
        assert ev("() => window.__dn.byId('cotizaciones','t-cv').validez") == 30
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
