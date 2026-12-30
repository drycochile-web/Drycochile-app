"""Dinero con datos reales: Mis números, cobros por antigüedad, Flow, gastos, fijos, caja y contabilidad iguales a la app actual."""
import json, hashlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, FIX, TODAY

PIN = "2468"
def money(n):
    v = round(n); return ("−" if v < 0 else "") + "$" + f"{abs(v):,}".replace(",", ".")

def main():
    G = json.loads((FIX / "golden.json").read_text()); m = TODAY[:7]; Mm = G["meses"][m]; C = G["conta"][m]
    srv, base = serve(); D = data(); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
    D["cobros"].append({"id": "t-flow", "estado": "Pagado", "monto": 100000, "medio": "Flow (tarjeta)", "fecha": "2026-12-02", "doc": "Sin documento", "tipo": "Otro"})
    D["cobros"].append({"id": "t-prox", "estado": "Pendiente", "monto": 1234567, "vence": "2026-12-20", "doc": "Factura", "tipo": "Saldo final"})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390, previstos=False)
        pg.goto(base + "/nueva/#dinero"); pg.wait_for_selector("#view[data-route=dinero] [data-tab]")
        # montos visibles por defecto; el ojo de arriba los oculta y «Mostrar» los vuelve a ver sin PIN (10-12-2026)
        assert pg.locator("[data-k=ventas]").inner_text().strip() != "••••••"
        pg.click("#btn-privado"); pg.wait_for_timeout(200); assert pg.locator("[data-k=ventas]").inner_text().strip() == "••••••"
        pg.click("[data-unlock]"); pg.wait_for_timeout(300)
        # Mis números del mes (sin el cobro de prueba de Flow: se compara un mes sin él)
        pg.goto(base + "/nueva/#dinero/resumen/2026-11"); pg.wait_for_selector("[data-k=ventas]")
        N = G["meses"]["2026-11"]
        # el cálculo de la app anterior (venta al terminar la obra) sigue igual, como misMesObras
        O = pg.evaluate("() => window.__ctx().motor.misMesObras('2026-11')")
        for k in ("ventas", "cd", "cg", "gan"): assert round(O[k]) == round(N[k]), (k, O[k], N[k])
        # la pantalla muestra Mis números por caja (opción A de Nicolás, 10-12-2026): pagos y gastos del mes
        Rc = pg.evaluate("() => window.__ctx().motor.misMes('2026-11')")
        assert Rc["porCaja"]
        for k in ("ventas", "cd", "cg", "gan"):
            assert pg.locator(f"[data-k={k}]").inner_text().strip() == money(Rc[k]), (k, pg.locator(f"[data-k={k}]").inner_text())
        assert pg.locator("[data-obrames]").count() == len(Rc["OB"])
        assert pg.locator("[data-k=saldoF22]").count() == 1
        # hasta marzo 2027 no se aplica impuesto sobre la ganancia del mes (pedido de Nicolás, 09-12-2026)
        assert pg.locator("[data-k=impM]").count() == 0 and pg.locator("[data-k=despues]").count() == 0
        # cobros: por antigüedad y Flow pendiente
        pg.goto(base + "/nueva/#dinero/cobros"); pg.wait_for_selector("[data-tramo]")
        # «Te deben ahora» siempre se ve; los tramos de más de 30 días, solo si tienen algo (30-12-2026)
        Tm = pg.evaluate("() => window.__ctx().motor.cobTramos().map(x => x[1].length)")
        assert pg.locator("[data-tramo]").count() == 1 + sum(1 for n in Tm[1:] if n), Tm
        # próximos pagos: un pago con fecha futura se ve con su monto y fecha, y los tres totales cuadran con el motor
        assert "$1.234.567" in pg.locator("[data-proximos] [data-cobrorow=t-prox]").inner_text() and "se espera el 20 dic" in pg.locator("[data-proximos] [data-cobrorow=t-prox]").inner_text()
        R = pg.evaluate("() => window.__ctx().motor.porCobrarRes().map(x => [x.monto, x.exig])")
        assert pg.locator("[data-k=totalpc]").inner_text().strip() == money(sum(x[0] for x in R))
        assert pg.locator("[data-k=ahora]").inner_text().strip() == money(sum(x[1] for x in R))
        pg.click("[data-proximos] [data-cobrorow=t-prox]"); pg.wait_for_selector(".sheet, [role=dialog]"); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        assert pg.locator("[data-flow=t-flow]").count() == 1
        pg.click("[data-flow=t-flow] [data-flowcom]"); pg.wait_for_timeout(300)
        gf = pg.evaluate("() => window.__dn.state.gastos.find(g => g.comisionDe === 't-flow')")
        assert gf and gf["proveedor"] == "Flow" and gf["porRecibir"] == "Sí", gf
        assert pg.locator("[data-flow=t-flow]").count() == 0
        # gastos del mes
        pg.goto(base + f"/nueva/#dinero/gastos/{m}"); pg.wait_for_selector("[data-vista=gastos]")
        n_mes = pg.evaluate(f"() => window.__dn.state.gastos.filter(g => String(g.fecha || '').startsWith('{m}')).length")
        assert pg.locator("[data-gastorow]").count() == n_mes, (pg.locator("[data-gastorow]").count(), n_mes)
        # fijos: pagar uno crea el gasto enlazado
        pg.goto(base + "/nueva/#dinero/fijos"); pg.wait_for_selector("[data-vista=fijos]")
        assert pg.locator("[data-fijo]").count() == len(D["fijos"])
        if pg.locator("[data-pagar]").count():
            fid = pg.locator("[data-pagar]").first.get_attribute("data-pagar")
            pg.locator("[data-pagar]").first.click(); pg.wait_for_selector("form [name=total]"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
            assert pg.evaluate(f"() => window.__dn.state.gastos.some(g => g.fijoId === {json.dumps(fid)})")
        # la pestaña elegida queda a la vista aunque no quepa en el teléfono (30-12-2026)
        pg.goto(base + "/nueva/#dinero/conta/2026-11"); pg.wait_for_selector("[data-k=f29]")
        assert pg.evaluate("() => { const r = document.querySelector('[data-tab=conta]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }")
        # contabilidad del mes anterior (cifras de la app actual)
        Cn = G["conta"]["2026-11"]
        pg.goto(base + "/nueva/#dinero/conta/2026-11"); pg.wait_for_selector("[data-k=f29]")
        for k in ("deb", "cred", "ppm", "f29"):
            assert pg.locator(f"[data-k={k}]").inner_text().strip() == money(Cn[k]), (k, pg.locator(f"[data-k={k}]").inner_text())
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        pg.screenshot(path="/tmp/dinero_conta_390.png", full_page=True)
        pg.goto(base + "/nueva/#dinero/resumen/2026-11"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/dinero_resumen_390.png", full_page=True)
        assert not errs, errs
        ctx.close()
        # caja y proyección con los datos tal cual (sin registros de prueba)
        D2 = data(); next(x for x in D2["config"] if x["id"] == "privado")["hash"] = hashlib.sha256(("drycochile:" + PIN).encode()).hexdigest()
        ctx2, pg2, errs2 = open_app(b, base, D2, [], width=390, previstos=False)
        pg2.goto(base + "/nueva/#dinero/caja"); pg2.wait_for_selector("[data-k=caja]")
        assert pg2.locator("[data-k=caja]").inner_text().strip() == money(G["proy"]["caja"])
        for i, bk in enumerate(G["proy"]["B"]):
            assert pg2.locator(f"[data-tramocaja='{i}'] [data-k=fin]").inner_text().strip() == money(bk["fin"])
        pg2.screenshot(path="/tmp/dinero_caja_390.png", full_page=True)
        assert not errs2, errs2
        b.close()
    srv.shutdown(); print("PASS test_dinero")
if __name__ == "__main__":
    main()
