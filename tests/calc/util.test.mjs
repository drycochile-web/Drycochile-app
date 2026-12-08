import test from "node:test";
import assert from "node:assert/strict";
import { today, addDays, money, fdate, esc } from "../../nueva/js/util.js";

test("today() usa la hora de Chile", () => {
  assert.equal(today(new Date("2026-12-08T02:30:00Z")), "2026-12-07");
  assert.equal(today(new Date("2026-12-08T15:00:00Z")), "2026-12-08");
});
test("addDays no se corre en el cambio de hora", () => {
  assert.equal(addDays("2027-04-03", 1), "2027-04-04");
  assert.equal(addDays("2026-09-05", 2), "2026-09-07");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});
test("money en formato chileno", () => {
  assert.equal(money(1309000), "$1.309.000");
  assert.equal(money(-289000), "−$289.000");
  assert.equal(money(0), "$0");
  assert.equal(money(null), "$0");
});
test("fdate corto y largo", () => {
  assert.equal(fdate("2026-12-09"), "9 dic");
  assert.equal(fdate("2026-12-09", true), "miércoles 9 de diciembre");
  assert.equal(fdate(""), "");
});
test("esc escapa html", () => { assert.equal(esc('<a href="x">&'), "&lt;a href=&quot;x&quot;&gt;&amp;"); });
