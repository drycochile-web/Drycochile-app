"""Utilidades para pruebas de la app nueva: servidor local y endpoint simulado con datos de referencia."""
import json, os, pathlib, threading, functools, http.server, socketserver
ROOT = pathlib.Path(__file__).resolve().parents[2]
FIX = pathlib.Path(os.environ.get("DRYCO_FIXTURES", "/home/claude/dryco-fixtures"))
EXEC_GLOB = "https://script.google.com/**"
TODAY = "2026-12-08"

def data():
    return json.loads((FIX / "data.json").read_text())

# Registros inventados para las pruebas (el repo es público: nunca usar ids ni datos de clientes reales).
CLI = {"id": "t-cli-ana", "nombre": "Cliente Prueba Ana", "telefono": "+56 9 1111 2222", "direccion": "Calle Falsa 123", "comuna": "Ñuñoa", "tipo": "Persona"}
VISITA = {"id": "t-visita-vina", "titulo": "Visita técnica, Edificio Prueba", "tipo": "Visita técnica", "fecha": "2026-12-09", "hora": "15:30",
          "clienteId": "t-cli-ana", "direccion": "Av. Libertad 1200, Viña del Mar", "hecho": False}
SOL = {"id": "t-sol", "nombre": "Solicitud Prueba Beto", "telefono": "+56 9 3333 4444", "comuna": "Providencia", "estado": "Nueva", "servicios": ["Terrazas"], "m2": 40}
COT = {"id": "t-cot", "numero": "9001", "estado": "Aceptada", "clienteId": "t-cli-ana", "fecha": "2026-11-01"}
OBRA = {"id": "t-obra", "nombre": "Obra Prueba", "cotizacionId": "t-cot", "estado": "Programada", "clienteId": "t-cli-ana", "direccion": "Calle Falsa 123", "comuna": "Ñuñoa"}

def with_visita(D):
    D["clientes"].append(dict(CLI)); D["agenda"].append(dict(VISITA)); return D

def with_all(D):
    with_visita(D); D["solicitudes"].insert(0, dict(SOL)); D["cotizaciones"].append(dict(COT)); D["obras"].append(dict(OBRA)); return D

class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    h = functools.partial(_Quiet, directory=str(ROOT))
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), h); srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"

def mock_endpoint(page, D, calls, rol="Administrador"):
    def handle(route):
        body = json.loads(route.request.post_data or "{}"); calls.append(body)
        fn = body.get("fn")
        if fn == "login":
            r = json.dumps({"tok": "TOK", "user": {"nombre": "Nicolás", "rol": rol}}) if body["args"][0] == "1234" else None
            out = {"ok": True, "r": r} if r else {"ok": False, "e": "PIN"}
        elif fn == "getAll":
            out = {"ok": True, "r": json.dumps({"user": {"nombre": "Nicolás", "rol": rol}, "data": D})}
        elif fn in ("listUsers", "saveUser", "delUser"):
            out = {"ok": True, "r": json.dumps([{"id": "u-nico", "nombre": "Nicolás", "rol": "Administrador", "activo": True}, {"id": "u-prueba", "nombre": "Usuario Prueba", "rol": "Equipo", "activo": True}])}
        elif fn == "saveFile":
            out = {"ok": True, "r": "https://drive.google.com/prueba"}
        else:
            out = {"ok": True, "r": "ok"}
        route.fulfill(status=200, content_type="application/json", body=json.dumps(out))
    page.route(EXEC_GLOB, handle)

def open_app(browser, base, D, calls, width=390, login=True, rol="Administrador", sandbox=True, previstos=True):
    ctx = browser.new_context(viewport={"width": width, "height": 844}, service_workers="allow")
    ctx.add_init_script(f"globalThis.__TODAY={json.dumps(TODAY)}; globalThis.__DN_SANDBOX={'true' if sandbox else 'false'};" + ("" if previstos else " globalThis.__DN_SIN_PREVISTOS=true;"))   # previstos=False: compara con valores de la app anterior, sin la regla del anticipo
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    mock_endpoint(pg, D, calls, rol)
    pg.goto(base + "/nueva/")
    if login:
        pg.fill("#pin", "1234"); pg.click("#entrar")
        pg.wait_for_selector("#view[data-route=agenda]" if rol in ("Equipo", "Solo lectura", "Ventas", "Terreno") else "#view[data-route=hoy]", timeout=8000)  # roles limitados entran a Agenda, como en la app anterior
    return ctx, pg, errs
