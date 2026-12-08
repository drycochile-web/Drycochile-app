"""Guardado real con el modo prueba apagado (solo en 127.0.0.1): envío, registro, doble toque, error, sin señal y foto."""
import json, base64, pathlib
from playwright.sync_api import sync_playwright
from helpers import serve, data, EXEC_GLOB, TODAY

def main():
    srv, base = serve(); D = data()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        ctx.add_init_script(f"globalThis.__TODAY={json.dumps(TODAY)}; globalThis.__DN_SANDBOX=false;")
        pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        calls = []; mode = {"put": "ok"}
        def handle(route):
            body = json.loads(route.request.post_data or "{}"); calls.append(body); fn = body["fn"]
            if fn == "login": out = {"ok": True, "r": json.dumps({"tok": "TOK", "user": {"nombre": "Nicolás", "rol": "Administrador"}})}
            elif fn == "getAll": out = {"ok": True, "r": json.dumps({"user": {"nombre": "Nicolás", "rol": "Administrador"}, "data": D})}
            elif mode["put"] == "slow":
                pg.wait_for_timeout(400); out = {"ok": True, "r": body["args"][1] if fn == "saveImage" else "ok"}
            elif mode["put"] == "err": out = {"ok": False, "e": "PERM"}
            else: out = {"ok": True, "r": body["args"][1] if fn == "saveImage" else "ok"}
            route.fulfill(status=200, content_type="application/json", body=json.dumps(out))
        pg.route(EXEC_GLOB, handle)
        pg.goto(base + "/nueva/"); pg.fill("#pin", "1234"); pg.click("#entrar"); pg.wait_for_selector("#view[data-route=hoy]")
        assert pg.locator("#sandbox").is_hidden(), "con el modo prueba apagado no debe verse la franja"
        def gasto(monto, foto=False):
            pg.click("#fab"); pg.click("[data-quick=gasto]")
            pg.fill("[name=total]", str(monto)); pg.fill("[name=proveedor]", "Proveedor prueba")
            if foto:
                png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
                pg.set_input_files("[name=foto]", files=[{"name": "boleta.png", "mimeType": "image/png", "buffer": png}])
        # 1) guardar envía el gasto y su registro
        n0 = len([c for c in calls if c["fn"] == "put"])
        gasto(11900); pg.click("[data-guardar]"); pg.wait_for_timeout(500)
        puts = [c for c in calls if c["fn"] == "put"][n0:]
        assert [c["args"][1] for c in puts] == ["gastos", "cambios"], [c["args"][1] for c in puts]
        assert json.loads(puts[1]["args"][3])["op"] == "alta"
        # 2) doble toque: un solo gasto
        mode["put"] = "slow"; n1 = len([c for c in calls if c["fn"] == "put" and c["args"][1] == "gastos"])
        gasto(22000); pg.dblclick("[data-guardar]"); pg.wait_for_timeout(1200)
        assert len([c for c in calls if c["fn"] == "put" and c["args"][1] == "gastos"]) == n1 + 1, "doble toque creó dos gastos"
        # 3) error del servidor: aviso, hoja abierta y sin gasto en pantalla
        mode["put"] = "err"; ng = pg.evaluate("() => window.__dn.state.gastos.length")
        gasto(33000); pg.click("[data-guardar]"); pg.wait_for_timeout(500)
        assert "no se pudo guardar" in pg.locator("[data-err]").inner_text().lower()
        assert pg.evaluate("() => window.__dn.state.gastos.length") == ng
        pg.keyboard.press("Escape")
        # 4) sin señal: se encola, se avisa y se envía al volver
        mode["put"] = "ok"; pg.unroute(EXEC_GLOB); ctx.set_offline(True)
        gasto(44000); pg.click("[data-guardar]"); pg.wait_for_timeout(400)
        assert "por enviar" in pg.locator("#netbar").inner_text()
        ctx.set_offline(False); pg.route(EXEC_GLOB, handle)
        pg.evaluate("() => window.dispatchEvent(new Event('online'))")
        pg.wait_for_selector("#netbar", state="hidden", timeout=6000)
        assert any(c["fn"] == "put" and c["args"][1] == "gastos" and json.loads(c["args"][3])["total"] == 44000 for c in calls)
        # 5) foto del gasto
        gasto(55000, foto=True); pg.click("[data-guardar]"); pg.wait_for_timeout(800)
        assert any(c["fn"] == "saveImage" for c in calls), "no se subió la foto"
        g = pg.evaluate("() => window.__dn.state.gastos.slice(-1)[0]")
        assert g["total"] == 55000 and str(g.get("foto", "")).startswith("img/foto-"), g
        assert not errs, errs
        b.close()
    srv.shutdown(); print("PASS test_guardado")
if __name__ == "__main__":
    main()
