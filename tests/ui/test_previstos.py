"""Proyectos sin fecha exacta aparecen en su mes previsto: agenda del mes, lista de agenda, obras y cotización (pedido de Nicolás, 12-12-2026)."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all, TODAY

def items(D, c): return list(D[c].values()) if isinstance(D[c], dict) else D[c]

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    y, m = int(TODAY[:4]), int(TODAY[5:7]); sig = f"{y + (m == 12)}-{(m % 12) + 1:02d}"
    o = next(x for x in items(D, "obras") if x.get("estado") != "Terminada")
    o["inicio"] = None; o["termino"] = None; o["mesPrevisto"] = sig; o["estado"] = "Programada"
    for a in items(D, "agenda"):
        if a.get("obraId") == o["id"]: a["obraId"] = None
    obra_de = {x.get("cotizacionId") for x in items(D, "obras")} | {c for x in items(D, "obras") for c in (x.get("cotizaciones") or [])}
    c = next(x for x in items(D, "cotizaciones") if x["id"] not in obra_de and x.get("estado") in ("Enviada", "Aceptada"))
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, D, calls, width=390)
        pg.goto(base + f"/nueva/#agenda/mes/{sig}-15"); pg.wait_for_selector(f"[data-previstosmes='{sig}']")
        assert pg.locator(f"[data-previsto='obras/{o['id']}']").count() == 1
        pg.goto(base + f"/nueva/#agenda/mes/{TODAY}"); pg.wait_for_selector(".cal-month")
        assert pg.locator(f"[data-previsto='obras/{o['id']}']").count() == 0      # no aparece en otro mes
        pg.goto(base + "/nueva/#agenda/lista/" + TODAY); pg.wait_for_selector("[data-previstos]")
        assert pg.locator(f"[data-previstos] [data-previsto='obras/{o['id']}']").count() == 1
        pg.goto(base + "/nueva/#obras"); pg.wait_for_selector(f"[data-obra='{o['id']}']")
        assert "Previsto para" in pg.locator(f"[data-obra='{o['id']}']").inner_text()
        # fijar el mes previsto de una cotización sin obra desde su ficha
        pg.goto(base + f"/nueva/#comercial/cotizaciones/{c['id']}"); pg.wait_for_selector("[data-mesprev]")
        pg.click("[data-mesprev]"); pg.fill("#layer input[name=mesPrevisto]", sig); pg.click("#layer [data-guardar]")
        pg.wait_for_selector("[data-cotprevisto]")
        pg.goto(base + f"/nueva/#agenda/mes/{sig}-01"); pg.wait_for_selector(f"[data-previsto='cotizaciones/{c['id']}']")
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_previstos")

main()
