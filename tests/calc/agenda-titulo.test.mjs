import test from "node:test";
import assert from "node:assert/strict";
import { corto } from "../../nueva/js/views/agenda.js";
test("título corto de la agenda: muestra a quién se visita, no solo el tipo", () => {
  assert.equal(corto("Visita técnica · Cliente Prueba (Ñuñoa) · azotea"), "Cliente Prueba (Ñuñoa)");
  assert.equal(corto("Inicio de obra · Edificio Prueba"), "Edificio Prueba");
  assert.equal(corto("Tentativo · Inicio de obra · Edificio Prueba"), "Tentativo · Inicio de obra");
  assert.equal(corto("Visita técnica, Edificio Prueba"), "Visita técnica, Edificio Prueba");
  assert.equal(corto("Compra de materiales · Altec"), "Compra de materiales");
  assert.equal(corto(null), "");
});
