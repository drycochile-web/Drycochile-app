"""Las fotos de una obra se piden una sola vez: quedan guardadas en el teléfono y al volver a abrir no se piden de nuevo."""
from playwright.sync_api import sync_playwright
from helpers import serve, data, open_app

def main():
    srv, base = serve(); D = data(); calls = []
    fotos = [f for f in D["fotos"] if f.get("obraId") == "obra-1278"]; assert fotos
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx, pg, errs = open_app(b, base, D, calls)
        n = lambda: len([c for c in calls if c["fn"] == "img"])
        pg.goto(base + "/nueva/#obras/obra-1278"); pg.wait_for_function("() => [...document.querySelectorAll('img[data-src]')].every(i => i.src.startsWith('data:'))")
        primera = n(); assert primera == len(fotos), (primera, len(fotos))
        pg.reload(); pg.wait_for_function("() => document.querySelectorAll('img[data-src]').length && [...document.querySelectorAll('img[data-src]')].every(i => i.src.startsWith('data:'))")
        assert n() == primera, "al reabrir no debe pedir las fotos otra vez"
        assert not errs, errs
    print("PASS test_fotos_cache")

if __name__ == "__main__":
    main()
