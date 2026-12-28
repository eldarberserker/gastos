# Proposal

## Why

La app muestra un mes a la vez, así que no permite ver si una cuenta como la luz viene subiendo ni comparar el gasto entre meses.

## What Changes

- Nueva sección **Resumen** con el gasto de los últimos 12 meses, su total, promedio y mes más alto.
- Selector de cuenta o categoría para ver su evolución en esos 12 meses.
- Acceso a la evolución desde la sección Cuentas y desde las cuentas del mes.
- Carga de montos de meses anteriores de una cuenta, para no partir con el gráfico vacío.

## Capabilities

### New Capabilities
- `evolucion-gastos`: evolución del gasto en 12 meses, en total y por cuenta o categoría, y carga del historial de una cuenta.

### Modified Capabilities

Ninguna.

## Impact

- `src/store.js` y `src/app.js`: consulta de evolución y carga de historial.
- `public/app.js` y `public/styles.css`: sección Resumen y gráfico.
- `scripts/demo.js`, `test/` y `README.md`.
- Sin cambios en la base de datos ni dependencias nuevas.
