# Pedidos de materiales por obra: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pedidos de materiales dentro de cada obra: borrador editable, lista sugerida, uno por proveedor, texto para el proveedor, confirmación de pago que crea la compra, recepción con sobrante a bodega y avisos.

**Architecture:** Cálculo puro en `nueva/js/calc/pedidos.js` (sin DOM). Vista en `nueva/js/views/pedidos.js`, montada como sección de la ficha de obra. Los datos van en la colección nueva `pedidos` mediante `ctx.store`. La compra se crea en `gastos`, como lo hace `formGasto`.

**Tech Stack:** JS (ES modules), node:test, Playwright (Python) para la UI.

**Spec:** `docs/superpowers/specs/2026-12-09-pedidos-materiales-design.md`

## Global Constraints

- No tocar los archivos generados: `nueva/js/calc/motor.js`, `nueva/js/calc/docs.js` y `nueva/js/sch.js`.
- Textos visibles: «Drycochile» en mensajes a terceros. Nunca «sin costo», «gratis» ni «sin compromiso». Sin fechas propuestas.
- Precios del catálogo con IVA; el costo previsto de la obra es neto (IVA 19 %).
- Un borrador no crea gasto, no mueve la caja y no entra en el F29.
- Las pruebas usan datos inventados (el repo es público).
- Antes de cada commit: `python3 tools/build_sw.py`.

## Review Focus

1. Un material con stock suficiente: la cantidad sugerida es 0 y no negativa.
2. Un pedido pagado y su compra no se suman dos veces en el control de costo.
3. Cantidades decimales o vacías en la edición: se toman como número o 0, y el total no queda NaN.
4. Proveedor sin teléfono: no aparece el botón de WhatsApp; el texto se puede copiar igual.
5. Borrar un pedido pagado no borra su compra, y la app lo advierte.

---

### Task 1: Cálculo de pedidos

**Files:** Create `nueva/js/calc/pedidos.js`; Test `tests/calc/pedidos.test.mjs`

**Interfaces (Produces):**
- `sistemasPedido(S) -> string[]`: sistemas del catálogo, sin «General», ordenados.
- `sugerirPedidos(S, { obraId, sistema, m2, ml, merma }) -> [{ obraId, proveedor, estado:"Borrador", sistema, lineas, total }]`. Cada línea: `{ materialId, nombre, unidad, necesaria, bodega, cantidad, precio }`. Incluye los materiales del sistema y, si `ml > 0`, los «General» que rinden por ml. La base es `m2`, o `ml` si `rendUnidad` es «ml». `necesaria = ceil(base × (1 + merma/100) / rendimiento)`, o `null` sin rendimiento; `cantidad = max(0, necesaria − stock)`. Agrupa por proveedor, con «Sin proveedor» si no tiene.
- `numLinea(l) -> { cantidad, precio, subtotal }`: decimales con coma o punto; vacío o inválido → 0.
- `totalPedido(p) -> number`: suma redondeada de los subtotales.
- `nombreProveedor(s) -> string`: texto antes de « (» o « · ».
- `telProveedor(s) -> string`: número para WhatsApp (56…) o "".
- `textoProveedor(p, obra) -> string`: saludo de Nicolás Vergara de Drycochile, una línea por material con cantidad > 0 y la dirección de entrega. Sin precios ni fechas.
- `controlPedidos(M, o, pedidos) -> { prev, real, enPedidos, total, pct, nivel }`: `enPedidos` = neto (÷1,19) de los pedidos de la obra sin `gastoId`; `nivel` usa el mismo semáforo que `partidas`.
- `compraDePedido(p, pago, obra) -> gasto`: categoría Materiales, `obraId`, proveedor (nombre corto), `pedidoId` y descripción con el detalle.
- `sobranteOps(S, sobrantes) -> [{c:"materiales", id, data:{stock}}]`.
- `pedidosSinPagar(S) -> [{ obra, n }]`: obras Programada o En curso con pedidos en borrador.

- [ ] Escribir las pruebas (una por función; incluir los casos 1–3 del Review Focus), verlas fallar, implementar, verlas pasar, commit.

### Task 2: Aviso en Hoy

**Files:** Modify `nueva/js/calc/alertas.js`, `nueva/js/views/hoy.js`; Test `tests/calc/alertas.test.mjs`

**Consumes:** `pedidosSinPagar`.

- [ ] Prueba: con una obra Programada y un pedido en borrador, `alertas` incluye `{tipo:"pedido", nivel:"warn", titulo:"Pedido de materiales sin pagar · <obra>", ruta:"#obras/<id>"}`. Con el pedido pagado o la obra terminada, no aparece. `CATEGORIA.pedido === "obras"`.
- [ ] Implementar, agregar «Ver» en `accion` y el nombre en `NOMBRE`, correr las pruebas, commit.

### Task 3: Vista de pedidos en la ficha de obra

**Files:** Create `nueva/js/views/pedidos.js`; Modify `nueva/js/views/obras.js`; Test `tests/ui/test_pedidos.py`

**Interfaces:** `seccionPedidos(ctx, o) -> string` (HTML) y `enlazarPedidos(root, ctx, o)`.

- [ ] Prueba UI: armar el pedido en t-obra con un sistema de prueba, m², ml y merma, y que se creen borradores por proveedor con las cantidades esperadas. Editar cantidad y precio y ver el total recalculado y guardado. Agregar una línea libre. El texto para el proveedor contiene las cantidades y la dirección. Confirmar el pago crea el gasto (Materiales, obra, monto) y deja el pedido Pagado con `gastoId`. Editar un pedido pagado pregunta si se actualiza la compra. Marcar recibido con sobrante suma al stock. Al eliminar un pedido pagado, la compra sigue existiendo. El aviso aparece en Hoy. Sin errores de página. Rol de solo lectura: sin botones de edición.
- [ ] Implementar, correr la prueba UI y toda la suite, `build_sw`, commit.
