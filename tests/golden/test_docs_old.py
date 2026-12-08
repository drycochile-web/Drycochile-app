"""Cotizadores y PDF: la app nueva (nueva/js/calc/docs.js) da exactamente lo mismo que la app anterior con los datos de referencia."""
import json, os, pathlib, subprocess, sys, hashlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from make_old_harness import build
ROOT = pathlib.Path(__file__).resolve().parents[2]
FIX = pathlib.Path(os.environ.get("DRYCO_FIXTURES", "/home/claude/dryco-fixtures"))
TODAY = "2026-12-08"
CZ = [{}, {"m2": 120, "ml": 35, "pm2": 32000, "tec": 3, "dias": 4}, {"m2": 15, "perd": 20, "pm2": 45000}]
IP = [{"tipo": t, "estado": e, "alcance": a, "planta": pl, "comuna": c, "acceso": ac}
      for t in ("Techo metálico o de zinc", "Losa o cubierta plana", "Manto asfáltico", "Terraza o balcón", "Baño o ducha", "Fundación o sobrecimiento") for e in ("buena", "dano", "activa") for a in ("completo", "criticos")
      for pl, c, ac in ((100, "Las Condes", False), (240, "Viña del Mar", True), (8, "Ñuñoa", False))]
Q = [{"cliente": {"nombre": "Cliente Prueba Ana", "empresa": "Edificio Prueba", "rut": "78.517.352-K", "direccion": "Calle Falsa 123", "comuna": "Ñuñoa", "telefono": "+56 9 1111 2222", "email": "ana@prueba.cl"}, "m2": 85, "valorM2": 27500, "dcto": 5, "extras": [{"t": "Canaleta", "ud": "ml", "cant": 12, "precio": 18000}]},
     {"cliente": {"nombre": "Beto Prueba", "direccion": "Av. Libertad 1200", "comuna": "Viña del Mar"}, "m2": 12.5, "valorM2": 41000, "iva": "No", "anticipo": 50, "plazo": "3 días hábiles"},
     {"cliente": {"nombre": "Carla Prueba", "empresa": "Comunidad Prueba", "direccion": "Pasaje Uno 45", "comuna": "Providencia"}, "m2": 1, "moUd": "Gl", "valorM2": 650000, "garantia": 48}]
KS = [(10000000, 5000000, 1000000, {"pagos": 3, "a1": 50, "a2": 25, "tramos": 2, "compra": "tramo", "iva": "post"}),
      (4200000, 1500000, 900000, {"pagos": 2, "a1": 60, "a2": 0, "tramos": 1, "compra": "ini", "iva": "dur"})]
JS = """ms=>{var T=__T,o={cot:{},cz:[],ip:[],ks:[],qp:T.qpInit(),next:T.nextCot()};
  T.S.cotizaciones.forEach(function(c){if(c.pdf){var b=T.buildCotPDF(JSON.parse(JSON.stringify(c.pdf)));o.cot[c.id]={tot:T.cotTotals(c.pdf),name:T.cotFileName(c.pdf),pdf:Array.from(b).join(",")}}});
  ms.cz.forEach(function(x){T.setCz(x);o.cz.push(T.czCalc())});
  ms.ip.forEach(function(x){T.setIp(x);o.ip.push([T.ipCalc(),T.ipItems()])});
  ms.ks.forEach(function(k){o.ks.push(T.ksSim(k[0],k[1],k[2],k[3]))});
  o.emb=T.S.solicitudes.map(function(r){return [T.solEtapas(r),T.solPagina(r),T.canalNorm([r.canal,r.origen].filter(Boolean).join(" "))]});o.cc=T.S.clientes.map(function(c){return T.canalCli(c.id)});o.cp=T.cotProy(T.S.cotizaciones);
  o.tpl={};T.S.plantillas.forEach(function(t,i){var q=T.qpTpl(t.id);Object.assign(q,ms.q[i%ms.q.length]);o.tpl[t.id]={tot:T.cotTotals(q),name:T.cotFileName(q),pdf:Array.from(T.buildCotPDF(q)).join(",")}});
  return JSON.parse(JSON.stringify(o))}"""
NODE = """import { makeDocs } from "%s";
import fs from "fs";
const [data, ms] = JSON.parse(fs.readFileSync(0, "utf8"));
const D = makeDocs({ today: %s, S: data }), o = { cot: {}, cz: [], ip: [], ks: [] };
D.qpInit(); o.qp = JSON.parse(JSON.stringify(D.qp)); o.next = D.nextCot();
for (const c of data.cotizaciones) if (c.pdf) { const b = D.buildCotPDF(JSON.parse(JSON.stringify(c.pdf))); o.cot[c.id] = { tot: D.cotTotals(c.pdf), name: D.cotFileName(c.pdf), pdf: Array.from(b).join(",") }; }
for (const x of ms.cz) { D.cz = null; D.czInit(); Object.assign(D.cz, x); o.cz.push(D.czCalc()); }
for (const x of ms.ip) { D.ip = null; D.ipInit(); Object.assign(D.ip, x); o.ip.push([D.ipCalc(), D.ipItems()]); }
for (const k of ms.ks) o.ks.push(D.ksSim(k[0], k[1], k[2], k[3]));
o.emb = data.solicitudes.map(r => [D.solEtapas(r), D.solPagina(r), D.canalNorm([r.canal, r.origen].filter(Boolean).join(" "))]); o.cc = data.clientes.map(c => D.canalCli(c.id)); o.cp = D.cotProy(data.cotizaciones);
o.tpl = {}; data.plantillas.forEach((t, i) => { D.qp = null; D.qpInit(); D.qpApplyTpl(data.plantillas.find(x => x.id === t.id)); const q = JSON.parse(JSON.stringify(D.qp)); Object.assign(q, ms.q[i %% ms.q.length]); o.tpl[t.id] = { tot: D.cotTotals(q), name: D.cotFileName(q), pdf: Array.from(D.buildCotPDF(q)).join(",") }; });
process.stdout.write(JSON.stringify(o));"""
def main():
    data = json.loads((FIX / "data.json").read_text()); ms = {"cz": CZ, "ip": IP, "ks": KS, "q": Q}
    build("/tmp/old_harness_docs.html")
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())
        pg.add_init_script(f"window.__TODAY={json.dumps(TODAY)}")
        pg.goto("file:///tmp/old_harness_docs.html"); pg.wait_for_timeout(800)
        pg.evaluate("d=>{var S=__T.S;Object.keys(d).forEach(function(c){if(Array.isArray(S[c])){S[c].length=0;d[c].forEach(function(x){S[c].push(x)})}})}", data)
        old = pg.evaluate(JSON, ms) if False else pg.evaluate(JS, ms)
        assert not errs, errs
        b.close()
    script = pathlib.Path("/tmp/docs_new.mjs"); script.write_text(NODE % (str(ROOT / "nueva/js/calc/docs.js"), json.dumps(TODAY)))
    r = subprocess.run(["node", str(script)], input=json.dumps([data, ms]), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr[-800:]
    new = json.loads(r.stdout)
    assert old["next"] == new["next"], (old["next"], new["next"])
    assert old["qp"] == new["qp"], "qpInit distinto"
    assert len(old["emb"]) > 0 and old["emb"] == new["emb"], "embudo distinto"
    assert old["cc"] == new["cc"] and old["cp"] == new["cp"], "origen de clientes distinto"
    assert old["cot"].keys() == new["cot"].keys() and len(old["cot"]) > 0
    for k in old["cot"]:
        assert old["cot"][k]["tot"] == new["cot"][k]["tot"], k
        assert old["cot"][k]["name"] == new["cot"][k]["name"], k
        assert old["cot"][k]["pdf"] == new["cot"][k]["pdf"], ("PDF distinto", k)
    assert old["tpl"].keys() == new["tpl"].keys() and len(old["tpl"]) > 0
    for k in old["tpl"]: assert old["tpl"][k] == new["tpl"][k], ("plantilla distinta", k)
    assert old["cz"] == new["cz"], "costos y margen distinto"
    assert old["ip"] == new["ip"], "Impelast distinto"
    assert old["ks"] == new["ks"], "simulador de caja distinto"
    print(f"PASS test_docs_old ({len(old['cot']) + len(old['tpl'])} PDF idénticos, {len(CZ)} costos, {len(IP)} Impelast, {len(KS)} cajas)")
if __name__ == "__main__":
    main()
