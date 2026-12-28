# Design

## Context

Totales, evolución y categorías suman `installments` unidas a `expenses`. Las compras en cuotas admiten hasta 72 y siempre parten de la primera.

## Goals / Non-Goals

**Goals:** que un crédito sume en todas las vistas sin repetir consultas. **Non-Goals:** calcular intereses, prepagos o reajustes en UF.

## Decisions

- **Un crédito es un gasto con una fila en `loans`** y una `installment` por cuota registrada. Todas las sumas existentes lo incluyen.
- **`first_number` indica la primera cuota registrada**; las anteriores cuentan sólo en el avance.
- **El total de cuotas va en `loans`**, para no rehacer la tabla `expenses` por su límite de 72.

## Risks / Trade-offs

- [Editar el gasto por la vía normal regeneraría sus cuotas] → El servidor lo rechaza y la interfaz abre la ficha del crédito.
