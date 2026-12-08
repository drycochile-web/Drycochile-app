"""Guardia: el repo es público; ningún dato real entra a git."""
import json, os, re, subprocess, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
FIX = pathlib.Path(os.environ.get("DRYCO_FIXTURES", "/home/claude/dryco-fixtures"))
files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
for f in files:
    name = f.rsplit("/", 1)[-1]
    assert name not in ("data.json", "golden.json", "_test.html"), f"archivo con datos reales versionado: {f}"
    assert "__pycache__" not in f and not f.endswith(".pyc"), f"archivo compilado versionado: {f}"
RUT = re.compile(r"\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b")
MINE = [f for f in files if f.startswith(("tests/", "nueva/", "tools/", "docs/superpowers/"))]
texts = {f: (ROOT / f).read_text(encoding="utf-8", errors="ignore") for f in MINE if (ROOT / f).suffix in (".py", ".mjs", ".js", ".json", ".html", ".md", ".css")}
for f, t in texts.items():
    if f.endswith("calc/motor.js"): continue  # generado desde index.html (ya público)
    for m in RUT.findall(t):
        assert m.upper() == "78.517.352-K", f"RUT ajeno en {f}: {m}"
# Con los datos de referencia presentes: ningún nombre, id, dirección, teléfono ni correo de clientes en archivos propios.
if (FIX / "data.json").exists():
    D = json.loads((FIX / "data.json").read_text())
    needles = set()
    for col in ("clientes", "solicitudes", "obras", "agenda"):
        for x in D.get(col, []):
            for k in ("nombre", "contacto", "direccion", "telefono", "email", "titulo"):
                v = str(x.get(k) or "").strip()
                if len(v) >= 8: needles.add(v)
            if col in ("clientes", "agenda", "solicitudes") and len(str(x.get("id", ""))) >= 8: needles.add(str(x["id"]))
            for w in re.findall(r"[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?: [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?", str(x.get("nombre") or "")):
                if len(w) >= 10: needles.add(w)
    for f, t in texts.items():
        if f.endswith("calc/motor.js"): continue
        for n in needles:
            assert n not in t, f"dato real en {f}: {n[:3]}…"
print("PASS test_repo_privacy")
