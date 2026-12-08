import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeMotor } from "../../nueva/js/calc/motor.js";

const FIX = process.env.DRYCO_FIXTURES || "/home/claude/dryco-fixtures";
const have = fs.existsSync(FIX + "/golden.json") && fs.existsSync(FIX + "/data.json");
const G = have ? JSON.parse(fs.readFileSync(FIX + "/golden.json", "utf8")) : null;
const D = have ? JSON.parse(fs.readFileSync(FIX + "/data.json", "utf8")) : null;
const clean = v => JSON.parse(JSON.stringify(v));

test("motor nuevo = app actual (golden)", { skip: !have && "sin fixtures" }, async t => {
  const M = makeMotor(structuredClone(D), { today: G.today });
  for (const [m, v] of Object.entries(G.meses)) await t.test("misMes " + m, () => assert.deepStrictEqual(clean(M.misMes(m)), v));
  for (const [m, v] of Object.entries(G.conta)) await t.test("contaMes " + m, () => assert.deepStrictEqual(clean(M.contaMes(m)), v));
  for (const [id, v] of Object.entries(G.obras)) {
    const o = M.S.obras.find(x => x.id === id);
    await t.test("obra " + id, () => { assert.deepStrictEqual(clean(M.obraCalc(o)), v.calc); assert.deepStrictEqual(clean(M.obraRes(o)), v.res); });
  }
  await t.test("porCobrarRes", () => assert.deepStrictEqual(clean(M.porCobrarRes()), G.porCobrar));
  await t.test("cobTramos", () => assert.deepStrictEqual(clean(M.cobTramos()), G.tramos));
  await t.test("proyCaja", () => assert.deepStrictEqual(clean(M.proyCaja()), G.proy));
});
