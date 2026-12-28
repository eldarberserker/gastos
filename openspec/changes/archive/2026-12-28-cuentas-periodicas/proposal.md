# Proposal

## Why

No todas las cuentas se cobran cada mes: hay anuales con meses de plazo y otras mes por medio. Tratarlas como mensuales crea pendientes falsos. Además, las suscripciones se cargan siempre a la misma tarjeta.

## What Changes

- Frecuencia por cuenta: cada 1, 2, 3, 6 o 12 meses, con el mes del próximo cobro.
- Plazo de pago que puede vencer meses después del cobro.
- Tarjeta habitual, que viene elegida al pagar.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities
- `cuentas-mensuales`: el pendiente depende de la frecuencia; se agregan plazo y tarjeta habitual.

## Impact

`src/db.js` (migración a la versión 2, sin perder datos), `src/store.js`, `public/app.js`, `public/periodos.js` y pruebas.
