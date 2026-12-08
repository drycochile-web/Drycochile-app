"""Agendar visita técnica desde una solicitud (igual que la app anterior): crea el cliente con su origen si falta,
propone mañana, deja la visita en la agenda con cliente y dirección, y pasa la solicitud a «Visita agendada»."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["solicitudes"].append({"id": "t-solv", "nombre": "Visita Prueba Carla", "telefono": "+56 9 5555 6666", "comuna": "Ñuñoa", "canal": "Google Ads", "tipoCliente": "Empresa", "servicios": ["Terrazas"], "m2": "40", "fecha": "2026-12-05", "estado": "Nueva"})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, sandbox=False)
        ev = lambda js: pg.evaluate(js)
        pg.goto(base + "/nueva/#comercial/solicitudes/t-solv"); pg.wait_for_selector("[data-solficha]")
        pg.click("[data-agendar]"); pg.wait_for_selector("form [name=titulo]")
        s = ev("() => window.__dn.byId('solicitudes','t-solv')")
        cli = ev(f"() => window.__dn.byId('clientes', {json.dumps(s.get('clienteId'))})")
        assert cli and cli["origen"] == "Google Ads" and cli["tipo"] == "Empresa" and cli["telefono"] == "+56 9 5555 6666", cli
        assert pg.input_value("[name=fecha]") == "2026-12-09", pg.input_value("[name=fecha]")
        assert pg.input_value("[name=clienteId]") == s["clienteId"]
        assert s.get("estado") == "Nueva", "el estado cambia solo al guardar la visita"
        pg.fill("[name=hora]", "10:00"); pg.click("[data-guardar]"); pg.wait_for_timeout(300)
        assert ev("() => window.__dn.byId('solicitudes','t-solv').estado") == "Visita agendada"
        ag = [a for a in ev("() => window.__dn.state.agenda") if a.get("clienteId") == s["clienteId"]]
        assert len(ag) == 1 and ag[0]["tipo"] == "Visita técnica" and ag[0]["fecha"] == "2026-12-09" and ag[0]["hora"] == "10:00" and "Ñuñoa" in (ag[0].get("direccion") or ""), ag
        assert any(c["fn"] == "put" and c["args"][1] == "agenda" for c in calls)
        # cancelar el formulario no cambia el estado
        pg.goto(base + "/nueva/#comercial/solicitudes/t-sol"); pg.wait_for_selector("[data-solficha]")
        est0 = ev("() => window.__dn.byId('solicitudes','t-sol').estado")
        pg.click("[data-agendar]"); pg.wait_for_selector("form [name=titulo]"); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        assert ev("() => window.__dn.byId('solicitudes','t-sol').estado") == est0
        assert not errs, errs
    print("PASS test_visita")

if __name__ == "__main__":
    main()
