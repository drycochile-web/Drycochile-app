# Etapa 2 · Obras y gastos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Pestaña Obras completa: lista y ficha con presupuesto contra gasto real por partida, gastos (con foto), mano de obra, adicionales, cobros 60/40, bitácora, fotos, cierre, garantía y revisión anual.
**Architecture:** Cálculos de la app actual vía `motor.js` (se agregan `cierreEst` y `revAnual` al extractor); `nueva/js/calc/obras.js` para partidas y adicionales; `nueva/js/views/obras.js` para la vista.
**Spec:** sección 4 «Obras» de `docs/superpowers/specs/2026-12-08-app-definitiva-design.md`.

## Global Constraints
- Cifras de la obra = `obraRes` de la app actual (venta, costo, ganancia, margen, cobrado, porCobrar, categorías).
- Semáforo de costo: <85 % verde, 85–100 % amarillo, >100 % rojo (igual que las alertas).
- Adicional: suma su neto a `obra.neto` y queda en `obra.adicionales=[{desc,neto,fecha}]` (la app actual lee el nuevo neto).
- Mano de obra: gasto `categoria="Mano de obra"`, `documento="Sin documento"`, monto = días × valor día.
- Bitácora: colección `bitacora` con los campos de la app actual. Fotos: colección `fotos` `{obraId, etapa: Antes|Proceso|Después, fecha, src:"img/…", autor}`.
- Cierre: `obra.cierre[k]=fecha` al marcar (informe, garantía); los automáticos no se editan. Revisión anual: abre actividad «Revisión de obra» sin fecha (la app nunca propone fechas).
- Reseña: mismo texto de la app actual (`resenaTxt`), mensaje armado que envía el usuario.

## Review Focus
1. Obra sin cotización ni costo previsto: la ficha muestra «Falta el costo previsto» con botón para escribirlo.
2. Obra con IVA «No»: total y por cobrar según `obraRes`.
3. Adicional con monto vacío o cero: no cambia el neto.
4. Foto sin señal: queda en cola y la ficha la muestra.
5. Usuario de solo lectura: sin botones de agregar ni casillas de cierre editables.

### Task 1: Cálculos de obra
Files: `tools/extract_motor.py` (ROOTS + `cierreEst`, `revAnual`; var `CIERRE`), `nueva/js/calc/obras.js`; Test `tests/calc/obras.test.mjs`.
Produces: `partidas(M,o)→{prev:{mat,mo,tot}|null, real:{mat,mo,tot,cat}, pct, nivel:"ok"|"warn"|"bad"|"sin"}`, `adicional(o,{desc,neto,fecha})→patch|null`, `ordenarObras(L)`.

### Task 2: Vista Obras
Files: `nueva/js/views/obras.js`, `nueva/js/views/forms.js` (formManoObra, formAdicional, formBitacora, formFoto, formPrevisto), `nueva/js/shell.js`; Test `tests/ui/test_obras.py`.
