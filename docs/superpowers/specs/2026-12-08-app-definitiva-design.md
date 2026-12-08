# App definitiva Drycochile · Definición (copia de trabajo)

Documento aprobado por Nicolás Vergara el 08-12-2026. Versión viva: https://claude.ai/artifact/PsStQ5WQ4YWrCY2xtgwA9f

## Decisiones
- App nueva construida en paralelo. La actual sigue igual hasta que la nueva se apruebe; luego app.drycochile.cl pasa a la nueva y la actual queda como respaldo.
- En app.drycochile.cl, con el mismo ícono. Instalable, funciona sin señal y sincroniza al volver la conexión.
- Mismos datos: la planilla de Google actual, por el mismo endpoint de Apps Script. Durante la construcción, modo prueba: lee datos reales y no escribe nada. No se toca el Apps Script.
- La inteligencia artificial es Claude por el chat: el usuario cuenta, Claude registra en la planilla, la app lo muestra. Sin servicio de IA dentro de la app.
- Una sola app. Todo lo que hoy existe se mantiene.

## Reglas
- Un solo cálculo por número; pruebas automáticas comparan cifras antes de publicar.
- Lo frecuente en 3 toques o menos. Primero el celular: barra inferior y botón «+».
- Nada se pierde: registro de cambios y confirmación antes de borrar.
- La app nunca propone fechas. La app nunca envía mensajes: arma WhatsApp o correo y el usuario lo envía.

## Secciones
1. Hoy: pendientes y visitas del día, alertas, caja disponible, por cobrar, por pagar, ganancia real del mes, botón «+» (gasto, cobro, visita, cliente).
2. Agenda: vistas día, semana, mes y lista; color por tipo; arrastrar para mover; inicio y término; varios días en un bloque; agendar desde cliente, solicitud o cotización aceptada con datos completos (fecha la pone el usuario); plantillas por tipo (visita técnica con lista de terreno y pregunta de cobro al terminar); choque de horario con traslados largos (Santiago–Viña del Mar); llamar, Maps/Waze, WhatsApp de confirmación armado, pasar a Google Calendar; recordatorios si hay permiso.
3. Comercial: solicitudes con embudo; ficha del cliente con historial; cotizaciones (catálogo, Impelast, costos y margen), seguimiento, aceptada pasa a obra.
4. Obras: presupuesto contra real por partida con semáforo; gasto rápido; mano de obra; adicionales; bitácora con fotos; cobros 60/40; cierre, garantía y revisión anual.
5. Dinero: cobros por antigüedad con recordatorio armado y comisión Flow; compras y gastos; gastos fijos mensuales y anuales; caja y proyección 30/60/90; Mis números; Contabilidad (IVA, F29, PPM, renta Pro Pyme); SII: importar CSV del Registro de Compras y Ventas y cuadrar.
- Más: catálogo, servicios, biblioteca, Acrimper, equipo, marketing, tarjeta, usuarios y respaldo, registro de cambios.

## Inteligencia incorporada (con datos propios, sin señal)
Obra en riesgo; costo y valor por m² de obras parecidas (precios siguen del catálogo); cotizaciones que se enfrían con WhatsApp armado; cobranza ordenada; revisar datos (gastos sin obra, obras sin costo previsto, duplicados, facturas por recibir); rentabilidad por servicio, comuna y origen; búsqueda global.

## Fuera de alcance
Recepcionista IA y envíos automáticos; conexión directa al SII; fechas sugeridas.

## Orden de construcción
Base y cálculos → diseño y navegación → Hoy y Agenda → Obras y gastos → Dinero y Mis números → Comercial → SII → resto de «Más». Pantallas aprobadas antes de construir cada sección.

## Fotos
El endpoint actual ya tiene `saveImage`: la app nueva sube fotos a Drive sin tocar el Apps Script.
