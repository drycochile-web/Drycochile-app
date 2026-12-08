"""SII y caja: cuadre del RCV con la app, F29 presentado, PPM, cuadratura con el banco y movimientos de caja."""
import json, hashlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, FIX, TODAY

PIN = "2468"
def main():
    G = json.loads((FIX / "golden.json").read_text()); m = "2026-11"
    C = [x for x in G["conta"][m]["C"] if x["doc"] == "Factura" and "".join(ch for ch in str(x["folio"]) if ch.isdigit())]
    assert len(C) >= 3, "se necesitan al menos 3 facturas de compra en el mes de referencia"
    rows = ["Nro;Tipo Doc;Tipo Compra;RUT Proveedor;Razon Social;Folio;Fecha Docto;Monto Exento;Monto Neto;Monto IVA Recuperable;Monto Total"]
    for i, x in enumerate(C[1:]):  # la primera falta en el SII
        tot = x["total"] + (5000 if i == 0 else 0)  # la segunda tiene diferencia
        f = x["fecha"].split("-"); rows.append(f"{i+1};33;Del Giro;76000000-0;Proveedor;{''.join(ch for ch in str(x['folio']) if ch.isdigit())};{f[2]}/{f[1]}/{f[0]};0;{x['neto']};{x['iva']};{tot}")
    rows.append("99;33;Del Giro;76999999-9;Proveedor Nuevo;888777;20/11/2026;0;100000;19000;119000")
    csv = "\n".join(rows).encode("utf-8")
    srv, base = serve(); D = data(); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        ev = lambda js: pg.evaluate(js)
        pg.goto(base + f"/nueva/#dinero/conta/{m}"); pg.wait_for_selector("[data-unlock]")
        pg.click("[data-unlock]"); pg.fill("[name=pinpriv]", PIN); pg.click("[data-pinok]"); pg.wait_for_selector("[data-rcv]")
        pg.set_input_files("[data-rcv]", files=[{"name": "RCV_COMPRA.csv", "mimeType": "text/csv", "buffer": csv}]); pg.wait_for_selector("[data-rcvres]")
        assert pg.locator("[data-rcvres] [data-k=ok]").inner_text().strip() == str(len(C) - 2)
        assert pg.locator("[data-rcvres] [data-k=dif]").inner_text().strip() == "1"
        assert pg.locator("[data-rcvres] [data-k=faltaApp]").inner_text().strip() == "1"
        assert int(pg.locator("[data-rcvres] [data-k=faltaSII]").inner_text().strip()) >= 1
        pg.click("[data-agregarsii='888777']"); pg.wait_for_selector("form [name=total]")
        assert pg.input_value("[name=folio]") == "888777" and pg.input_value("[name=fecha]") == "2026-11-20"
        pg.keyboard.press("Escape")
        # F29 presentado con pago en caja
        pg.click("[data-f29]"); pg.fill("[name=folio]", "123456"); pg.fill("[name=c91]", "886158"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        f29 = ev("() => window.__dn.byId('config','f29').periodos['2026-11']"); assert f29["c91"] == 886158 and f29["folio"] == "123456", f29
        mv = ev("() => window.__dn.state.movcaja.filter(x => x.periodo === '2026-11' && x.tipo === 'Pago de impuestos (F29)')"); assert len(mv) >= 1
        # PPM conserva lo demás
        nota0 = ev("() => window.__dn.byId('config','contabilidad').nota")
        pg.click("[data-ppm]"); pg.fill("[name=ppm]", "0,125"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        cc = ev("() => window.__dn.byId('config','contabilidad')"); assert cc["ppm"] == 0.125 and cc.get("nota") == nota0, cc
        # caja: cuadratura con el banco y movimiento
        pg.goto(base + f"/nueva/#dinero/caja/{m}"); pg.wait_for_selector("[data-cuadsave]")
        pg.fill("[name=saldobanco]", "1645215"); pg.click("[data-cuadsave]"); pg.wait_for_timeout(300)
        q = ev(f"() => window.__dn.byId('cuadraturas','{m}')"); assert q["saldo"] == 1645215 and q["mes"] == m, q
        assert pg.locator("[data-cuadre]").count() == 1
        pg.click("[data-nuevomov]"); pg.select_option("[name=tipo]", "Retiro de utilidades"); pg.fill("[name=monto]", "200000"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        assert ev("() => window.__dn.state.movcaja.some(x => x.tipo === 'Retiro de utilidades' && x.monto === 200000)")
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        pg.screenshot(path="/tmp/sii_390.png", full_page=True)
        assert not errs, errs
        b.close()
    srv.shutdown(); print("PASS test_sii")
if __name__ == "__main__":
    main()
