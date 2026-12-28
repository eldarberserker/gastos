# Design

## Context

Los montos por mes ya existen en `installments` y los pagos de cuentas llevan `bill_month`. La CSP prohíbe estilos y scripts en línea, y el proyecto no usa dependencias. Motivación en proposal.md.

## Goals / Non-Goals

**Goals:** una sola consulta para total, cuenta y categoría; gráfico legible en un teléfono de 375 px.

**Non-Goals:** rangos distintos de 12 meses, exportar datos, comparar varias cuentas en un gráfico.

## Decisions

- **Mes de una cuenta: `bill_month`, no el mes facturado.** Interesa cuánto costó la luz de diciembre, aunque la tarjeta la cobre en enero. Total y categorías usan el mes facturado, igual que la vista Mes. Alternativa descartada: una regla única, que desplazaría consumos según el medio de pago.
- **Mes sin filas = `null`, no cero.** Permite mostrar «Sin registro» y dejarlo fuera del promedio.
- **El servidor decide el período**, con su fecha, y calcula el promedio, para que gráfico, cifras y tabla coincidan.
- **Columnas en HTML y CSS**, una por mes, en un solo color. Se descartó una librería de gráficos por la CSP y por no sumar dependencias. Los altos se asignan desde JavaScript, permitido por la CSP.
- **La selección vive en la URL** (`#resumen/cuenta-3`), para enlazarla desde otras vistas y poder volver atrás.
- **El historial se guarda como pagos al contado**, con fecha en el día de vencimiento, en una transacción. No cambia el mes de inicio de la cuenta, para no crear pendientes antiguos.

## Risks / Trade-offs

- [El historial cargado aumenta el gasto total de esos meses] → Es gasto real; el formulario lo advierte.
- [Una misma cuenta puede diferir entre su evolución y su categoría si se pagó con tarjeta] → Cada vista indica qué mes usa.
