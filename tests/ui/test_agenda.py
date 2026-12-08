"""Agenda con datos reales: vistas, arrastre (mouse y táctil), crear desde cliente/solicitud/cotización,
marcar visita hecha con pregunta de cobro, aviso de choque y enlaces de acción."""
import json
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app, with_all

PET = "t-visita-vina"
def act(pg, id): return pg.evaluate(f"() => window.__dn.byId('agenda', {json.dumps(id)})")

def main():
    srv, base = serve(); D = with_all(data()); calls = []
    D["agenda"].append({"id": "t-choque", "titulo": "Reunión en Las Condes", "tipo": "Reunión", "fecha": "2026-12-09", "hora": "14:30", "direccion": "Las Condes", "hecho": False})
    D["agenda"].append({"id": "t-temprano", "titulo": "Actividad temprano", "tipo": "Tarea", "fecha": "2026-12-08", "hora": "06:30", "hecho": False})
    D["agenda"].append({"id": "t-tarde", "titulo": "Actividad tarde", "tipo": "Tarea", "fecha": "2026-12-08", "hora": "19:00", "horaFin": "23:30", "hecho": False})
    D["agenda"].append({"id": "t-largo", "titulo": "Obra de tres días", "tipo": "Trabajo en obra", "fecha": "2026-11-30", "fechaFin": "2026-12-02", "hecho": False})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg, errs = open_app(b, base, D, calls, width=1280)
        pg.set_viewport_size({"width": 1280, "height": 1500})
        for v in ("dia", "semana", "mes", "lista"):
            pg.goto(base + f"/nueva/#agenda/{v}"); pg.wait_for_selector(f"#view[data-route=agenda] [data-vista={v}]")
        # día: 2026-12-09 tiene la visita de prueba
        pg.goto(base + "/nueva/#agenda/dia/2026-12-09"); pg.wait_for_selector(f".ev[data-id='{PET}']")
        assert pg.locator(f".ev[data-id='{PET}']").get_attribute("data-tipo") == "Visita técnica"
        # mes: actividad de varios días cruza de mes (aparece el 1 y 2 de diciembre)
        pg.goto(base + "/nueva/#agenda/mes/2026-12-01"); pg.wait_for_selector("[data-vista=mes]")
        assert pg.locator("[data-dia='2026-12-01'] .ev[data-id='t-largo']").count() == 1
        assert pg.locator("[data-dia='2026-12-02'] .ev[data-id='t-largo']").count() == 1
        # semana: arrastrar con mouse al jueves 10, misma hora
        pg.goto(base + "/nueva/#agenda/semana/2026-12-09"); pg.wait_for_selector(f".ev[data-id='{PET}']")
        src = pg.locator(f".ev[data-id='{PET}']").bounding_box()
        dst = pg.locator("[data-dia='2026-12-10'][data-hora='15']").bounding_box()
        pg.mouse.move(src["x"] + 10, src["y"] + 8); pg.mouse.down()
        pg.mouse.move(dst["x"] + 20, dst["y"] + 10, steps=8); pg.mouse.up(); pg.wait_for_timeout(200)
        a = act(pg, PET); assert a["fecha"] == "2026-12-10" and a["hora"] == "15:30", a
        # táctil: pulsación larga y arrastre de vuelta al miércoles 9
        src = pg.locator(f".ev[data-id='{PET}']").bounding_box()
        dst = pg.locator("[data-dia='2026-12-09'][data-hora='15']").bounding_box()
        pg.evaluate("""([sx,sy,dx,dy,id]) => new Promise(res => {
          const el = document.querySelector(`.ev[data-id='${id}']`);
          const ev = (t, x, y, tg) => tg.dispatchEvent(new PointerEvent(t, {bubbles:true, pointerType:'touch', pointerId:7, clientX:x, clientY:y, isPrimary:true}));
          ev('pointerdown', sx, sy, el);
          setTimeout(() => { ev('pointermove', (sx+dx)/2, (sy+dy)/2, el); ev('pointermove', dx, dy, el); ev('pointerup', dx, dy, el); res(); }, 450);
        })""", [src["x"] + 10, src["y"] + 8, dst["x"] + 20, dst["y"] + 10, PET])
        pg.wait_for_timeout(200)
        a = act(pg, PET); assert a["fecha"] == "2026-12-09" and a["hora"] == "15:30", a
        # arrastres en los bordes del día: no cambian la hora ni la dejan inválida
        def drag(sel, dsel):
            s1 = pg.locator(sel).first.bounding_box(); d1 = pg.locator(dsel).bounding_box()
            pg.mouse.move(s1["x"] + 8, s1["y"] + 6); pg.mouse.down(); pg.mouse.move(d1["x"] + 20, d1["y"] + 10, steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
        drag(".ev[data-id='t-temprano']", "[data-dia='2026-12-10'][data-hora='7']")
        a = act(pg, "t-temprano"); assert a["fecha"] == "2026-12-10" and a["hora"] == "06:30", a
        drag(".ev[data-id='t-tarde']", "[data-dia='2026-12-10'][data-hora='20']")
        a = act(pg, "t-tarde"); assert a["fecha"] == "2026-12-10" and a["hora"] == "19:00" and a["horaFin"] == "23:30", a
        # el táctil, una vez activado el arrastre, bloquea el desplazamiento de la página
        prevented = pg.evaluate("""(id) => new Promise(res => {
          const el = document.querySelector(`.ev[data-id='${id}']`), r = el.getBoundingClientRect();
          el.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, pointerType:'touch', pointerId:9, clientX:r.x+5, clientY:r.y+5, isPrimary:true}));
          setTimeout(() => { const t = new Event('touchmove', {bubbles:true, cancelable:true}); el.dispatchEvent(t);
            document.dispatchEvent(new PointerEvent('pointercancel', {bubbles:true, pointerId:9})); res(t.defaultPrevented); }, 450);
        })""", "t-choque")
        assert prevented, "el arrastre táctil no bloquea el desplazamiento"
        # mes: arrastrar el último día de una actividad de varios días la corre un solo día
        pg.goto(base + "/nueva/#agenda/mes/2026-12-01"); pg.wait_for_selector("[data-vista=mes]")
        drag("[data-dia='2026-12-02'] .ev[data-id='t-largo']", ".cal-month [data-dia='2026-12-03']")
        a = act(pg, "t-largo"); assert a["fecha"] == "2026-12-01" and a["fechaFin"] == "2026-12-03", a
        # ficha: choque con la reunión de Las Condes, enlaces
        pg.goto(base + f"/nueva/#agenda/a/{PET}"); pg.wait_for_selector(".sheet .warnbox")
        assert "Reunión en Las Condes" in pg.locator(".sheet .warnbox").inner_text()
        assert pg.locator(".sheet a[data-a=maps]").get_attribute("href").startswith("https://www.google.com/maps/search/?api=1&query=Av.%20Libertad")
        assert pg.locator(".sheet a[data-a=gcal]").get_attribute("href").startswith("https://calendar.google.com/calendar/render?")
        assert "dates=20261209T153000/20261209T163000" in pg.locator(".sheet a[data-a=gcal]").get_attribute("href")
        # marcar hecha → pregunta de cobro
        pg.click("[data-hecha]"); pg.wait_for_selector("[data-cobro]")
        pg.click("[data-cobro='Sí']"); pg.wait_for_timeout(200)
        a = act(pg, PET); assert a["hecho"] is True and a["cobroVisita"] == "Sí", a
        # el botón Atrás cierra la ficha
        pg.go_back(); pg.wait_for_timeout(300)
        assert pg.locator("#layer .sheet").count() == 0, "la ficha sigue abierta después de Atrás"
        # crear desde cliente
        pg.goto(base + "/nueva/#agenda/lista"); pg.wait_for_selector("[data-vista=lista]")
        pg.click("[data-nueva]"); pg.click("[data-desde=cliente]")
        pg.select_option("[name=desdeId]", "t-cli-ana"); pg.click("[data-seguir]")
        pg.wait_for_selector("form [name=titulo]")
        assert pg.input_value("[name=clienteId]") == "t-cli-ana"
        assert "Calle Falsa 123" in pg.input_value("[name=direccion]")
        assert pg.input_value("[name=fecha]") == ""
        pg.click("[data-guardar]"); assert "Fecha" in pg.locator("[data-err]").inner_text()
        pg.keyboard.press("Escape")
        # desde solicitud
        sol = D["solicitudes"][0]
        pg.click("[data-nueva]"); pg.click("[data-desde=solicitud]")
        pg.select_option("[name=desdeId]", sol["id"]); pg.click("[data-seguir]"); pg.wait_for_selector("form [name=titulo]")
        assert sol["nombre"] in pg.input_value("[name=titulo]")
        assert pg.input_value("[name=fecha]") == ""
        pg.keyboard.press("Escape")
        # desde cotización aceptada → Inicio de obra con obra
        pg.click("[data-nueva]"); pg.click("[data-desde=cotizacion]")
        pg.select_option("[name=desdeId]", "t-cot"); pg.click("[data-seguir]"); pg.wait_for_selector("form [name=titulo]")
        assert pg.input_value("[name=tipo]") == "Inicio de obra"
        assert pg.input_value("[name=obraId]") == "t-obra"
        assert pg.input_value("[name=fecha]") == ""
        pg.keyboard.press("Escape")
        assert not [c for c in calls if c["fn"] in ("put", "del", "saveImage")]
        pg.goto(base + "/nueva/#agenda/semana/2026-12-09"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/ag_semana_1280.png")
        assert not errs, errs
        ctx.close()
        ctx2, pg2, errs2 = open_app(b, base, D, calls, width=390)
        pg2.goto(base + "/nueva/#agenda/dia/2026-12-09"); pg2.wait_for_timeout(300); pg2.screenshot(path="/tmp/ag_dia_390.png", full_page=True)
        pg2.goto(base + "/nueva/#agenda/mes/2026-12-09"); pg2.wait_for_timeout(300); pg2.screenshot(path="/tmp/ag_mes_390.png", full_page=True)
        assert not errs2, errs2
        b.close()
    srv.shutdown(); print("PASS test_agenda")
if __name__ == "__main__":
    main()
