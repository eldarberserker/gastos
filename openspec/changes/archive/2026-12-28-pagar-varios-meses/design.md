# Design

## Context

Un pago es un gasto con `bill_id` y `bill_month`, único por mes. La carga de historial ya inserta varios en una transacción.

## Goals / Non-Goals

**Goals:** reutilizar el modelo actual. **Non-Goals:** agrupar los pagos para editarlos o borrarlos juntos.

## Decisions

- **Un gasto por mes cubierto**, no uno que abarque varios: así pendientes, evolución y edición siguen funcionando sin casos especiales.
- **El servidor entrega y valida los meses pagables** con la misma función, para que el formulario no ofrezca meses que luego rechaza.

## Risks / Trade-offs

- [Un pago directo se reparte y no se ve completo el día que salió la plata] → El formulario lo explica antes de guardar.
