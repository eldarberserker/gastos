# Proposal

## Why

Un crédito tiene un número fijo de cuotas y una fecha de término. Como cuenta mensual no muestra cuántas van pagadas ni cuánto falta.

## What Changes

- Créditos con total de cuotas, cuotas ya pagadas, valor, última cuota distinta y próximo vencimiento.
- Se ven en el mes junto a las tarjetas, con su avance en Cuotas y su ficha en Tarjetas.

## Capabilities

### New Capabilities
- `creditos`: créditos en cuotas, su avance y su efecto en cada mes.

### Modified Capabilities

Ninguna.

## Impact

`src/db.js` (migración a la versión 3), `src/store.js`, `src/app.js`, `public/`, demo, pruebas y README.
