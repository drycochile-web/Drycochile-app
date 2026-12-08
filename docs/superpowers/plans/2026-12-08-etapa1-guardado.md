# Etapa 1 · Guardado real — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Que la app nueva guarde igual que la app actual (cola sin señal, registro de cambios, fotos), lista para apagar el modo prueba con la luz verde del usuario.

**Architecture:** Todo pasa por `nueva/js/store.js`. El modo prueba (`SANDBOX`) sigue activo en producción; las pruebas lo apagan solo en `127.0.0.1` con `globalThis.__DN_SANDBOX=false`.

**Tech Stack:** ES modules, `node --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-app-definitiva-design.md` (regla «Nada se pierde: registro de cambios»).

## Global Constraints
- Mismo contrato y mismas formas que la app actual: cola `{fn,args}`; registro en la colección `cambios` con `{t,u,op,c,ref,nombre,det}`; `op` ∈ alta | cambio | baja; sin registro para `cambios` ni `importaciones`; `det` hasta 14 campos y 1200 caracteres, valores con `svC` (70 caracteres).
- La cola usa el token vigente al enviar (como `flush` de la app actual); se envía al volver la señal y cada 45 s si hay pendientes.
- Fotos: JPEG calidad 0,82, lado mayor 1600 px, nombre `foto-<id>.jpg`, `saveImage` devuelve el nombre y el documento guarda `img/<nombre>`.
- `SANDBOX=true` en `config.js` no cambia en esta etapa.

## Review Focus
1. Guardar sin señal y cerrar la app: al abrirla, lo pendiente se ve y se envía.
2. Error del servidor al guardar: el cambio se deshace en pantalla y se avisa; nada queda «a medias».
3. Doble toque en Guardar no crea dos documentos.
4. El registro de cambios no crece por actualizaciones sin diferencia.
5. Token renovado (nuevo login) con cola pendiente: no se pierden cambios.

### Task 1: Store — cola, caché, deshacer, registro de cambios, fotos
**Files:** Modify `nueva/js/store.js`, `nueva/js/api.js`; Test `tests/calc/store.test.mjs`
**Interfaces:** Produces `store.flush()`, `store.saveImage(b64):Promise<"img/…">`, `store.error` (último mensaje), `createStore({…, user})`; `add/set/remove` lanzan `Error(msg)` si el servidor rechaza (no NET) tras deshacer el cambio local.
- [ ] Pruebas: token vigente en flush; cola reaplicada sobre datos del servidor; `dn_cache` tras escribir; deshacer y lanzar en error no-NET (add, set, remove); registro `alta`/`cambio` con `det` «campo: a → b»; sin registro si no hay diferencias; modo prueba no envía registro; `saveImage` encola sin señal y en modo prueba no llama.
- [ ] Ver fallar → implementar → ver pasar → commit.

### Task 2: Interfaz — doble toque, avisos, foto del gasto, envío al volver la señal
**Files:** Modify `nueva/js/views/forms.js`, `nueva/js/shell.js`, `nueva/js/config.js`; Create `nueva/js/foto.js`; Test `tests/ui/test_guardado.py`
**Interfaces:** `comprimir(file):Promise<b64>` en `foto.js`; campo `foto` (archivo) en el gasto → `gastos.foto="img/…"`.
- [ ] Pruebas (SANDBOX apagado en 127.0.0.1): guardar gasto envía `put` de `gastos` y de `cambios`; doble clic rápido crea un solo gasto; error del servidor muestra «No se pudo guardar» y la hoja sigue abierta sin el gasto en pantalla; sin señal → «1 cambio por enviar» → al volver la señal se envía y la barra se va; foto adjunta llama `saveImage` y el gasto queda con `foto` `img/…`.
- [ ] Ver fallar → implementar → ver pasar → commit.
