# Proposal

## Why

La app muestra cuánto se debe, pero no con cuánto se cuenta ni cuánto queda para el mes siguiente.

## What Changes

- Anotar ingresos, como el sueldo, y el saldo de la cuenta.
- Mostrar lo disponible, lo que falta pagar y lo que pasa al próximo mes.
- Las cuotas pagadas antes de anotar una compra se fechan en su mes, no hoy.

## Capabilities

### New Capabilities
- `dinero-disponible`: ingresos, saldo y traspaso entre meses.

### Modified Capabilities

Ninguna.

## Impact

`src/db.js` (migración a la versión 5), `src/store.js`, `src/app.js`, `public/`, demo, pruebas y README.
