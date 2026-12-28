# Design

## Context

Cada cuota ya guarda la fecha en que se pagó. El mes de facturación no sirve para el saldo: diciembre puede pagarse en enero.

## Goals / Non-Goals

**Goals:** un saldo para el conjunto de cuentas del usuario. **Non-Goals:** varias cuentas bancarias, conexión con el banco o sueldos esperados.

## Decisions

- **El saldo se calcula**: último saldo anotado más ingresos menos pagos desde esa fecha. No se guarda un total que pueda desfasarse.
- **`balances` guarda el saldo al empezar el día**, descontando lo ya registrado ese día. Así lo que se anote después del mismo día sí cuenta.
- **Corregir agrega un saldo nuevo**, sin borrar los anteriores, para no reescribir meses pasados.

## Risks / Trade-offs

- [Marcar hoy algo pagado antes de anotar el saldo lo restaría de nuevo] → El formulario pide marcar primero lo ya pagado, y el saldo se puede corregir.
- [Una cuenta que un mes no cobra queda atrasada] → Se nombra qué cuentas atrasadas incluye el cálculo.
