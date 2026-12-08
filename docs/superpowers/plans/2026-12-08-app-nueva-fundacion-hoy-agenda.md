# App nueva · Fundación, Hoy y Agenda — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Primera entrega de la app definitiva en `app.drycochile.cl/nueva/`: datos reales en modo prueba, motor de cálculo idéntico a la app actual, navegación nueva, pestaña Hoy y Agenda completa.

**Architecture:** App estática (GitHub Pages) en la carpeta `nueva/`, con módulos ES nativos, sin paso de compilación. Habla con el mismo endpoint de Apps Script que `index.html` (`login`, `getAll`, `put`, `del`, `saveImage`). Un único motor de cálculo en `nueva/js/calc/` alimenta todas las vistas. Su igualdad con la app actual se prueba contra un «arnés» de la app vieja con los mismos datos.

**Tech Stack:** HTML/CSS/JS (ES2022, módulos nativos), Service Worker, `node --test` (Node 22) para el motor, Python Playwright para la interfaz y el arnés. Sin dependencias npm: la red de instalación está cerrada.

**Spec:** `docs/superpowers/specs/2026-12-08-app-definitiva-design.md` (versión viva: https://claude.ai/artifact/PsStQ5WQ4YWrCY2xtgwA9f)

## Global Constraints

- Endpoint: el mismo `EXEC` de `index.html:42`. Mismo contrato `{fn,args}` → `{ok,r|e}`. Prohibido modificar el Apps Script.
- Modo prueba activo por defecto (`SANDBOX=true` en `nueva/js/config.js`): ninguna llamada `put`/`del`/`saveImage` llega al endpoint; las escrituras quedan en memoria y se muestra la franja «Modo prueba: nada se guarda».
- Documentos escritos con la misma forma que la app actual (mismas colecciones y claves). Los campos nuevos solo se agregan (`horaFin`, `fechaFin`, `checklist`) y la app vieja debe seguir funcionando con ellos.
- Nunca proponer fechas: ningún campo de fecha se precompleta, salvo `today()` en gasto y cobro, igual que hoy.
- Nunca enviar mensajes: WhatsApp y correo se abren armados (`https://wa.me/...?text=`) y el usuario los envía.
- Textos prohibidos en toda la interfaz: «sin costo», «gratis», «sin compromiso», «imagen referencial», «imagen real de proyecto». Sellante siempre «3M 550 PU»; nunca «anticorrosivo»; no nombrar al fabricante de Acrimper. Garantía 24 meses; Impelast 4 años.
- Marca escrita «DrycoChile» en la app. Colores: azul marino `#0B1630` (fondo y tema, igual que el manifest actual), azul `#1f3bff`. Tipografía: pila del sistema (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`), para que funcione sin conexión.
- Fechas como texto `YYYY-MM-DD` y horas `HH:MM`. `today()` se calcula en `America/Santiago` (`Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'})`).
- Claves de `localStorage` con prefijo `dn_`, para no pisar las de la app actual (mismo origen).
- Datos reales y fixtures fuera del repositorio: `/home/claude/dryco-fixtures/`. El repo es público.
- Publicar (`git push`) solo con el OK explícito del usuario en el chat.

## Review Focus

1. **Sin señal en terreno:** tras una primera carga, abrir la app sin red muestra los datos del caché y la vista Hoy, sin pantalla en blanco. → prueba en Task 5.
2. **Datos reales incompletos:** obra sin `costoPrevisto`, actividad sin `hora`, gasto sin `obraId`, cobro sin `vence`, fechas vacías. Nada muestra `NaN`, `undefined` ni rompe la vista. → pruebas en Tasks 4, 6 y 7.
3. **Compatibilidad con la app vieja:** una actividad creada o movida en la app nueva (con `horaFin`, `fechaFin`, `checklist`) se carga en el arnés de la app vieja y su vista Agenda se dibuja sin errores. → prueba en Task 7.
4. **Fin de mes y cambio de horario de Chile:** una actividad de varios días que cruza de mes aparece en ambos meses. Las semanas del cambio de hora (abril y septiembre) no corren días. → pruebas en Task 7.
5. **Privacidad del repo público:** ningún archivo con datos reales entra a git. → prueba en Task 2.

---

## File Structure

```
nueva/
  index.html              shell: <main>, barra inferior, botón «+», franja modo prueba
  manifest.webmanifest    copia del actual con scope/start_url "./" y los mismos íconos (../icons/…)
  sw.js                   caché de la app y respuesta sin red
  css/tokens.css          colores, tipografía, espacios, radios, sombras, modo oscuro
  css/app.css             componentes: tarjetas, KPI, listas, formularios, hojas, calendario
  js/config.js            EXEC, SANDBOX, TZ
  js/util.js              today(), addDays(), fmtMoney(), fdate(), esc(), uid()
  js/api.js               cliente del endpoint
  js/store.js             colecciones en memoria, caché, cola sin red, modo prueba, suscripción
  js/calc/base.js         gastoNum, pagado, byId, sum (port fiel)
  js/calc/obras.js        obraCalc, obraRes (port fiel)
  js/calc/cobros.js       porCobrarRes, cobTramos (port fiel)
  js/calc/conta.js        libroVentas, libroCompras, contaMes, misMes (port fiel)
  js/calc/caja.js         proyCaja (port fiel)
  js/calc/alertas.js      alertas de la pestaña Hoy (nuevo)
  js/calc/agenda.js       expandir, conflictos, enlaces de acción (nuevo)
  js/router.js            #hoy #agenda #obras #dinero #mas
  js/shell.js             login PIN, barra, «+», búsqueda global
  js/views/hoy.js
  js/views/agenda.js
  js/views/forms.js       hoja de formulario genérica + formularios rápidos
  mockups/index.html      maquetas estáticas para aprobación (Task 1)
tests/
  calc/*.test.mjs         node --test
  golden/make_old_harness.py, dump_old.py
  ui/test_*.py            Playwright
.gitignore                excluye _test.html, /tmp, *.png de pruebas, cualquier data*.json
```

---

### Task 1: Sistema de diseño y maquetas para aprobar

**Files:**
- Create: `nueva/css/tokens.css`, `nueva/css/app.css`, `nueva/mockups/index.html`
- Test: `tests/ui/test_mockups.py`

**Interfaces:**
- Produces: variables CSS `--navy:#0B1630; --blue:#1f3bff; --bg; --surface; --text; --muted; --ok; --warn; --bad; --r-sm:8px; --r-md:14px; --r-lg:20px; --tap:48px`. Tema oscuro en `@media (prefers-color-scheme: dark)` y `[data-theme=dark]`. Clases `.card .kpi .pill.ok|warn|bad .btn .btn-pri .fab .tabbar .sheet .cal-week .cal-month .cal-day .ev[data-tipo]`. Colores por tipo: Visita técnica azul, Inicio de obra verde, Trabajo en obra verde claro, Revisión de obra violeta, Entrega naranjo, Seguimiento gris azulado, Compra de materiales café, Reunión/Tarea/Otro gris.

- [ ] **Step 1:** Escribir `tests/ui/test_mockups.py`: abre `nueva/mockups/index.html` a 390×844 y 1280×800. Verifica que existan las secciones `#m-hoy`, `#m-agenda-semana`, `#m-agenda-mes`, `#m-agenda-dia`, `#m-actividad`, `#m-mas-menu` y que ningún texto contenga las palabras prohibidas de Global Constraints. Guarda capturas en `/tmp/mock_*.png`.
- [ ] **Step 2:** Ejecutar `python3 tests/ui/test_mockups.py`. Esperado: FALLA (no existe la página).
- [ ] **Step 3:** Construir las maquetas estáticas con datos inventados y genéricos (nombres «Cliente A»), usando solo `tokens.css` y `app.css`. Barra inferior Hoy · Agenda · Obras · Dinero · Más, con «+» central.
- [ ] **Step 4:** Ejecutar la prueba. Esperado: PASA. Mirar cada captura.
- [ ] **Step 5:** Enviar las capturas al usuario y **esperar su aprobación** antes de las Tasks 5–7. Aplicar sus correcciones en `tokens.css`/`app.css`.
- [ ] **Step 6:** Commit `feat(nueva): sistema de diseño y maquetas`.

### Task 2: Arnés de la app actual y datos de referencia

**Files:**
- Create: `tests/golden/make_old_harness.py`, `tests/golden/dump_old.py`, `tests/test_repo_privacy.py`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `/home/claude/dryco-fixtures/data.json` (copia de `/home/claude/apptest/data.json` o planilla nueva bajada por Drive) y `/home/claude/dryco-fixtures/golden.json` con esta forma:
  `{"today":"2026-12-08","meses":{"YYYY-MM":<misMes(m)>,…},"conta":{"YYYY-MM":<contaMes(m)>},"obras":{"<id>":{"calc":<obraCalc>,"res":<obraRes>}},"porCobrar":<porCobrarRes()>,"tramos":<cobTramos()>,"proy":<proyCaja()>}`. Los meses van de 2025-10 a 2026-12.

- [ ] **Step 1:** Escribir `tests/test_repo_privacy.py`: `git ls-files` no contiene `data.json`, `golden.json` ni `_test.html`, y ningún archivo versionado bajo `tests/` contiene un RUT con patrón `\d{1,2}\.\d{3}\.\d{3}-[\dkK]` distinto de `78.517.352-K`.
- [ ] **Step 2:** Ejecutar `python3 tests/test_repo_privacy.py`. Esperado: PASA (sirve de guardia desde ya).
- [ ] **Step 3:** `make_old_harness.py <salida.html>`: copia `index.html` reemplazando `function today(){return iso(new Date())}` por `function today(){return window.__TODAY||iso(new Date())}`. Antes de la última línea `go();start();` inserta `window.__T={S:S,obraCalc:obraCalc,obraRes:obraRes,porCobrarRes:porCobrarRes,cobTramos:cobTramos,misMes:misMes,contaMes:contaMes,proyCaja:proyCaja,unlock:function(){privOpen=true}};`. Termina con error si algún reemplazo no encuentra su texto.
- [ ] **Step 4:** `dump_old.py`: genera el arnés en `/tmp/old_harness.html`, lo abre con Playwright bloqueando toda red que no sea `file:`, fija `window.__TODAY="2026-12-08"` con `add_init_script`, carga `data.json` en `__T.S` (igual que `/home/claude/apptest/t3.py`), llama `unlock()` y escribe `golden.json`.
- [ ] **Step 5:** Ejecutar `python3 tests/golden/dump_old.py`. Esperado: `golden.json` creado, sin `pageerror`. Comparar a mano `meses["2026-12"]` con lo que muestra Mis números de diciembre en la app actual.
- [ ] **Step 6:** Agregar a `.gitignore`: `_test.html`, `data*.json`, `golden*.json`, `/tests/**/*.png`. Commit `test: arnés de la app actual y guardia de privacidad`.

### Task 3: Capa de datos (api + store)

**Files:**
- Create: `nueva/js/config.js`, `nueva/js/util.js`, `nueva/js/api.js`, `nueva/js/store.js`
- Test: `tests/calc/store.test.mjs`, `tests/calc/util.test.mjs`

**Interfaces:**
- Produces:
  - `createApi({exec, fetchFn=fetch})` → `{login(pin):Promise<{tok,user}>, getAll(tok):Promise<{user,data:{[c]:Doc[]}}>, put(tok,c,id,data,merge):Promise, del(tok,c,id):Promise, saveImage(tok,name,b64):Promise<string>}`. `login` y `getAll` hacen `JSON.parse` del string `r`, igual que `index.html:72,156`. Un error de red lanza `Error("NET")`.
  - `createStore({api, storage=localStorage, sandbox})` → `{state:{[c]:Doc[]}, user, load():Promise, add(c,data):Promise<id>, set(c,id,data,merge=true):Promise, remove(c,id):Promise, byId(c,id), on(fn):unsubscribe, offline:boolean, queue:Array}`. Usa el caché `dn_cache` y la cola `dn_q` (forma `{fn,args}`, igual que la cola vieja). En modo prueba, `add/set/remove` cambian solo `state`, nunca llaman a `api` ni guardan la cola. Cada escritura real agrega `actualizado:Date.now()` y, al crear, `creado`.
  - `util.js`: `today():string`, `addDays(iso,n):string`, `fdate(iso,long?):string` (es-CL), `money(n):string` (`$1.234.567`), `esc(s)`, `uid():string`.

- [ ] **Step 1:** Escribir las pruebas:
  - `sandbox: add no llama a api.put y el doc aparece en state`
  - `offline: put con NET encola {fn:"put",args:[tok,c,id,json,merge]} y offline===true`
  - `load sin red usa dn_cache`
  - `today() en America/Santiago para 2026-12-08T02:30:00Z da "2026-12-07"`
  - `addDays("2027-04-03",1)==="2027-04-04"` (semana del cambio de hora)
  - `money(1309000)==="$1.309.000"`

  Usar `fetchFn` y `storage` falsos.
- [ ] **Step 2:** Ejecutar `node --test tests/calc/`. Esperado: FALLA (módulos inexistentes).
- [ ] **Step 3:** Implementar los módulos. `addDays` opera sobre `Date.UTC` del texto, no sobre la hora local.
- [ ] **Step 4:** Ejecutar `node --test tests/calc/`. Esperado: PASA.
- [ ] **Step 5:** Commit `feat(nueva): capa de datos con modo prueba y cola sin red`.

### Task 4: Motor de cálculo idéntico a la app actual

**Files:**
- Create: `nueva/js/calc/base.js`, `obras.js`, `cobros.js`, `conta.js`, `caja.js`
- Test: `tests/calc/golden.test.mjs`, `tests/calc/sparse.test.mjs`

**Interfaces:**
- Consumes: `util.js` de la Task 3.
- Produces: cada función recibe el estado explícito en vez de la variable global `S`: `obraCalc(S,o)`, `obraRes(S,o)`, `porCobrarRes(S,today)`, `cobTramos(S,today)`, `contaMes(S,m)`, `misMes(S,m)`, `proyCaja(S,today)`, `gastoNum(g)`. Mismos nombres de campos de salida que la app vieja.

- [ ] **Step 1:** `golden.test.mjs`: lee `process.env.DRYCO_FIXTURES||"/home/claude/dryco-fixtures"`. Si no existe, la prueba se marca `skip`. Para cada mes, obra y bloque de `golden.json`, compara con `assert.deepStrictEqual` contra el motor nuevo usando `data.json` y `today="2026-12-08"`. Los montos se comparan como enteros.
- [ ] **Step 2:** `sparse.test.mjs`: estado con una obra sin `costoPrevisto` ni gastos, un gasto sin `obraId` ni `fecha`, un cobro sin `vence` y un mes sin movimientos. Ningún valor numérico de salida es `NaN` (recorrer el objeto). `misMes(S,"2026-01")` devuelve ceros.
- [ ] **Step 3:** Ejecutar `node --test tests/calc/`. Esperado: FALLA.
- [ ] **Step 4:** Portar cada función copiando su lógica de `index.html` (`obraCalc` en la línea 840, `contaMes` en la 877, `obraRes` en la 1056, `misMes` en la 1061, `porCobrarRes` en la 1075, `cobTramos` en la 2599, `proyCaja` en la 2619, y sus auxiliares: `libroVentas`, `libroCompras`, `ivaAj`, `f29Dec`, `gastoNum`, `pagado`, `fijoAnual`, `flowRate`, `idpcRate`). Reemplazar `S`, `byId`, `today()` y `cfg` globales por parámetros. No «mejorar» reglas: la igualdad con `golden.json` es el criterio.
- [ ] **Step 5:** Ejecutar `node --test tests/calc/`. Esperado: PASA, sin `skip` en esta máquina.
- [ ] **Step 6:** Commit `feat(nueva): motor de cálculo único, igual a la app actual`.

### Task 5: Shell, navegación, sin señal y búsqueda global

**Files:**
- Create: `nueva/index.html`, `nueva/manifest.webmanifest`, `nueva/sw.js`, `nueva/js/router.js`, `nueva/js/shell.js`
- Test: `tests/ui/test_shell.py`

**Interfaces:**
- Consumes: `createApi`, `createStore` (Task 3), estilos (Task 1).
- Produces: `registerView(name, render:(root, ctx)=>void)` en `router.js`. `ctx = {store, S:store.state, today, go(hash), openSheet(html,onSubmit), toast(msg)}`. Rutas `#hoy` (por defecto), `#agenda`, `#obras`, `#dinero`, `#mas`. Obras, Dinero y Más muestran por ahora un enlace a la sección equivalente de la app actual (`../#obras`, etc.). Búsqueda global (ícono de lupa en la cabecera) sobre `clientes.nombre`, `obras.nombre`, `cotizaciones.numero|cliente`, `gastos.proveedor|descripcion`, sin distinguir tildes ni mayúsculas, con un máximo de 20 resultados.

- [ ] **Step 1:** Escribir `test_shell.py` con un servidor `python3 -m http.server` en la raíz del repo y `/nueva/` como punto de entrada. El endpoint se intercepta con `page.route(EXEC+"*")`, que responde `login` y `getAll` con `data.json`. Casos:
  - `PIN correcto → muestra #hoy`
  - `5 pestañas en la barra inferior a 390px`
  - `franja «Modo prueba» visible`
  - `buscar un registro inventado encuentra la visita de prueba` (insensible a tildes)
  - `recargar con context.set_offline(True) tras la primera carga → #hoy con datos del caché`
- [ ] **Step 2:** Ejecutar. Esperado: FALLA.
- [ ] **Step 3:** Implementar el shell. `sw.js` precachea `index.html`, `css/*`, `js/**` y `../icons/*`, y responde primero de la red y luego del caché, como el `sw.js` actual. Nombre de caché `dn-v1`.
- [ ] **Step 4:** Ejecutar. Esperado: PASA. Revisar capturas a 390 y 1280.
- [ ] **Step 5:** Commit `feat(nueva): shell, navegación, búsqueda y funcionamiento sin señal`.

### Task 6: Pestaña Hoy, alertas y botón «+»

**Files:**
- Create: `nueva/js/calc/alertas.js`, `nueva/js/views/hoy.js`, `nueva/js/views/forms.js`
- Test: `tests/calc/alertas.test.mjs`, `tests/ui/test_hoy.py`

**Interfaces:**
- Consumes: motor de la Task 4 y `ctx` de la Task 5.
- Produces:
  - `alertas(S,today)` → `Array<{nivel:"bad"|"warn"|"info", tipo, titulo, detalle, ruta}>`, ordenado bad > warn > info.
  - `kpisHoy(S,today)` → `{caja, porCobrar, porPagar, gananciaMes}`. `caja` sale de `proyCaja(S,today).caja`, `porCobrar` de la suma `exig` de `porCobrarRes`, `gananciaMes` de `misMes(S, mesActual)` (la misma clave que muestra Mis números) y `porPagar` de la suma de gastos con `porRecibir==="Sí"` más los fijos del mes no pagados, según calcula `proyCaja`.
  - `forms.js`: `openQuick(ctx, tipo)` con `tipo ∈ visita|cliente|gasto|cobro`. Los campos y valores por defecto son los del `SCH` de `index.html` para esa colección; el gasto guarda `monto`, `iva` y `ret` con `gastoNum`, como `index.html:1773`.

Reglas de `alertas` (los valores son exactos):
- Obra activa con `costoPrevisto`: gasto real ≥ 85 % → `warn`; > 100 % → `bad`.
- Obra en estado «Programada» o «En curso» sin `costoPrevisto` → `warn`, «Falta el costo previsto».
- Cotización «Enviada» sin respuesta: de 7 a 39 días → `info`, «Lleva N días sin respuesta», con WhatsApp de seguimiento armado. 40 días o más ya pasa a Vencida, igual que `autoVencer`, y no genera alerta.
- Cobro exigible vencido (tramos 31–60 → `warn`, más de 60 → `bad`).
- Visita técnica `hecho` en los últimos 21 días con `cobroVisita` vacío o «Sin definir» → `info`, «¿Cobraste la visita?».
- Gasto con categoría Materiales o Mano de obra sin `obraId` → `info`.

- [ ] **Step 1:** Escribir `alertas.test.mjs`: un caso por regla con sus bordes (84 % no alerta, 85 % alerta `warn`, 100 % `warn`, 101 % `bad`; 6 días no alerta, 7 sí, 40 no) y un caso con el estado incompleto de la Task 4, que no lanza error.
- [ ] **Step 2:** Ejecutar `node --test tests/calc/`. Esperado: FALLA.
- [ ] **Step 3:** Implementar `alertas.js` y `kpisHoy`.
- [ ] **Step 4:** Ejecutar. Esperado: PASA.
- [ ] **Step 5:** Escribir `test_hoy.py` con `data.json` y `__TODAY` fijado en 2026-12-08:
  - los 4 KPI coinciden con `golden.json`;
  - aparece la visita de prueba del 09-12 en «Próximo»;
  - «+» → Gasto → guardar en modo prueba suma el gasto a la obra y no hace ninguna llamada `put` al endpoint;
  - ninguna palabra prohibida en el DOM.
- [ ] **Step 6:** Implementar `hoy.js` y `forms.js` siguiendo la maqueta aprobada. Ejecutar. Esperado: PASA.
- [ ] **Step 7:** Commit `feat(nueva): pestaña Hoy con alertas y carga rápida`.

### Task 7: Agenda completa

**Files:**
- Create: `nueva/js/calc/agenda.js`, `nueva/js/views/agenda.js`
- Test: `tests/calc/agenda.test.mjs`, `tests/ui/test_agenda.py`, `tests/golden/test_compat_old.py`

**Interfaces:**
- Consumes: `ctx`, `openSheet`, `store.set`.
- Produces:
  - `expandir(acts, desde, hasta)` → ocurrencias por día; una actividad con `fechaFin > fecha` aparece en cada día del rango.
  - `conflictos(acts, fecha)` → `Array<[idA,idB]>`. Hay choque si los rangos `[hora, horaFin||hora+60min]` se cruzan, o si las dos actividades están en regiones distintas (`region(direccion)`: «V» si contiene Viña del Mar, Valparaíso, Concón, Quilpué, Villa Alemana, Reñaca o Quintero; «RM» en otro caso) y hay menos de 90 minutos entre el término de una y el inicio de la otra.
  - `enlaces(act, cliente)` → `{tel, maps, waze, whatsapp, gcal}`. `maps` es `https://www.google.com/maps/search/?api=1&query=`, `waze` es `https://waze.com/ul?q=`, `whatsapp` es `https://wa.me/56XXXXXXXXX?text=` con el teléfono normalizado y el texto «Hola {nombre}, le confirmo la {tipo en minúscula} del {fdate largo} a las {hora} en {direccion}. Saludos, Nicolás Vergara · DrycoChile», y `gcal` es `https://calendar.google.com/calendar/render?action=TEMPLATE&text=&dates=&details=&location=` con hora de Chile.
  - `PLANTILLAS` por tipo, con `checklist` para Visita técnica: `["Medir m²","Fotos del estado","Revisar pendientes y desagües","Identificar sistema a cotizar","Anotar accesos y horario"]`. Entrega: `["Recorrido con el cliente","Acta de entrega firmada","Cobro del saldo","Fotos finales"]`.

- [ ] **Step 1:** Escribir `agenda.test.mjs`:
  - una actividad del 30-11 al 02-12 aparece el 30-11, el 01-12 y el 02-12;
  - un choque de horas se detecta;
  - Santiago 10:00–11:00 y Viña del Mar 12:00 → choque (60 min < 90);
  - Santiago 10:00–11:00 y Viña del Mar 12:30 → sin choque;
  - una actividad sin hora no choca;
  - el teléfono «+56 9 5606 9678» queda como `56956069678` en `whatsapp`;
  - `expandir` en la semana del 30-03 al 05-04-2027 da 7 días exactos.
- [ ] **Step 2:** Ejecutar `node --test tests/calc/`. Esperado: FALLA. Implementar `agenda.js`. Ejecutar. Esperado: PASA.
- [ ] **Step 3:** Escribir `test_agenda.py`:
  - vistas Día, Semana, Mes y Lista con `data-tipo` coloreado;
  - arrastrar una actividad de un día a otro en Semana (mouse) y por pulsación larga de 400 ms (táctil) cambia `fecha` y conserva la hora;
  - crear «Visita técnica» desde la ficha de un cliente, desde una solicitud (toma nombre, teléfono y comuna) y desde una cotización «Aceptada» («Inicio de obra», con `obraId` si existe) precompleta los datos y deja `fecha` vacía (el campo fecha es obligatorio y no tiene valor);
  - «Pasar a Google Calendar» es la vía de recordatorio: Google Calendar avisa en el celular con sus propias notificaciones;
  - marcar la visita como hecha pregunta «¿Cobraste la visita?» con Sí/No y guarda `cobroVisita`;
  - el aviso de choque aparece en la ficha;
  - los botones abren las URL de `enlaces` (verificar el `href`, sin navegar).
- [ ] **Step 4:** Implementar `views/agenda.js` según la maqueta. Arrastre con Pointer Events y pulsación larga en táctil. Al soltar, `store.set("agenda",id,{fecha,hora})`. Ejecutar. Esperado: PASA.
- [ ] **Step 5:** Escribir `test_compat_old.py`: tomar del motor una actividad editada con `horaFin`, `fechaFin` y `checklist`, cargarla en el arnés viejo (Task 2) dentro de `__T.S.agenda`, abrir `#agenda` y la ficha de esa actividad. Esperado: sin `pageerror` y el título visible.
- [ ] **Step 6:** Ejecutar. Esperado: PASA. Commit `feat(nueva): agenda con vistas, arrastre, plantillas, choques y enlaces`.

### Task 8: Verificación final y entrega al usuario

**Files:**
- Test: todos

- [ ] **Step 1:** Ejecutar `node --test tests/calc/ && for f in tests/ui/test_*.py tests/golden/test_*.py tests/test_repo_privacy.py; do python3 $f || exit 1; done`. Esperado: todo PASA.
- [ ] **Step 2:** Bajar una planilla fresca por Drive a `/home/claude/dryco-fixtures/data.json`, regenerar `golden.json` y repetir el Step 1.
- [ ] **Step 3:** Capturas de Hoy y de Agenda (semana y mes) a 390 y 1280 con datos reales. Mirarlas.
- [ ] **Step 4:** Pedir al usuario permiso para publicar `nueva/` en app.drycochile.cl/nueva/. Con su OK: `git push`. Abrir la URL en Chrome y entrar con su PIN lo hace él.
- [ ] **Step 5:** Reportar al usuario qué quedó, la dirección de prueba y que sigue en modo prueba.
