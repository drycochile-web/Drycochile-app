"""Cada monto de Caja y de Mis números se toca y muestra los movimientos que suman ese total (pedido de Nicolás, 12-12-2026)."""
import re
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def num(t):
    t = t.strip(); v = int(re.sub(r"[^\d]", "", t) or 0)
    return -v if t.startswith("−") or t.startswith("-") else v

def suma_hoja(pg):
    filas = pg.locator("[data-desglosehoja] [data-dmonto]")
    return sum(num(filas.nth(i).inner_text()) for i in range(filas.count())), filas.count()

def cerrar(pg):
    pg.evaluate("() => document.querySelector('#layer [data-close]').click()"); pg.wait_for_timeout(100)

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        pg.goto(base + "/nueva/#dinero/caja"); pg.wait_for_selector("[data-cajad=hoy]")
        caja = num(pg.locator("[data-k=caja]").inner_text())
        pg.click("[data-cajad=hoy]"); pg.wait_for_selector("[data-desglosehoja]")
        pg.evaluate("() => document.querySelectorAll('[data-desglosehoja] details').forEach(d => d.open = true)")
        s, n = suma_hoja(pg); assert s == caja, (s, caja); assert num(pg.locator("[data-dtotal]").inner_text()) == caja
        if caja: assert n > 0
        cerrar(pg)
        for i in range(3):
            for k, signo in (("ent", 1), ("sal", -1)):
                tot = num(pg.locator(f"[data-cajad={k}-{i}] [data-k]").inner_text())
                pg.click(f"[data-cajad={k}-{i}]"); pg.wait_for_selector("[data-desglosehoja]")
                s, n = suma_hoja(pg); assert s == signo * tot, (k, i, s, tot); cerrar(pg)
            fin = num(pg.locator(f"[data-cajad=fin-{i}] [data-k]").inner_text())
            pg.click(f"[data-cajad=fin-{i}]"); pg.wait_for_selector("[data-desglosehoja]")
            s, _ = suma_hoja(pg); assert s == fin, (i, s, fin)
            pg.click("[data-desglosehoja] [data-dsub=hoy]"); pg.wait_for_selector("[data-desglosehoja] details")   # una línea abre su detalle
            cerrar(pg)
        pg.goto(base + "/nueva/#dinero/resumen/2026-12"); pg.wait_for_selector("[data-desglose=mb]")
        for k in ("mb", "gan"):
            tot = num(pg.locator(f"[data-k={k}]").inner_text())
            pg.click(f"[data-desglose={k}]"); pg.wait_for_selector("[data-desglosehoja]")
            s, _ = suma_hoja(pg); assert abs(s - tot) <= 1, (k, s, tot)
            pg.click("[data-desglosehoja] [data-dsub=ventas]"); pg.wait_for_selector("[data-desglosehoja] [data-dtotal]")
            cerrar(pg)
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("[data-irk]")
        pg.click("[data-irk='#dinero/caja']"); pg.wait_for_selector("[data-cajad=hoy]")
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_caja_desglose")

main()
