import test from "node:test";
import assert from "node:assert/strict";

test("en producción la app nueva guarda de verdad (sin modo prueba)", async () => {
  delete globalThis.__DN_SANDBOX;
  const { SANDBOX } = await import("../../nueva/js/config.js?prod");
  assert.equal(SANDBOX, false);
});

test("solo las pruebas encienden el modo prueba", async () => {
  globalThis.__DN_SANDBOX = true;
  const { SANDBOX } = await import("../../nueva/js/config.js?prueba");
  assert.equal(SANDBOX, true);
  delete globalThis.__DN_SANDBOX;
});
