"""nueva/sw.js debe estar generado con los archivos actuales: si no, los teléfonos no reciben la versión nueva."""
import pathlib, subprocess, sys
r = subprocess.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1] / "tools" / "build_sw.py"), "--check"], capture_output=True, text=True)
assert r.returncode == 0, r.stderr or r.stdout
print("PASS test_sw_version")
