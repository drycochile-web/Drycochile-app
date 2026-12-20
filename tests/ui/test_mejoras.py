"""Mejoras A–H aprobadas por Nicolás el 20-12-2026, en pantalla: anular y reactivar cobros y gastos (B), gasto previsto y
confirmarlo (C), aviso de choque de horario sin bloquear (E), costo real escrito en la obra y «Marcar enviada» con costo previsto (F)."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all, TODAY

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    priv = next(x for x in D["config"] if x["id"] == "privado"); priv["hash"] = ""   # montos a la vista
    next(o for o in D["obras"] if o["id"] == "t-obra").update({"neto": 1000000, "conIva": "Sí", "estado": "En curso", "inicio": "2026-12-01"})
    D["cobros"].append({"id": "t-cp", "obraId": "t-obra", "clienteId": "t-cli-ana", "estado": "Pendiente", "monto": 595000, "doc": "Factura", "tipo": "Anticipo", "vence": "2026-12-09", "medio": "Transferencia", "fecha": None})
    D["gastos"].append({"id": "t-g1", "obraId": "t-obra", "documento": "Factura", "total": 119000, "monto": 100000, "iva": 19000, "categoria": "Materiales", "fecha": "2026-12-05", "proveedor": "Prov Uno", "porRecibir": "No"})
    D["cotizaciones"].append({"id": "t-cot-b", "numero": "9004", "estado": "Borrador", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 300000})
    D["agenda"].append({"id": "t-ag1", "titulo": "Reunión prueba", "tipo": "Reunión", "fecha": "2026-12-10", "hora": "10:00", "hecho": False})
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, D, calls)
        ev = lambda js: pg.evaluate(js)
        doc = lambda c, i: ev(f"() => window.__dn.byId('{c}','{i}')")
        guardar = lambda: (pg.click("[data-guardar]"), pg.wait_for_timeout(350))
        porCobrar = lambda: ev("() => window.__ctx().motor.proyCaja().B.flatMap(b => b.L).filter(x => x.o && x.o[1] === 't-cp').length")   # cobro esperado en la proyección

        # --- B: anular un cobro pide motivo, conserva el monto, sale de por cobrar y queda en «Anulados»; se reactiva ---
        assert porCobrar() == 1
        pg.goto(base + "/nueva/#dinero/cobros"); pg.click("[data-cobroslist] [data-cobrorow=t-cp]"); pg.wait_for_selector("[data-cobrohoja]")
        pg.click("[data-anular]"); pg.wait_for_selector("form [name=motivo]"); guardar()
        assert "Falta" in pg.text_content("[data-err]")
        pg.fill("[name=motivo]", "Cliente cambió el alcance"); guardar()
        c = doc("cobros", "t-cp"); assert c["estado"] == "Anulado" and c["monto"] == 595000 and c["estadoAntes"] == "Pendiente" and "Anulado: Cliente cambió el alcance" in c["notas"], c
        assert porCobrar() == 0, "un cobro anulado no está por cobrar"
        pg.goto(base + "/nueva/#dinero/cobros"); pg.wait_for_selector("[data-anulados=cobros]")
        assert pg.locator("[data-cobroslist] [data-cobrorow=t-cp]").count() == 0
        pg.click("[data-anulados=cobros] summary"); pg.click("[data-anulado='cobros/t-cp']"); pg.wait_for_selector("[data-cobrohoja]")
        assert "Anulado" in pg.text_content("[data-cobrohoja] .pill") and pg.locator("[data-pagarcobro]").count() == 0
        pg.click("[data-reactivar]"); pg.wait_for_timeout(300)
        c = doc("cobros", "t-cp"); assert c["estado"] == "Pendiente" and not c.get("estadoAntes"), c
        assert porCobrar() == 1

        # --- B: anular un gasto lo saca del costo de la obra ---
        costo = lambda: ev("() => window.__ctx().motor.obraCalc(window.__dn.byId('obras','t-obra')).gastos")
        assert costo() == 100000
        pg.goto(base + "/nueva/#dinero/gastos/2026-12"); pg.click("[data-gastorow=t-g1]"); pg.wait_for_selector("form [name=total]")
        pg.click("[data-anular]"); pg.wait_for_selector("form [name=motivo]"); pg.fill("[name=motivo]", "Factura duplicada"); guardar()
        assert doc("gastos", "t-g1")["estado"] == "Anulado" and costo() == 0

        # --- C: gasto previsto: no cuenta hasta confirmarlo con fecha, monto y documento (la fecha no se propone) ---
        pg.goto(base + "/nueva/#obras/t-obra"); pg.click("[data-add=gasto]"); pg.wait_for_selector("form [name=pagado]")
        pg.fill("[name=total]", "300000"); pg.select_option("[name=pagado]", "No"); pg.select_option("[name=documento]", "Sin documento")
        pg.select_option("[name=categoria]", "Mano de obra"); pg.fill("[name=fecha]", "2026-12-22"); guardar()
        g = next(x for x in ev("() => window.__dn.state.gastos") if x.get("obraId") == "t-obra" and x.get("previsto"))
        assert g["previsto"] is True and g["fecha"] is None and g["fechaPrevista"] == "2026-12-22", g
        assert costo() == 0, "el previsto no cuenta como costo real"
        pg.wait_for_selector("[data-previstos] [data-gastoprev]")
        pg.click(f"[data-gastoprev='{g['id']}']"); pg.wait_for_selector("form [name=fecha]")
        assert pg.input_value("form [name=fecha]") == "", "confirmar no propone la fecha"
        pg.fill("form [name=fecha]", TODAY); pg.fill("form [name=total]", "320000"); guardar()
        g = doc("gastos", g["id"]); assert g["previsto"] is False and g["fecha"] == TODAY and g["total"] == 320000, g
        assert costo() == 320000

        # --- E: aviso de choque a menos de 90 minutos; se guarda igual ---
        pg.goto(base + "/nueva/#agenda/dia/2026-12-10"); pg.click("[data-nueva]"); pg.click("[data-desde=blanco]"); pg.wait_for_selector("form [name=titulo]")
        pg.fill("[name=titulo]", "Visita choque"); pg.fill("[name=fecha]", "2026-12-10"); pg.fill("[name=hora]", "11:00"); guardar(); pg.wait_for_timeout(200)
        assert any(a.get("titulo") == "Visita choque" for a in ev("() => window.__dn.state.agenda")), "se guarda igual"
        assert "Reunión prueba" in pg.text_content(".toast"), pg.text_content(".toast")

        # --- F: costo real escrito en la obra; «Marcar enviada» pide costo previsto ---
        pg.goto(base + "/nueva/#obras/t-obra"); pg.click("[data-editarobra]"); pg.wait_for_selector("form [name=costoReal]")
        pg.fill("[name=costoReal]", "450000"); guardar()
        assert doc("obras", "t-obra")["costoReal"] == 450000
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-k=costo]")
        assert pg.text_content("[data-k=costo]").strip() == "$450.000" and "escrito" in pg.text_content(".ledger")
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-cot-b"); pg.wait_for_selector("[data-enviada]")
        pg.click("[data-enviada]"); pg.wait_for_selector("form [name=costoPrevisto]")
        pg.fill("[name=costoPrevisto]", "150000"); guardar()
        c = doc("cotizaciones", "t-cot-b"); assert c["estado"] == "Enviada" and c["costoPrevisto"] == 150000, c

        assert not errs, errs
        b.close()
    srv.shutdown(); print("ok")

if __name__ == "__main__":
    main()
