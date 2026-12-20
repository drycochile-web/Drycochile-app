# Estado de la app nueva (para retomar)

LUZ VERDE (08-12-2026): la app nueva está en uso real en app.drycochile.cl/nueva/ (SANDBOX apagado en producción; solo las pruebas lo encienden con __DN_SANDBOX=true). El ícono (raíz /) redirige a /nueva/; la app anterior queda de respaldo en /#panel (o con cualquier #sección). Todas las secciones están reconstruidas en la nueva; si alguien abre la anterior con ../?desde=nueva#sección, aparece el botón «Volver a la app». Misma sesión: dryco_tok ⇄ dn_tok. Acceso por rol igual que la anterior (Equipo, Solo lectura, Ventas, Terreno: agenda, servicios, Acrimper, ventas y tarjeta).

## Hecho (todo con pruebas: node tests/calc/*.test.mjs; tests/ui/test_*.py; tests/golden/test_compat_old.py; tests/test_repo_privacy.py; tests/test_motor_sync.py)
- Fundación: motor generado desde index.html (tools/extract_motor.py), shell, tema claro/oscuro, sin señal, búsqueda, PIN privado de montos, solo lectura.
- Etapa 1 Guardado: cola con token vigente, registro «cambios», deshacer ante rechazo, fotos (saveImage), doble toque.
- Hoy, Agenda (día/semana/mes/lista, arrastre, choques con traslado, ficha, plantillas).
- Etapa 2 Obras: lista y ficha (previsto vs real, gastos con foto, mano de obra, adicionales, cobros, bitácora, fotos, cierre, reseña, revisión anual).
- Etapa 3 Dinero: Mis números, renta Pro Pyme, cobros por antigüedad + Flow, gastos del mes, fijos, caja 30/60/90, contabilidad F29 (lectura).
- Etapa 4 Comercial (#comercial, desde Más): solicitudes con embudo, clientes con ficha e historial, cotizaciones (seguimiento, aceptar → obra/cobros/tareas, rechazar). Cotizar con PDF ya es nativo (Etapa 7).

## Estado por etapa
- (hecho) Etapa 5 SII y caja: cuadre del RCV, F29 presentado con pago en caja, tasa de PPM, cuadratura con el banco, movimientos de caja. Falta: ajustes de IVA para cuadrar con el SII (config iva.ajustes), poco usado.
- (hecho) Etapa 6 Más: materiales, servicios, plantillas, Acrimper, ventas (descuenta stock), equipo, registro de cambios (campos desde tools/extract_sch.py). Biblioteca técnica (guías, fichas de servicio en PDF, fichas de materiales), Marketing (embudo, origen de clientes, canales, resumen), Usuarios y respaldo (listUsers/saveUser/delUser, saveFile, importar) y Simulador de caja ya son nativos; tarjeta enlaza a /tarjeta/.
- (hecho) Etapa 7 Cotizadores: cotización con PDF idéntico a la anterior (tests/golden/test_docs_old.py), Costos y margen, Impelast, plantillas, referencia de m² de obras parecidas.
- (hecho) Análisis en Más: rentabilidad por servicio, comuna y origen; duplicados de clientes y solicitudes.
- Ajustes de IVA: la app anterior tampoco tiene editor; la nueva ya los muestra en Contabilidad (paridad).
- Pendiente de decisión registrada: reglas de diseño aprobadas (B claro / C oscuro).

## 08-12-2026, app nueva definitiva
- Avisos de Hoy de la app anterior (cotización por vencer, aceptado sin obra, opciones, pronóstico, facturas por recibir, fijos, Flow, cierre de obra).
- Obra: acta de entrega, certificado de garantía y Excel de la obra. Dinero: Excel completo (nueva/js/xlsx-mini.js, sin librerías externas; exportXlsx copiado de la app anterior).
- Cotización: resumen de propuestas del paquete (PDF y copiar). Usuarios y respaldo: descargar respaldo al teléfono.
- Agenda → Google Calendar cada hora con una tarea programada (no toca el Apps Script).
- La app anterior queda de respaldo en /#panel.
- Visita técnica cobrada: cotización con soloVisita «Sí» (no es obra, no avisa «sin obra»); gastos y cobros con cotizacionId; se llega también desde la actividad de la agenda.
- Arranque: service worker «primero la copia» con versión atómica (tools/build_sw.py genera nueva/sw.js con la lista de archivos y el hash; tests/test_sw_version.py falla si no está al día). La app se recarga sola al llegar una versión, salvo con formulario abierto o cotización en curso. Medido con 1,5 s de latencia por archivo: de 12,2 s a 0,2 s.
- Datos: sin cambios en la planilla no se redibuja ni se reescribe la copia local; guardar tiene tope de 25 s y pasa a la cola; fotos guardadas en el teléfono (caché «fotos-dn1»); si la copia local no cabe, va sin historial.
- ANTES DE CADA COMMIT: python3 tools/build_sw.py (y correr tests/test_sw_version.py).
- Corregir y cerrar lo registrado (views/registros.js + calc/edicion.js, mismas reglas que readForm/obraAgenda/finObra de la app anterior): cobros (marcar pagado, editar, eliminar), gastos, obras (iniciar, avance, terminar con saldo, editar, crear), agenda (eliminar), solicitudes (crear, editar, eliminar), cotizaciones (datos y estado, eliminar), clientes (eliminar si no tienen historial). Al corregir se guarda solo lo que cambió (tests/ui/test_editar_sin_cambios.py). Eliminar y marcar pagado se pueden deshacer desde el aviso. Fotos: cámara o galería, varias a la vez.
- sch.js ahora incluye clientes, cotizaciones, obras, cobros, gastos, solicitudes y agenda (tools/extract_sch.py).
- Servidor (Apps Script «DrycoChile app», versión 18 del 08-12-2026; la anterior, 17 del 28-11-2026, queda para volver atrás desde Gestionar implementaciones): función `ver(tok)` y `getAll` devuelve `ver` (huella MD5 de las columnas A–C de la planilla más el usuario). La app pregunta la huella antes de traer todo (store.js `traer()`); si no cambió, no descarga nada. Con un servidor sin `ver` sigue trayendo todo. Un cambio guardado mientras llegaba una actualización ya no se pisa en pantalla.
- Resumen diario por correo: una cotización con soloVisita «Sí» ya no aparece en «Proyectos aceptados sin obra» (el filtro corre con el código guardado, no con la versión publicada).
- Agenda → Google Calendar al instante (servidor versión 19 del 08-12-2026; la 18 queda para volver atrás): al guardar o eliminar una actividad con put/del, el servidor crea, actualiza o borra su evento en el calendario de la cuenta, con el mismo formato y la misma marca «[app:ID|SELLO]» que la tarea de cada hora (el sello es lo que muestra la columna D). La tarea de cada hora sigue como respaldo (cubre lo que entra por otra vía: importar, aceptación en línea, tareas programadas). Si el calendario falla, guardar no se ve afectado. Para apagarlo: CAL.ACTIVO = false en el Apps Script. Copia del bloque y sus pruebas: tests/servidor/ (node --test tests/servidor/*.test.mjs).
- Permisos del script: si un cambio necesita un permiso nuevo de Google, lo aprueba Nicolás en una ventana de incógnito de Chrome con solo drycochile@gmail.com (con dos cuentas abiertas, la ventana de permiso de Google da «Página no encontrada»). El enlace sale de ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL).getAuthorizationUrl().

## 20-12-2026, mejoras A–H aprobadas por Nicolás
- A Correlativo: el número sale solo de config «correlativo» (calc/correlativo.js). Al crear una cotización (cotizador o formulario) se relee la planilla, se reserva el número, se sube «siguiente» y la cotización se guarda con id «cot-N»; si «cot-N» ya existe, toma el siguiente libre y avisa. «numeracion» quedó en desuso.
- B Anulado: cobros, gastos y pedidos con estado «Anulado» (motivo en notas, estadoAntes para reactivar). calc/estados.js `vista(S)` deja fuera anulados, gastos previstos y actividades descartadas: ctx.S y el motor usan esa vista; ctx.raw tiene todo (respaldo, listas de anulados y previstos). Agenda: descartada (o estado «Cancelada») sale del calendario; queda en «Descartadas» de la vista Próximas.
- C Gastos previstos: previsto: true (o estado «Previsto»), fechaPrevista. No cuentan en caja, contabilidad ni F29; la proyección ya trae el costo previsto de la obra (no se suman dos veces). «Confirmar gasto» pide fecha (sin proponerla), monto real, documento y folio. Carga rápida: «¿Ya se pagó? No».
- D Cierre de obra: «Terminar obra» pide la fecha de entrega; efectosObra(…, { terminada: true }) guarda garantia, garantiaDesde y garantiaVence (24 meses; 48 Impelast) y agenda la «Revisión preventiva anual» a 12 meses con hecho: false. Terminar ya no marca hecha una revisión futura.
- E Choque de horario: calc/agenda.js `avisoChoque` (otra actividad a menos de 90 min, o inicio/entrega de obra ese día). Solo avisa, al crear, editar o arrastrar.
- F Costo real: campo opcional obras.costoReal (si está vacío, suma de gastos confirmados) en la ficha; cotizaciones.costoPrevisto. Una cotización nueva queda «Borrador» hasta tener costo previsto; «Marcar enviada» lo pide.
- G App más rápida: pendiente, necesita cambiar getAll en el Apps Script (no está en el repo).
- H Tipos de cobro cerrados (sch-ajustes.js ajusta SCH en tiempo de ejecución; sch.js sigue generado). Registro de cambios con op alta | edicion | baja; el historial lee los formatos antiguos con leerCambio sin reescribirlos. La columna D la escribe el servidor.
- Pruebas: tests/calc/mejoras.test.mjs y tests/ui/test_mejoras.py.
