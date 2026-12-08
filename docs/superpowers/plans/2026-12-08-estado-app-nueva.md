# Estado de la app nueva (para retomar)

Publicada en app.drycochile.cl/nueva/ con SANDBOX=true (modo prueba). Luz verde del usuario = apagar SANDBOX en nueva/js/config.js y mover la app a la raíz (la actual queda como respaldo).

## Hecho (todo con pruebas: node tests/calc/*.test.mjs; tests/ui/test_*.py; tests/golden/test_compat_old.py; tests/test_repo_privacy.py; tests/test_motor_sync.py)
- Fundación: motor generado desde index.html (tools/extract_motor.py), shell, tema claro/oscuro, sin señal, búsqueda, PIN privado de montos, solo lectura.
- Etapa 1 Guardado: cola con token vigente, registro «cambios», deshacer ante rechazo, fotos (saveImage), doble toque.
- Hoy, Agenda (día/semana/mes/lista, arrastre, choques con traslado, ficha, plantillas).
- Etapa 2 Obras: lista y ficha (previsto vs real, gastos con foto, mano de obra, adicionales, cobros, bitácora, fotos, cierre, reseña, revisión anual).
- Etapa 3 Dinero: Mis números, renta Pro Pyme, cobros por antigüedad + Flow, gastos del mes, fijos, caja 30/60/90, contabilidad F29 (lectura).
- Etapa 4 Comercial (#comercial, desde Más): solicitudes con embudo, clientes con ficha e historial, cotizaciones (seguimiento, aceptar → obra/cobros/tareas, rechazar). «Crear cotización (PDF)» aún abre la app actual (../#cotpdf).

## Falta antes de la luz verde
- (hecho) Etapa 5 SII y caja: cuadre del RCV, F29 presentado con pago en caja, tasa de PPM, cuadratura con el banco, movimientos de caja. Falta: ajustes de IVA para cuadrar con el SII (config iva.ajustes), poco usado.
- (hecho) Etapa 6 Más: materiales, servicios, plantillas, Acrimper, ventas (descuenta stock), equipo, registro de cambios (campos desde tools/extract_sch.py). Siguen en la app actual: biblioteca técnica, marketing, usuarios y respaldo, simulador de caja; tarjeta enlaza a /tarjeta/.
- Etapa 7 Cotizadores: cotizador rápido con PDF, Costos y margen, Impelast, plantillas (hoy enlazan a la app actual).
- Inteligencia restante: costo y valor por m² de obras parecidas al cotizar; revisar datos (duplicados); rentabilidad por servicio/comuna/origen.
- Pendiente de decisión registrada: reglas de diseño aprobadas (B claro / C oscuro).
