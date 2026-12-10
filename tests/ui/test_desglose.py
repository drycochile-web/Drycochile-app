"""Mis números: tocar ventas, costos directos o gastos generales muestra de qué se compone el monto (pedido de Nicolás, 10-12-2026)."""
import re
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def num(t): return int(re.sub(r"[^\d]", "", t) or 0)

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        for mes in ("2026-11", "2026-12"):
            pg.goto(base + f"/nueva/#dinero/resumen/{mes}"); pg.wait_for_selector("[data-k=ventas]")
            for k in ("ventas", "cd", "cg"):
                total = num(pg.locator(f"[data-k={k}]").inner_text())
                pg.click(f"[data-desglose={k}]"); pg.wait_for_selector("[data-desglosehoja]")
                filas = pg.locator("[data-desglosehoja] [data-dmonto]")
                suma = sum(num(filas.nth(i).inner_text()) for i in range(filas.count()))
                assert abs(suma - total) <= filas.count(), (mes, k, suma, total)   # redondeo de a $1 por fila
                assert num(pg.locator("[data-desglosehoja] [data-dtotal]").inner_text()) == total
                if total: assert filas.count() > 0
                pg.evaluate("() => document.querySelector('#layer [data-close]').click()"); pg.wait_for_timeout(100)
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_desglose")

main()
