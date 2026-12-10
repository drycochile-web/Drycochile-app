"""Exportar: Excel completo (Dinero) y de una obra con PIN privado, resumen de propuestas de un paquete
y respaldo descargado al teléfono que se puede volver a cargar."""
import hashlib, json, openpyxl
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

PIN = "2468"
def main():
    srv, base = serve(); D = with_all(data()); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
    D["cotizaciones"] += [{"id": "t-pq1", "numero": "9201", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 1000000, "paquete": "Paquete Prueba"},
                          {"id": "t-pq2", "numero": "9202", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 500000, "paquete": "Paquete Prueba"}]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls)
        ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg.goto(base + "/nueva/#dinero"); pg.wait_for_selector("[data-xlsx]")
        # con montos ocultos (ojo de arriba) el Excel avisa y no se descarga; visibles, se descarga
        pg.click("#btn-privado"); pg.wait_for_timeout(200); pg.click("[data-xlsx]"); pg.wait_for_timeout(200); assert "ojo" in pg.locator(".toast").inner_text()
        pg.click("#btn-privado"); pg.wait_for_timeout(200); 
        with pg.expect_download() as dl: pg.click("[data-xlsx]")
        f = "/tmp/exp_todo.xlsx"; dl.value.save_as(f); wb = openpyxl.load_workbook(f)
        assert wb.sheetnames == ["Por mes", "Obras", "Gastos", "Cobros", "Cotizaciones", "Clientes", "Materiales", "Ventas Acrimper"], wb.sheetnames
        # «Por mes» con la misma regla por caja de Mis números (pagos y gastos del mes, 10-12-2026)
        ws = wb["Por mes"]; head = [c.value for c in ws[1]]
        R = pg.evaluate("() => window.__ctx().motor.misMes('2026-12')")
        lab = pg.evaluate("() => window.__ctx().motor.mesLabel('2026-12', true)")
        fila = next(r for r in ws.iter_rows(min_row=2, values_only=True) if r[0] == lab)
        for col, k in (("Ventas netas", "ventas"), ("Costos directos", "cd"), ("Margen", "mb"), ("Gastos generales", "cg"), ("Ganancia", "gan"), ("Ventas con documento", "conDoc"), ("Ventas sin documento", "sinDoc")):
            assert round(fila[head.index(col)]) == round(R[k]), (col, fila[head.index(col)], R[k])
        assert wb["Cotizaciones"].max_row == len(D["cotizaciones"]) + 1 and wb["Obras"].max_row == len(D["obras"]) + 1
        assert wb["Obras"]["F2"].number_format == '"$"#,##0'
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-xlsxobra]")
        with pg.expect_download() as dl: pg.click("[data-xlsxobra]")
        dl.value.save_as("/tmp/exp_obra.xlsx"); assert openpyxl.load_workbook("/tmp/exp_obra.xlsx").sheetnames == ["Resumen", "Gastos", "Cobros"]
        # resumen de propuestas
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-pq1"); pg.wait_for_selector("[data-paqpdf]")
        with pg.expect_download() as dl: pg.click("[data-paqpdf]")
        assert dl.value.suggested_filename.endswith(".pdf")
        pg.click("[data-paqcopy]"); pg.wait_for_timeout(300)
        txt = pg.evaluate("() => navigator.clipboard.readText()")
        assert "9201" in txt and "9202" in txt and "Paquete Prueba" in txt, txt[:300]
        # respaldo al teléfono
        pg.goto(base + "/nueva/#mas/usuarios"); pg.wait_for_selector("[data-bkdl]")
        with pg.expect_download() as dl: pg.click("[data-bkdl]")
        j = json.loads(open(dl.value.path(), encoding="utf-8").read())
        assert j["datos"]["cotizaciones"] and len(j["datos"]["obras"]) == len(D["obras"]), list(j)
        assert not errs, errs
    print("PASS test_exportar")

if __name__ == "__main__":
    main()
