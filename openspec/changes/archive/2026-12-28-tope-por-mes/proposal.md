# Proposal

## Why

Hay meses con gastos distintos, como marzo o diciembre, y un tope único obliga a cambiarlo y volver a dejarlo como estaba.

## What Changes

- El tope actual pasa a ser el tope por defecto.
- Se puede ajustar el tope de un mes en particular y volver al por defecto.
- Los avisos y el gráfico de 12 meses usan el tope de cada mes.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities
- `tope-mensual`: tope por defecto y ajuste por mes.
- `evolucion-gastos`: el gráfico muestra el tope de cada mes.

## Impact

`src/db.js` (migración a la versión 4), `src/store.js`, `public/app.js`, `public/styles.css`, demo, pruebas y README.
