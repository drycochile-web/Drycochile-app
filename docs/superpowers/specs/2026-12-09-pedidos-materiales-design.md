# Pedidos de materiales por obra — diseño

Aprobación pendiente de Nicolás.

## Intención

Armar dentro de una obra la lista de materiales a comprar. La lista se guarda como borrador y solo se confirma cuando se paga. Al pagarla se convierte en la compra de la obra, para que el costo y el IVA se registren una sola vez y con el monto real.

## Objetivos

- Pedido ligado a la obra, con estados Borrador → Pagado → Recibido.
- Lista sugerida a partir de los m² y del rendimiento del catálogo.
- Un pedido por proveedor, con un texto listo para que Nicolás lo envíe.
- Aviso cuando los pedidos más las compras superan el costo previsto de materiales.
- Al confirmar el pago se crea la compra de la obra (colección `gastos`).
- Aviso en «Hoy» cuando una obra programada o en curso tiene pedidos en borrador.
- Al recibir, el sobrante puede pasar a bodega (stock del material).

## Fuera de alcance

- Enviar mensajes al proveedor: la app solo prepara el texto.
- Fechas automáticas en la agenda. Las fechas las pone Nicolás.
- Cambiar el precio del catálogo con el monto pagado.

## Anti-objetivos

- Que un borrador cuente como costo, mueva la caja o afecte el F29.
- Duplicar costos: el pedido pagado y la compra que genera son un solo costo.

## Enfoques considerados

- **A (elegido):** colección nueva `pedidos`, ligada a la obra y con líneas por material. Al pagarse genera la compra. Así se conservan las cantidades y las cuentas no se mezclan.
- **B:** compras con estado «Por pagar». Se descartó porque mezcla listas con costos, pierde las cantidades y obliga a filtrar todos los informes.

## Datos

`pedidos/{id}`: `obraId`, `proveedor`, `estado` (Borrador, Pagado o Recibido), `sistema`, `lineas` [{`materialId` o `nombre` libre, `unidad`, `cantidad`, `sugerida`, `precio` con IVA}], `total` (suma de las líneas), `notas`, `gastoId` (la compra creada al pagar), `creado`.

## Flujo

1. Ficha de obra → sección «Pedidos de materiales» → «Armar pedido».
2. El formulario pide el sistema (los del catálogo), los m² (por defecto los de la obra), los metros lineales de sellos (opcional) y el % de merma (10 por defecto).
3. Sugerencia por material del sistema y de «General» con rendimiento: cantidad = techo(base × (1 + merma) / rendimiento) − stock, con mínimo 0. La base son los m², o los ml si el material rinde por ml. Los materiales sin rendimiento quedan en 0 para completar a mano.
4. Las líneas se agrupan por proveedor del catálogo; se crea un borrador por proveedor («Sin proveedor» si no tiene).
5. Cantidad y precio se editan en cada línea en cualquier estado (pedido expreso de Nicolás), y el total se recalcula al momento. También se agregan o quitan materiales del catálogo o líneas libres. Si el pedido ya está pagado y cambia el total, la app pregunta si actualiza el monto de la compra ligada.
6. «Texto para el proveedor»: lista de cantidades, unidades y productos, más la dirección de la obra. Se puede copiar o abrir en WhatsApp. No incluye fechas.
7. «Confirmar pago»: pide documento, fecha, monto real (por defecto el total), folio y si falta recibir la factura. Crea la compra en la categoría Materiales con la obra, el proveedor y el detalle; el pedido queda Pagado con su `gastoId`. Las reglas de IVA de las compras no cambian.
8. «Marcar recibido»: opcionalmente, el sobrante de cada línea suma al stock del material.
9. Borrar un pedido pagado no borra su compra; la app lo advierte.

## Avisos

- En la ficha de obra: pedidos (borrador y pagados sin compra) más las compras de materiales, comparados con el costo previsto de materiales, con el mismo semáforo de la barra actual.
- En «Hoy»: «Pedido de materiales sin pagar · <obra>», para obras en estado Programada o En curso.

## Queda al criterio de quien programa

Diseño visual siguiendo los componentes actuales (`openForm`, tarjetas, botones); cálculo puro en `nueva/js/calc/pedidos.js` con pruebas en `tests/calc`; vista en la ficha de obra; integración con `store` y la planilla como las demás colecciones.
