"""motor.js debe coincidir con lo que genera tools/extract_motor.py desde el index.html actual."""
import subprocess, pathlib, tempfile, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
    out = pathlib.Path(d) / "motor.js"
    r = subprocess.run([sys.executable, str(ROOT / "tools/extract_motor.py"), "--out", str(out)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert out.read_text() == (ROOT / "nueva/js/calc/motor.js").read_text(), "motor.js quedó desfasado: corre tools/extract_motor.py"
with tempfile.TemporaryDirectory() as d:
    out = pathlib.Path(d) / "sch.js"
    r = subprocess.run([sys.executable, str(ROOT / "tools/extract_sch.py"), "--out", str(out)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert out.read_text() == (ROOT / "nueva/js/sch.js").read_text(), "sch.js quedó desfasado: corre tools/extract_sch.py"
with tempfile.TemporaryDirectory() as d:
    out = pathlib.Path(d) / "docs.js"
    r = subprocess.run([sys.executable, str(ROOT / "tools/extract_docs.py"), "--out", str(out)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert out.read_text() == (ROOT / "nueva/js/calc/docs.js").read_text(), "docs.js quedó desfasado: corre tools/extract_docs.py"
print("PASS test_motor_sync")
