"""Arranque y actualización: la app instalada abre sin pedir nada al servidor (también sin señal),
y una versión nueva se aplica sola, sin interrumpir un formulario abierto."""
import functools, http.server, pathlib, shutil, socketserver, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright
from helpers import ROOT, data, open_app

def main():
    tmp = pathlib.Path(tempfile.mkdtemp())
    shutil.copytree(ROOT / "nueva", tmp / "nueva"); shutil.copytree(ROOT / "icons", tmp / "icons")
    for f in ("favicon.ico", "index.html", "sw.js", "manifest.webmanifest"): shutil.copy(ROOT / f, tmp / f)
    pedidos = []
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self): pedidos.append(self.path.split("?")[0]); super().do_GET()
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(H, directory=str(tmp))); srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start(); base = f"http://127.0.0.1:{srv.server_address[1]}"
    def publicar(titulo):
        p = tmp / "nueva" / "index.html"; s = p.read_text(encoding="utf-8")
        import re; p.write_text(re.sub(r"<title>.*?</title>", f"<title>{titulo}</title>", s), encoding="utf-8")
        subprocess.run([sys.executable, str(ROOT / "tools" / "build_sw.py"), "--root", str(tmp)], check=True, capture_output=True)
    listo = "() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)"
    buscar = "() => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true)"
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, data(), [])
        pg.wait_for_function(listo)
        # 1. ya instalada, abrir la app no pide archivos al servidor
        pedidos.clear(); pg.reload(); pg.wait_for_selector("#view[data-route=hoy] .dayhead"); pg.wait_for_timeout(600)
        app = [x for x in pedidos if x.startswith("/nueva/") and not x.endswith("/sw.js")]
        assert not app, f"pidió {len(app)} archivos al servidor: {app[:5]}"
        # 2. sin señal también abre
        ctx.set_offline(True); pg.reload(); pg.wait_for_selector("#view[data-route=hoy] .dayhead"); ctx.set_offline(False)
        # 3. versión nueva: se descarga en segundo plano y la app se recarga sola
        publicar("DrycoChile v2"); pg.evaluate(buscar)
        pg.wait_for_function("() => document.title === 'DrycoChile v2'", timeout=15000)
        pg.wait_for_selector("#view[data-route=hoy] .dayhead")
        # 4. con un formulario abierto no se recarga; se aplica al cerrarlo
        pg.click("#fab"); pg.click("[data-quick=gasto]"); pg.wait_for_selector("form [name=total]"); pg.fill("[name=total]", "12345")
        publicar("DrycoChile v3"); pg.evaluate(buscar); pg.wait_for_timeout(2500)
        assert pg.title() == "DrycoChile v2" and pg.input_value("[name=total]").replace(".", "") == "12345", "no debe recargar con un formulario abierto"
        pg.keyboard.press("Escape")
        pg.wait_for_function("() => document.title === 'DrycoChile v3'", timeout=15000)
        # 5. el ícono instalado (la raíz) abre la app nueva sin esperar al servidor; el respaldo sigue abriendo con su sección
        pg.goto(base + "/?anterior#panel"); pg.wait_for_function(listo)
        pedidos.clear(); pg.goto(base + "/"); pg.wait_for_url("**/nueva/**", timeout=8000); pg.wait_for_selector("#view[data-route=hoy] .dayhead")
        assert not [x for x in pedidos if x in ("/", "/index.html")], f"la raíz fue al servidor: {pedidos[:5]}"
        pg.goto(base + "/#panel"); pg.wait_for_function("() => location.search.includes('anterior') && location.hash === '#panel'", timeout=8000)
        assert "/nueva/" not in pg.url, pg.url
        pg.goto(base + "/?desde=nueva#cotpdf"); pg.wait_for_selector("#dn-volver", timeout=8000)
        assert not errs, errs
    shutil.rmtree(tmp, ignore_errors=True)
    print("PASS test_sw")

if __name__ == "__main__":
    main()
