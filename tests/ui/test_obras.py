"""Obras: lista, ficha con cifras iguales a la app actual, costo previsto, gasto, mano de obra, adicional,
bitácora, foto, cierre, revisión anual y solo lectura."""
import json, base64, hashlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all, FIX, TODAY

PIN = "2468"
def money(n):
    v = round(n); return ("−" if v < 0 else "") + "$" + f"{abs(v):,}".replace(",", ".")
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")

def main():
    G = json.loads((FIX / "golden.json").read_text())
    gid = sorted(G["obras"])[0]; R = G["obras"][gid]["res"]
    srv, base = serve(); D = with_all(data()); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        st = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#obras"); pg.wait_for_selector("#view[data-route=obras] [data-obra]")
        assert pg.locator("[data-obra]").count() == len([o for o in D["obras"] if o.get("estado") != "Terminada"])
        # agendar una obra activa desde la lista: inicio, hora y días hábiles (pedido de Nicolás, 09-12-2026)
        assert pg.locator("[data-agendar]").count() == pg.locator("[data-obra]").count()
        pg.click("[data-agendar=t-obra]"); pg.wait_for_selector("form [name=inicio]")
        pg.fill("[name=inicio]", "2026-12-15"); pg.fill("[name=hora]", "09:00"); pg.fill("[name=dias]", "4"); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        o = st("() => window.__dn.byId('obras','t-obra')"); assert o["inicio"] == "2026-12-15" and o["termino"] == "2026-12-18", o
        ai = st("() => window.__dn.state.agenda.find(a => a.obraId === 't-obra' && a.tipo === 'Inicio de obra')")
        assert ai and ai["fecha"] == "2026-12-15" and ai["hora"] == "09:00" and not ai["hecho"], ai
        assert "15-12" in pg.locator("[data-obra=t-obra]").inner_text() or "15 dic" in pg.locator("[data-obra=t-obra]").inner_text().lower(), pg.locator("[data-obra=t-obra]").inner_text()
        pg.click("[data-f=todas]"); pg.wait_for_timeout(200)
        assert pg.locator("[data-obra]").count() == len(D["obras"])
        # montos ocultos sin PIN privado
        pg.goto(base + f"/nueva/#obras/{gid}"); pg.wait_for_selector("[data-k=venta]")
        assert pg.locator("[data-k=venta]").inner_text().strip() == "••••••"
        pg.click("[data-unlock]"); pg.fill("[name=pinpriv]", PIN); pg.click("[data-pinok]"); pg.wait_for_timeout(300)
        for k, v in [("venta", R["venta"]), ("costo", R["costo"]), ("gan", R["gan"]), ("porCobrar", R["porCobrar"])]:
            assert pg.locator(f"[data-k={k}]").inner_text().strip() == money(v), (k, pg.locator(f"[data-k={k}]").inner_text())
        assert pg.locator("[data-gasto]").count() == len(R["G"])
        # obra sin costo previsto
        pg.goto(base + "/nueva/#obras/t-obra"); pg.wait_for_selector("[data-previsto]")
        pg.click("[data-previsto]"); pg.fill("[name=costoPrevisto]", "500000"); pg.fill("[name=moPrevista]", "200000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        o = st("() => window.__dn.byId('obras','t-obra')"); assert o["costoPrevisto"] == 500000 and o["moPrevista"] == 200000, o
        # gasto desde la obra
        pg.click("[data-add=gasto]"); assert pg.input_value("[name=obraId]") == "t-obra"
        pg.fill("[name=total]", "119000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        # mano de obra: días por valor día
        pg.click("[data-add=mo]"); pg.fill("[name=proveedor]", "Maestro Prueba"); pg.fill("[name=dias]", "3"); pg.fill("[name=valorDia]", "45000")
        pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        gm = st("() => window.__dn.state.gastos.slice(-1)[0]")
        assert gm["categoria"] == "Mano de obra" and gm["documento"] == "Sin documento" and gm["total"] == 135000 and gm["monto"] == 135000 and gm["obraId"] == "t-obra", gm
        assert pg.locator("[data-nivel]").get_attribute("data-nivel") in ("ok", "warn", "bad")
        # adicional
        neto0 = round(+(o.get("neto") or 0))
        pg.click("[data-add=adicional]"); pg.fill("[name=desc]", "Sello extra"); pg.fill("[name=neto]", "150000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        o = st("() => window.__dn.byId('obras','t-obra')"); assert o["neto"] == neto0 + 150000 and o["adicionales"][-1]["desc"] == "Sello extra", o
        # bitácora
        pg.click("[data-add=bitacora]"); pg.select_option("[name=tipo]", "Avance"); pg.fill("[name=valor]", "50 %"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        bt = st("() => window.__dn.state.bitacora.slice(-1)[0]"); assert bt["obraId"] == "t-obra" and bt["tipo"] == "Avance" and bt["fecha"] == TODAY, bt
        # foto
        pg.click("[data-add=foto]"); pg.select_option("[name=etapa]", "Antes")
        pg.set_input_files("[name=archivo]", files=[{"name": "a.png", "mimeType": "image/png", "buffer": PNG}]); pg.click("[data-guardar]"); pg.wait_for_timeout(600)
        ft = st("() => window.__dn.state.fotos.slice(-1)[0]"); assert ft["obraId"] == "t-obra" and ft["etapa"] == "Antes" and ft["src"].startswith("img/foto-"), ft
        assert pg.locator("[data-foto]").count() >= 1
        # cierre
        pg.check("[data-cie=informe]"); pg.wait_for_timeout(200)
        assert st("() => window.__dn.byId('obras','t-obra').cierre.informe") == TODAY
        # revisión anual sin fecha propuesta
        pg.click("[data-revanual]"); pg.wait_for_selector("form [name=titulo]")
        assert pg.input_value("[name=tipo]") == "Revisión de obra" and pg.input_value("[name=obraId]") == "t-obra" and pg.input_value("[name=fecha]") == ""
        pg.keyboard.press("Escape")
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        pg.screenshot(path="/tmp/obra_ficha_390.png", full_page=True)
        assert not errs, errs
        ctx.close()
        ctx2, pg2, errs2 = open_app(b, base, D, [], width=390, rol="Solo lectura")
        pg2.goto(base + "/nueva/#obras/t-obra"); pg2.wait_for_timeout(500)
        assert pg2.locator("[data-add]").count() == 0 and pg2.locator("[data-cie]:enabled").count() == 0
        assert not errs2, errs2
        b.close()
    srv.shutdown(); print("PASS test_obras")
if __name__ == "__main__":
    main()
