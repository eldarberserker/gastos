# Proposal

## Why

Algunas cuentas se pagan de una vez por varios meses. Hoy hay que registrar cada mes por separado.

## What Changes

- Registrar un solo pago que cubre varios meses pendientes de una cuenta, atrasados o por adelantado.
- El monto se puede escribir por mes o como total a repartir.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities
- `cuentas-mensuales`: se agrega el pago de varios meses.

## Impact

`src/store.js`, `src/app.js`, `public/app.js`, pruebas y README. Sin cambios en la base.
