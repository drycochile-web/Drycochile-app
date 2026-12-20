"""Corregir y cerrar lo registrado: cobros (pagar, editar, eliminar con Deshacer), gastos, obras (iniciar, avance, terminar, editar, crear),
agenda (eliminar), solicitudes (crear, editar, eliminar), cotizaciones y clientes (eliminar) y varias fotos a la vez."""
from PIL import Image
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all, TODAY

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    priv = next(x for x in D["config"] if x["id"] == "privado"); hash_real = priv["hash"]; priv["hash"] = ""   # montos a la vista
    next(o for o in D["obras"] if o["id"] == "t-obra").update({"neto": 1000000, "conIva": "Sí"})
    D["cobros"].append({"id": "t-cp", "obraId": "t-obra", "clienteId": "t-cli-ana", "estado": "Pendiente", "monto": 595000, "doc": "Factura", "tipo": "Anticipo", "vence": "2026-12-09", "medio": "Transferencia", "fecha": None})
    D["gastos"].append({"id": "t-g1", "obraId": "t-obra", "documento": "Factura", "total": 119000, "monto": 100000, "iva": 19000, "categoria": "Materiales", "fecha": "2026-12-05", "proveedor": "Prov Uno", "porRecibir": "No"})
    D["cotizaciones"].append({"id": "t-cot3", "numero": "9003", "estado": "Enviada", "clienteId": "t-cli-ana", "fecha": "2026-12-01", "neto": 200000})
    D["clientes"].append({"id": "t-cli-solo", "nombre": "Cliente Sin Nada", "tipo": "Persona"})
    for i in (1, 2): Image.new("RGB", (60, 40), (200, 30 * i, 30)).save(f"/tmp/foto_prueba_{i}.jpg")
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, D, calls)
        ev = lambda js: pg.evaluate(js)
        doc = lambda c, i: ev(f"() => window.__dn.byId('{c}','{i}')")
        guardar = lambda: (pg.click("[data-guardar]"), pg.wait_for_timeout(350))

        # --- cobros: marcar pagado, deshacer, editar, eliminar y deshacer ---
        pg.goto(base + "/nueva/#dinero/cobros"); pg.wait_for_selector("[data-cobroslist] [data-cobrorow=t-cp]")
        pg.click("[data-cobroslist] [data-cobrorow=t-cp]"); pg.wait_for_selector("[data-cobrohoja]")
        pg.click("[data-pagarcobro]"); pg.wait_for_selector("form [name=documento]")
        assert pg.input_value("[name=fecha]") == TODAY
        pg.fill("[name=documento]", "Factura N° 99"); guardar()
        c = doc("cobros", "t-cp"); assert c["estado"] == "Pagado" and c["fecha"] == TODAY and c["documento"] == "Factura N° 99", c
        pg.click(".toast [data-deshacer]"); pg.wait_for_timeout(300)
        c = doc("cobros", "t-cp"); assert c["estado"] == "Pendiente" and not c.get("fecha") and not c.get("documento"), c
        pg.click("[data-cobroslist] [data-cobrorow=t-cp]"); pg.click("[data-editarcobro]"); pg.wait_for_selector("form [name=monto]")
        pg.fill("[name=monto]", "600000"); guardar()
        assert doc("cobros", "t-cp")["monto"] == 600000 and doc("cobros", "t-cp")["estado"] == "Pendiente"
        pg.click("[data-cobroslist] [data-cobrorow=t-cp]"); pg.click("[data-editarcobro]"); pg.click("[data-borrar]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert doc("cobros", "t-cp") is None
        pg.click(".toast [data-deshacer]"); pg.wait_for_timeout(300)
        assert doc("cobros", "t-cp")["monto"] == 600000, "Deshacer devuelve el cobro con el mismo id"

        # --- gastos: editar recalcula neto e IVA ---
        pg.goto(base + "/nueva/#dinero/gastos"); pg.click("[data-gastorow=t-g1]"); pg.wait_for_selector("form [name=total]")
        assert pg.input_value("[name=proveedor]") == "Prov Uno"
        pg.fill("[name=total]", "238000"); guardar()
        g = doc("gastos", "t-g1"); assert g["total"] == 238000 and g["monto"] == 200000 and g["iva"] == 38000 and g["obraId"] == "t-obra", g

        # --- obra: iniciar, avance, terminar (crea el saldo), editar y crear ---
        pg.goto(base + "/nueva/#obras/t-obra"); pg.click("[data-iniciar]"); pg.wait_for_timeout(300)
        o = doc("obras", "t-obra"); assert o["estado"] == "En curso" and o["inicio"] == TODAY, o
        pg.locator("[data-avance]").evaluate("e => { e.value = 60; e.dispatchEvent(new Event('change', { bubbles: true })); }"); pg.wait_for_timeout(300)
        assert doc("obras", "t-obra")["avance"] == 60
        pg.click("[data-cobrorow=t-cp]"); pg.wait_for_selector("[data-cobrohoja]"); pg.keyboard.press("Escape")   # los cobros de la obra también se abren
        pg.click("[data-gastorow=t-g1]"); pg.wait_for_selector("form [name=total]"); pg.keyboard.press("Escape")
        # mejora D (20-12-2026): se pide la fecha de entrega (vacía, no se propone); garantía y revisión anual pendiente
        pg.click("[data-terminar]"); pg.wait_for_selector("form [name=fecha]"); assert pg.input_value("form [name=fecha]") == ""
        pg.click("[data-guardar]"); assert "Falta" in pg.text_content("[data-err]")
        pg.fill("form [name=fecha]", TODAY); pg.click("[data-guardar]"); pg.wait_for_timeout(500)
        o = doc("obras", "t-obra"); assert o["estado"] == "Terminada" and o["avance"] == 100 and o["termino"] == TODAY, o
        assert o["garantiaDesde"] == TODAY and o["garantiaVence"] == "2028-12-08" and o["garantia"] == 24, o
        rev = [a for a in ev("() => window.__dn.state.agenda") if a.get("obraId") == "t-obra" and a.get("revisionAnual")]
        assert len(rev) == 1 and rev[0]["hecho"] is False and rev[0]["fecha"] == "2027-12-08", rev
        saldo = [x for x in ev("() => window.__dn.state.cobros") if x.get("obraId") == "t-obra" and x.get("tipo") == "Saldo final"]
        assert len(saldo) == 1 and saldo[0]["monto"] == 1190000 - 600000 and saldo[0]["estado"] == "Pendiente", saldo
        pg.click("[data-editarobra]"); pg.wait_for_selector("form [name=nombre]"); pg.fill("[name=nombre]", "Obra Prueba Editada"); guardar()
        assert doc("obras", "t-obra")["nombre"] == "Obra Prueba Editada"
        ag = [a for a in ev("() => window.__dn.state.agenda") if a.get("obraId") == "t-obra"]
        assert any(a["tipo"] == "Entrega" and a["fecha"] == TODAY for a in ag), ag
        pg.goto(base + "/nueva/#obras"); pg.click("[data-nuevaobra]"); pg.wait_for_selector("form [name=nombre]")
        pg.fill("[name=nombre]", "Obra Nueva Prueba"); pg.fill("[name=neto]", "500000"); guardar()
        n = [x for x in ev("() => window.__dn.state.obras") if x["nombre"] == "Obra Nueva Prueba"]
        assert len(n) == 1 and n[0]["estado"] == "Programada" and n[0]["neto"] == 500000 and n[0]["conIva"] == "Sí", n

        # --- agenda: eliminar y deshacer ---
        pg.goto(base + "/nueva/#agenda/a/t-visita-vina"); pg.click("[data-eliminar]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert doc("agenda", "t-visita-vina") is None
        pg.click(".toast [data-deshacer]"); pg.wait_for_timeout(300); assert doc("agenda", "t-visita-vina")["hora"] == "15:30"

        # --- solicitudes: crear a mano, editar y eliminar ---
        pg.goto(base + "/nueva/#comercial/solicitudes"); pg.click("[data-nuevasol]"); pg.wait_for_selector("form [name=nombre]")
        pg.fill("[name=nombre]", "Lead WhatsApp Prueba"); pg.fill("[name=telefono]", "+56 9 7777 8888"); guardar()
        s = [x for x in ev("() => window.__dn.state.solicitudes") if x["nombre"] == "Lead WhatsApp Prueba"]
        assert len(s) == 1 and s[0]["estado"] == "Nueva" and s[0]["fecha"] == TODAY, s
        pg.goto(base + "/nueva/#comercial/solicitudes/t-sol"); pg.click("[data-editarsol]"); pg.wait_for_selector("form [name=comuna]")
        pg.fill("[name=comuna]", "Las Condes"); guardar(); assert doc("solicitudes", "t-sol")["comuna"] == "Las Condes" and doc("solicitudes", "t-sol")["servicios"] == ["Terrazas"]
        pg.click("[data-editarsol]"); pg.click("[data-borrar]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert doc("solicitudes", "t-sol") is None and pg.url.endswith("#comercial/solicitudes"), pg.url

        # --- cotización: datos y estado, eliminar ---
        pg.goto(base + "/nueva/#comercial/cotizaciones/t-cot3"); pg.click("[data-datoscot]"); pg.wait_for_selector("form [name=estado]")
        pg.click("[data-borrar]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert doc("cotizaciones", "t-cot3") is None and pg.url.endswith("#comercial/cotizaciones"), pg.url

        # --- cliente: con historial no se elimina; sin historial sí ---
        pg.goto(base + "/nueva/#comercial/clientes/t-cli-ana"); pg.click("[data-eliminarcli]"); pg.wait_for_timeout(300)
        assert doc("clientes", "t-cli-ana") and "No se puede eliminar" in pg.inner_text(".toast")
        pg.goto(base + "/nueva/#comercial/clientes/t-cli-solo"); pg.click("[data-eliminarcli]"); pg.click("[data-confirmar]"); pg.wait_for_timeout(300)
        assert doc("clientes", "t-cli-solo") is None

        # --- fotos: de la galería o la cámara, varias a la vez ---
        n0 = len(ev("() => window.__dn.state.fotos"))
        pg.goto(base + "/nueva/#obras/t-obra"); pg.click("[data-add=foto]"); pg.wait_for_selector("input[name=archivo]")
        f = pg.locator("input[name=archivo]"); assert f.get_attribute("multiple") is not None and f.get_attribute("capture") is None
        f.set_input_files(["/tmp/foto_prueba_1.jpg", "/tmp/foto_prueba_2.jpg"]); pg.click("[data-guardar]"); pg.wait_for_timeout(900)
        assert len(ev("() => window.__dn.state.fotos")) == n0 + 2
        assert not errs, errs
        ctx.close()

        # el PIN privado ya no se pide: con el hash guardado, el cobro se abre directo (10-12-2026)
        D2 = with_all(data()); D2["cobros"].append({"id": "t-cp", "clienteId": "t-cli-ana", "estado": "Pendiente", "monto": 1000, "tipo": "Otro", "vence": "2026-12-09"})
        assert next(x for x in D2["config"] if x["id"] == "privado")["hash"] == hash_real and hash_real
        ctx, pg, errs = open_app(b, base, D2, [])
        pg.goto(base + "/nueva/#dinero/cobros"); pg.click("[data-cobroslist] [data-cobrorow=t-cp]"); pg.wait_for_selector("[data-cobrohoja]")   # montos visibles: sin PIN
        assert not errs, errs
    print("PASS test_editar")

if __name__ == "__main__":
    main()
