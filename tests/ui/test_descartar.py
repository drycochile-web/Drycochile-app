"""Descartar (pedido de Nicolás, 10-12-2026): una solicitud que no volvió a comunicarse o un trabajo que no hacemos,
y una tarea de la agenda que ya no se hará, se descartan con un toque, sin eliminarlas, y se pueden deshacer."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["solicitudes"] = D.get("solicitudes", []) + [
        {"id": "t-sol-d1", "nombre": "Doris Prueba", "estado": "Nueva", "comuna": "Ñuñoa", "fecha": "2026-12-01", "urgencia": "Filtración activa"},
        {"id": "t-sol-d2", "nombre": "Mariano Prueba", "estado": "Por cotizar", "comuna": "Las Condes", "fecha": "2026-12-02"}]
    D["agenda"] += [
        {"id": "t-atr1", "titulo": "Tarea vieja prueba", "tipo": "Tarea", "fecha": "2026-11-20", "hecho": False},
        {"id": "t-atr2", "titulo": "Seguimiento viejo prueba", "tipo": "Seguimiento", "fecha": "2026-11-21", "hecho": False}]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=390)
        st = lambda js: pg.evaluate(js)
        sol = lambda i: st(f"() => window.__dn.byId('solicitudes','{i}')")
        act = lambda i: st(f"() => window.__dn.byId('agenda','{i}')")

        # Hoy: la solicitud tiene «Descartar» junto a «Atender»; se elige el motivo y desaparece
        pg.goto(base + "/nueva/#hoy"); pg.wait_for_selector("#atencion")
        pg.click("[data-fa=solicitudes]")
        assert "Doris Prueba" in pg.text_content("#atencion")
        pg.click("[data-descartarsol='t-sol-d1']"); pg.wait_for_selector(".sheet [data-motivo]")
        motivos = [x.strip() for x in pg.locator(".sheet [data-motivo]").all_inner_texts()]
        assert "No volvió a comunicarse" in motivos and "No lo ejecutamos" in motivos, motivos
        pg.click(".sheet [data-motivo='No volvió a comunicarse']"); pg.wait_for_timeout(300)
        s = sol("t-sol-d1"); assert s["estado"] == "Descartada" and s["motivoDescarte"] == "No volvió a comunicarse", s
        assert "Doris Prueba" not in pg.text_content("#atencion")
        # se puede deshacer
        pg.click(".toast [data-deshacer]"); pg.wait_for_timeout(300)
        s = sol("t-sol-d1"); assert s["estado"] == "Nueva" and not s.get("motivoDescarte"), s

        # ficha de la solicitud: botón «Descartar»
        pg.goto(base + "/nueva/#comercial/solicitudes/t-sol-d2"); pg.wait_for_selector("[data-descartarsol]")
        pg.click("[data-descartarsol]"); pg.click(".sheet [data-motivo='No lo ejecutamos']"); pg.wait_for_timeout(300)
        s = sol("t-sol-d2"); assert s["estado"] == "Descartada" and s["motivoDescarte"] == "No lo ejecutamos", s
        pg.goto(base + "/nueva/#comercial/solicitudes"); pg.wait_for_selector(".pagehead")
        assert "Mariano Prueba" not in pg.text_content("body")

        # agenda: las atrasadas se descartan desde la lista, sin abrirlas
        pg.goto(base + "/nueva/#agenda/lista/2026-12-08"); pg.wait_for_selector("[data-descartaract='t-atr1']")
        pg.click("[data-descartaract='t-atr1']"); pg.wait_for_timeout(300)
        a = act("t-atr1"); assert a["descartada"] is True and a["hecho"] is True, a
        assert pg.locator("[data-descartaract='t-atr1']").count() == 0
        # mejora B (20-12-2026): sale del calendario y de pendientes; queda en «Descartadas» al final de la lista
        assert "Tarea vieja prueba" not in pg.evaluate("() => [...document.querySelectorAll('[data-vista] > :not([data-descartadas])')].map(e => e.textContent).join(' ')")
        assert "Tarea vieja prueba" in pg.text_content("[data-descartadas]")
        pg.click(".toast [data-deshacer]"); pg.wait_for_timeout(300)
        a = act("t-atr1"); assert not a.get("descartada") and a["hecho"] is False, a
        assert pg.locator("[data-descartaract='t-atr1']").count() == 1

        # ficha de la actividad: «Descartar» y luego «Marcar como pendiente» la recupera
        pg.goto(base + "/nueva/#agenda/a/t-atr2"); pg.wait_for_selector(".sheet [data-descartar]")
        pg.click(".sheet [data-descartar]"); pg.wait_for_timeout(300)
        a = act("t-atr2"); assert a["descartada"] is True and a["hecho"] is True, a
        pg.goto(base + "/nueva/#agenda/a/t-atr2"); pg.wait_for_selector(".sheet [data-pendiente]")
        assert "Descartada" in pg.text_content(".sheet")
        pg.click(".sheet [data-pendiente]"); pg.wait_for_timeout(300)
        a = act("t-atr2"); assert not a.get("descartada") and a["hecho"] is False, a

        assert not [c for c in calls if c["fn"] in ("put", "del")], "modo prueba escribió en la planilla"
        assert not errs, errs
        b.close()
    srv.shutdown()
    print("PASS test_descartar")

main()
