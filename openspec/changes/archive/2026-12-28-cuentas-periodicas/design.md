# Design

## Context

Las cuentas tienen `start_month` y se consideran mensuales. La base ya puede contener datos del usuario.

## Goals / Non-Goals

**Goals:** migrar sin perder datos. **Non-Goals:** calendarios irregulares ni registrar pagos automáticamente.

## Decisions

- **`start_month` ancla la frecuencia**: toca cobro si la distancia en meses es múltiplo de `every_months`. Evita guardar un calendario.
- **El plazo se guarda en meses (`due_offset`) más el día**, porque se repite igual cada año.
- **Un pago registrado se muestra siempre**, aunque ese mes no toque cobro.

## Risks / Trade-offs

- [Mover el próximo cobro oculta pendientes anteriores sin pagar] → Es lo esperado al corregir la frecuencia.
