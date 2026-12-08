"""Abrir un registro real para corregirlo y guardar sin tocar nada no cambia ni un dato en la planilla
(ni valores fuera de lista, ni textos donde va un número, ni campos que el formulario no muestra)."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data(); calls = []
    next(x for x in D["config"] if x["id"] == "privado")["hash"] = ""
    raro = next(s for s in D["solicitudes"] if isinstance(s.get("m2"), str) and not s["m2"].replace(".", "").isdigit())   # m² escrito como texto
    casos = [("obras", D["obras"][0]["id"]), ("obras", "obra-1403"), ("cobros", D["cobros"][0]["id"]), ("cobros", "cob-1403-iva"), ("gastos", D["gastos"][0]["id"]), ("gastos", D["gastos"][-1]["id"]),
             ("cotizaciones", "cot-1391"), ("cotizaciones", D["cotizaciones"][0]["id"]), ("solicitudes", raro["id"]), ("solicitudes", D["solicitudes"][0]["id"]), ("agenda", D["agenda"][0]["id"]), ("clientes", D["clientes"][0]["id"])]
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, D, calls, sandbox=False)
        pg.goto(base + "/nueva/#mas")
        for c, i in casos:
            antes = pg.evaluate(f"() => JSON.stringify(window.__dn.byId('{c}','{i}'))"); n = len([x for x in calls if x["fn"] == "put"])
            pg.evaluate(f"async () => {{ const m = await import('./js/views/registros.js'); m.editar(window.__ctx(), '{c}', window.__dn.byId('{c}','{i}')); }}")
            pg.wait_for_selector("#layer form [data-guardar]"); pg.click("[data-guardar]"); pg.wait_for_selector("#layer form", state="detached")
            despues = pg.evaluate(f"() => JSON.stringify(window.__dn.byId('{c}','{i}'))")
            assert antes == despues, (c, i, [k for k in json.loads(antes) if json.loads(antes).get(k) != json.loads(despues).get(k)], [x["args"][3] for x in calls if x["fn"] == "put"][-2:])
            assert len([x for x in calls if x["fn"] == "put"]) == n, (c, i, "no debe enviar nada a la planilla")
        assert not errs, errs
    print(f"PASS test_editar_sin_cambios ({len(casos)} registros reales)")

if __name__ == "__main__":
    main()
