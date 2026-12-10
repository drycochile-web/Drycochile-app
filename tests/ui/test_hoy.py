"""Pestaña Hoy con datos reales: cifras iguales a la app actual, próximo, carga rápida en modo prueba."""
import json, re
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, FIX, with_visita

PROHIBIDAS = ["sin costo", "gratis", "sin compromiso", "imagen referencial", "imagen real de proyecto", "anticorrosivo"]
def money(n):
    v = round(n); s = "$" + f"{abs(v):,}".replace(",", ".")
    return ("−" if v < 0 else "") + s

import hashlib
PIN_PRIV = "2468"
def main():
    G = json.loads((FIX / "golden.json").read_text())
    exp = {"k-caja": G["proy"]["caja"], "k-porcobrar": sum(x["exig"] for x in G["porCobrar"]),
           "k-porpagar": G["proy"]["B"][0]["sal"], "k-ganancia": G["meses"]["2026-12"]["gan"]}
    srv, base = serve(); D = with_visita(data()); calls = []
    priv = next(x for x in D["config"] if x["id"] == "privado")
    priv["hash"] = hashlib.sha256(("drycochile:" + PIN_PRIV).encode()).hexdigest()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, previstos=False)
        # montos visibles por defecto; con el ojo de arriba se ocultan también en Atención (10-12-2026)
        pg.click("#btn-privado"); pg.wait_for_timeout(200); assert pg.locator("#k-caja").inner_text().strip() == "••••••", pg.locator("#k-caja").inner_text()
        assert not re.search(r"\$\d", pg.locator("#atencion").inner_text()), "montos visibles en Atención con montos ocultos"
        pg.click("[data-unlock]"); pg.wait_for_timeout(300)
        # ganancia del mes: por caja (opción A, 10-12-2026); la de la app anterior sigue en misMesObras
        assert round(pg.evaluate("() => window.__ctx().motor.misMesObras('2026-12').gan")) == round(exp["k-ganancia"])
        exp["k-ganancia"] = pg.evaluate("() => window.__ctx().motor.misMes('2026-12').gan")
        for k, v in exp.items():
            got = pg.locator("#" + k).inner_text().strip()
            assert got == money(v), (k, got, money(v))
        prox = pg.locator("#proximo").inner_text()
        assert "Edificio Prueba" in prox and "15:30" in prox, prox[:300]
        assert pg.locator(".dayhead h1").inner_text().strip().lower().startswith("martes 8")
        vis = pg.locator("#atencion > .item:visible").count()
        assert vis <= 14, f"Atención muestra {vis} filas; debe agrupar"
        if pg.locator("[data-mas]").count():
            g = pg.locator("[data-mas]").first.get_attribute("data-mas")
            pg.locator("[data-mas]").first.click(); pg.wait_for_timeout(150)
            assert pg.locator(f"[data-g={g}]").count() > 0 and pg.locator(f"[data-g={g}]:visible").count() == pg.locator(f"[data-g={g}]").count()
        txt = pg.inner_text("body").lower()
        for x in PROHIBIDAS: assert x not in txt, x
        # carga rápida de gasto en modo prueba
        n0 = pg.evaluate("() => window.__dn.state.gastos.length")
        pg.click("#fab"); pg.click("[data-quick=gasto]")
        pg.fill("[name=total]", "119000"); pg.fill("[name=proveedor]", "Proveedor prueba")
        obra = D["obras"][0]["id"]
        pg.select_option("[name=obraId]", obra)
        pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        g = pg.evaluate("() => window.__dn.state.gastos.slice(-1)[0]")
        assert pg.evaluate("() => window.__dn.state.gastos.length") == n0 + 1
        assert g["obraId"] == obra and g["monto"] == 100000 and g["iva"] == 19000, g
        assert g["fecha"] == "2026-12-08"
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")], "modo prueba escribió en la planilla"
        # el cobro rápido permite fecha esperada de pago
        pg.click("#fab"); pg.click("[data-quick=cobro]"); assert pg.locator("[name=vence]").count() == 1, "falta la fecha esperada de pago"
        pg.keyboard.press("Escape")
        # «¿Cobraste la visita?» responde y desaparece
        n_cv = pg.locator("[data-cv]").count()
        if n_cv:
            pg.locator("[data-cv=Sí]").first.click(); pg.wait_for_timeout(200)
            assert pg.locator("[data-cv]").count() < n_cv
        pg.screenshot(path="/tmp/hoy_real_390.png", full_page=True)
        assert not errs, errs
        ctx.close()
        # usuario de solo lectura: sin botón «+» ni respuestas que modifiquen
        D2 = json.loads(json.dumps(D)); calls2 = []
        ctx2, pg2, errs2 = open_app(b, base, D2, calls2, rol="Solo lectura", previstos=False)
        assert pg2.locator("#fab").is_hidden(), "solo lectura no debe ver «+»"
        assert pg2.locator("[data-cv]").count() == 0
        assert not errs2, errs2
        b.close()
    srv.shutdown(); print("PASS test_hoy")
if __name__ == "__main__":
    main()
