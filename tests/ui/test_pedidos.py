"""Pedidos de materiales en la ficha de obra (pedido de Nicolás, 09-12-2026): armar con lista sugerida, editar cantidades y
precios, línea libre, texto para el proveedor, confirmar pago (crea la compra), editar pagado (pregunta por la compra),
recibir con sobrante a bodega, eliminar sin borrar la compra y aviso en Hoy."""
import json, hashlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

# catálogo inventado (el repo es público)
MATS = [
    {"id": "t-mat-memb", "nombre": "Membrana Prueba", "unidad": "tineta", "precio": 100000, "rendimiento": 15, "rendUnidad": "m²", "sistema": "Sistema Prueba UI", "proveedor": "Proveedor Uno (Ana, +56 9 1234 5678)", "stock": 1},
    {"id": "t-mat-prim", "nombre": "Imprimante Prueba", "unidad": "unidad", "precio": 50000, "rendimiento": 50, "rendUnidad": "m²", "sistema": "Sistema Prueba UI", "proveedor": "Proveedor Dos", "stock": 0},
    {"id": "t-mat-solid", "nombre": "MC Solid Prueba", "marca": "Marca Prueba", "unidad": "unidad", "precio": 57000, "rendimiento": 10, "rendUnidad": "ml", "sistema": "General", "proveedor": "Proveedor Dos", "stock": 0},
    {"id": "t-mat-sello", "nombre": "Sellador Prueba", "unidad": "cartucho", "precio": 6000, "rendimiento": 10, "rendUnidad": "ml", "sistema": "General", "proveedor": "Proveedor Uno (Ana, +56 9 1234 5678)", "stock": 2},
]

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["materiales"] += [dict(m) for m in MATS]
    o = next(x for x in D["obras"] if x["id"] == "t-obra"); o.update({"m2": 68, "costoPrevisto": 1000000, "moPrevista": 400000})
    D["pedidos"] = []
    PIN = "2468"; next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        st = lambda js: pg.evaluate(js)
        cerrar = lambda: pg.evaluate("() => { const d = document.querySelector('#layer [data-close]'); if (d) d.click(); }")
        peds = lambda: st("() => (window.__dn.state.pedidos || []).filter(x => x.obraId === 't-obra')")
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-armarpedido]")
        assert "Sin pedidos" in pg.locator("#view").inner_text()
        # con montos ocultos, el pedido pide el PIN privado
        pg.click("[data-unlock]"); pg.fill("[name=pinpriv]", PIN); pg.click("[data-pinok]"); pg.wait_for_timeout(300)

        # armar con el buscador: marcar los de un sistema, buscar uno suelto, superficie y metros lineales
        pg.click("[data-armarpedido]"); pg.wait_for_selector("[data-buscar]")
        pg.click(".pickopc summary"); assert pg.input_value("[data-m2]") == "68" and pg.input_value("[data-mer]") == "10"
        pg.select_option("[data-sis]", "Sistema Prueba UI"); pg.fill("[data-ml]", "40")
        assert pg.locator(".pickitem input[value='t-mat-memb']").is_checked() and pg.locator(".pickitem input[value='t-mat-prim']").is_checked()
        pg.fill("[data-buscar]", "sellador prueba"); assert pg.locator(".pickitem").count() == 1
        pg.check(".pickitem input[value='t-mat-sello']")
        pg.fill("[data-buscar]", "sólid PRUEBA"); assert pg.locator(".pickitem").count() == 1 and "Proveedor Dos" in pg.locator(".pickprov h4").inner_text()
        pg.fill("[data-buscar]", ""); assert pg.locator(".pickitem input[value='t-mat-memb']").is_checked()   # lo marcado se mantiene al buscar
        assert pg.locator("[data-pickok]").inner_text().strip() == "Armar pedido con 3 productos"
        pg.click("[data-pickok]"); pg.wait_for_timeout(600)
        P = peds()   # además de los de prueba, entran los selladores «General» por ml del catálogo de referencia
        uno = next(x for x in P if x["proveedor"].startswith("Proveedor Uno")); dos = next(x for x in P if x["proveedor"] == "Proveedor Dos")
        q = {l["materialId"]: l["cantidad"] for x in (uno, dos) for l in x["lineas"]}
        assert q == {"t-mat-memb": 4, "t-mat-prim": 2, "t-mat-sello": 3}, q   # 68×1,1/15=5−1 · 68×1,1/50=2 · 40×1,1/10=5−2
        assert len(P) == 2 and all(x["estado"] == "Borrador" for x in P) and uno["total"] == 418000, P
        # armar otra vez con un producto de un proveedor que ya tiene borrador: se suma a ese pedido
        pg.click("[data-armarpedido]"); pg.wait_for_selector("[data-buscar]"); pg.fill("[data-buscar]", "solid prueba"); pg.check(".pickitem input[value='t-mat-solid']")
        pg.click("[data-pickok]"); pg.wait_for_timeout(600); pg.evaluate("() => { const d = document.querySelector('#layer [data-close]'); if (d) d.click(); }")
        assert len(peds()) == 2
        dos = st(f"() => window.__dn.byId('pedidos','{dos['id']}')"); assert [l["materialId"] for l in dos["lineas"]] == ["t-mat-prim", "t-mat-solid"] and dos["total"] == 157000, dos
        assert pg.locator("[data-pedido]").count() == len(P)
        assert pg.locator("[data-pedctl]").count() == 1

        # editar cantidad y precio: total al momento y guardado
        pg.click(f"[data-pedido='{uno['id']}']"); pg.wait_for_selector("[data-pedhoja] [data-q]")
        i = next(k for k, l in enumerate(uno["lineas"]) if l["materialId"] == "t-mat-memb")
        pg.fill(f"[data-q='{i}']", "5"); pg.fill(f"[data-pr='{i}']", "95000")
        assert pg.locator("[data-pedtotal]").inner_text().strip() == "$493.000", pg.locator("[data-pedtotal]").inner_text()
        # línea libre con decimales
        pg.click("[data-addlibre]"); pg.fill("[data-ln]", "Rodillo Prueba"); n = len(uno["lineas"])
        pg.fill(f"[data-q='{n}']", "2,5"); pg.fill(f"[data-pr='{n}']", "4000")
        assert pg.locator("[data-pedtotal]").inner_text().strip() == "$503.000"
        pg.click("[data-pedguardar]"); pg.wait_for_timeout(400)
        u = st(f"() => window.__dn.byId('pedidos','{uno['id']}')")
        assert u["total"] == 503000 and any(l["nombre"] == "Rodillo Prueba" and l["cantidad"] == 2.5 for l in u["lineas"]), u

        # texto para el proveedor: cantidades y dirección, con WhatsApp porque tiene teléfono
        pg.click("[data-pedtexto]"); pg.wait_for_selector("[data-txt]")
        t = pg.input_value("[data-txt]")
        assert "Drycochile" in t and "5 tineta Membrana Prueba" in t and "2,5 Rodillo Prueba" in t and "Calle Falsa 123, Ñuñoa" in t and "$" not in t, t
        assert "wa.me/56912345678" in pg.get_attribute("[data-wa]", "href")
        cerrar(); pg.goto(base + "/nueva/#hoy"); pg.wait_for_timeout(300)

        # aviso en Hoy mientras hay borradores
        pg.click("[data-fa=obras]"); pg.wait_for_timeout(200)
        assert "Pedido de materiales sin pagar · Obra Prueba" in pg.locator("#view").inner_text(), pg.locator("#view").inner_text()[:1500]

        # proveedor sin teléfono: sin botón de WhatsApp
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector(f"[data-pedido='{dos['id']}']")
        pg.click(f"[data-pedido='{dos['id']}']"); pg.wait_for_selector("[data-pedtexto]"); pg.click("[data-pedtexto]"); pg.wait_for_selector("[data-txt]")
        assert pg.locator("[data-wa]").count() == 0 and pg.locator("[data-copiar]").count() == 1

        # confirmar pago: crea la compra de Materiales en la obra
        cerrar(); ng = st("() => window.__dn.state.gastos.length")
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector(f"[data-pedido='{uno['id']}']")
        pg.click(f"[data-pedido='{uno['id']}']"); pg.wait_for_selector("[data-pedpagar]"); pg.click("[data-pedpagar]")
        pg.wait_for_selector("form [name=total]"); assert pg.input_value("[name=total]") == "$503.000"
        pg.fill("[name=folio]", "777"); pg.click("[data-guardar]"); pg.wait_for_timeout(500)
        assert st("() => window.__dn.state.gastos.length") == ng + 1
        g = st("() => window.__dn.state.gastos.slice(-1)[0]")
        assert g["categoria"] == "Materiales" and g["obraId"] == "t-obra" and g["total"] == 503000 and g["proveedor"] == "Proveedor Uno" and g["folio"] == "777" and g["pedidoId"] == uno["id"], g
        assert g["monto"] == round(503000 / 1.19) or abs(g["monto"] - 503000 / 1.19) <= 1, g
        u = st(f"() => window.__dn.byId('pedidos','{uno['id']}')"); assert u["estado"] == "Pagado" and u["gastoId"] == g["id"], u

        # editar un pedido pagado: pregunta si actualiza la compra
        pg.click(f"[data-pedido='{uno['id']}']"); pg.wait_for_selector("[data-pedhoja] [data-q]")
        pg.fill(f"[data-q='{i}']", "4"); pg.click("[data-pedguardar]"); pg.wait_for_selector("[data-si]")
        pg.click("[data-si]"); pg.wait_for_timeout(400)
        g2 = st(f"() => window.__dn.byId('gastos','{g['id']}')"); assert g2["total"] == 408000, g2

        # recibir con sobrante: suma al stock
        pg.wait_for_selector("[data-pedrecibido]"); pg.click("[data-pedrecibido]"); pg.wait_for_selector("[data-sob='t-mat-memb']")
        pg.fill("[data-sob='t-mat-memb']", "1"); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        assert st("() => window.__dn.byId('materiales','t-mat-memb').stock") == 2
        assert st(f"() => window.__dn.byId('pedidos','{uno['id']}').estado") == "Recibido"

        # eliminar un pedido pagado: la compra se mantiene
        pg.click(f"[data-pedido='{uno['id']}']"); pg.wait_for_selector("[data-pedborrar]"); pg.click("[data-pedborrar]")
        assert "se mantiene" in pg.locator(".sheet").inner_text()
        pg.click("[data-si]"); pg.wait_for_timeout(400)
        assert st(f"() => window.__dn.byId('pedidos','{uno['id']}')") is None
        assert st(f"() => window.__dn.byId('gastos','{g['id']}')") is not None

        # dentro de un pedido: + Agregar productos con el buscador
        pg.click(f"[data-pedido='{dos['id']}']"); pg.wait_for_selector("[data-addprod]"); pg.click("[data-addprod]"); pg.wait_for_selector("[data-buscar]")
        pg.fill("[data-buscar]", "membrana prueba"); pg.check(".pickitem input[value='t-mat-memb']")
        assert pg.locator("[data-pickok]").inner_text().strip() == "Agregar 1 producto"
        pg.click("[data-pickok]"); pg.wait_for_selector("[data-pedhoja] [data-q]")
        v = st(f"() => window.__dn.byId('pedidos','{dos['id']}')")
        assert [l["materialId"] for l in v["lineas"]] == ["t-mat-prim", "t-mat-solid", "t-mat-memb"] and v["total"] == 157000 + 3 * 100000, v   # 5 necesarias − 2 en bodega (el sobrante que se recibió antes)
        # producto de otro proveedor: queda en el catálogo y en un pedido nuevo de ese proveedor
        cerrar(); pg.click("[data-armarpedido]"); pg.wait_for_selector("[data-buscar]"); pg.fill("[data-buscar]", "Rodillo Especial Prueba")
        assert "otro proveedor" in pg.locator("[data-picklista]").inner_text()
        pg.click("[data-otro]"); pg.wait_for_selector("form [name=proveedor]"); assert pg.input_value("[name=nombre]") == "Rodillo Especial Prueba"
        pg.fill("[name=proveedor]", "Ferretería Prueba"); pg.fill("[name=telefono]", "+56 9 8765 4321"); pg.fill("[name=precio]", "4990"); pg.fill("[name=cantidad]", "2")
        pg.click("[data-guardar]"); pg.wait_for_selector("[data-pedhoja] [data-q]")
        m = st("() => window.__dn.state.materiales.find(x => x.nombre === 'Rodillo Especial Prueba')")
        assert m and m["proveedor"] == "Ferretería Prueba (+56 9 8765 4321)" and m["precio"] == 4990, m
        f = [x for x in peds() if x["proveedor"].startswith("Ferretería Prueba")]
        assert len(f) == 1 and f[0]["total"] == 9980 and f[0]["lineas"][0]["materialId"] == m["id"], f
        # con un proveedor que ya existe (aunque se escriba distinto) va a su borrador, sin guardar en el catálogo
        cerrar(); pg.click("[data-armarpedido]"); pg.wait_for_selector("[data-buscar]"); pg.click("[data-otro]"); pg.wait_for_selector("form [name=proveedor]")
        pg.fill("[name=nombre]", "Huincha Prueba"); pg.fill("[name=proveedor]", "proveedor dos"); pg.fill("[name=precio]", "3000"); pg.select_option("[name=guardarCat]", "No")
        pg.click("[data-guardar]"); pg.wait_for_selector("[data-pedhoja] [data-q]")
        v = st(f"() => window.__dn.byId('pedidos','{dos['id']}')"); assert v["lineas"][-1]["nombre"] == "Huincha Prueba" and v["lineas"][-1]["materialId"] is None, v
        assert not st("() => window.__dn.state.materiales.some(x => x.nombre === 'Huincha Prueba')")
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_pedidos")

main()
