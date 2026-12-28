# Design

## Context

El tope vive en `settings` como un solo valor.

## Goals / Non-Goals

**Goals:** ajustar meses sueltos, pasados o futuros. **Non-Goals:** topes por categoría o guardar un historial del tope por defecto.

## Decisions

- **Tabla `month_limits` (mes, monto)** sólo con los meses ajustados. El tope de un mes es el suyo o, si no tiene, el por defecto.
- **Un solo formulario** que pregunta a qué meses se aplica. Desde un mes parte en ese mes, por ser el cambio de menor alcance.

## Risks / Trade-offs

- [Cambiar el tope por defecto también cambia la referencia de meses pasados sin ajuste] → El formulario lo dice.
