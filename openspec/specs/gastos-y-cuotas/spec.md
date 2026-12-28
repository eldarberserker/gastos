# gastos-y-cuotas Specification

## Purpose

Registra gastos con fecha, detalle y monto, y sigue el avance de las compras en cuotas.

## Requirements

### Requirement: Registro de un gasto
El sistema SHALL exigir fecha válida, detalle, categoría y monto entero mayor que cero.

#### Scenario: Monto inválido
- **WHEN** se guarda un gasto con monto cero
- **THEN** se rechaza y no se guarda nada

### Requirement: Gasto al contado
El sistema SHALL contar un gasto sin tarjeta y sin cuotas en el mes de su fecha y darlo por pagado.

#### Scenario: Pago con débito
- **WHEN** se anota un gasto al contado del 10 de diciembre
- **THEN** cuenta en diciembre como pagado

### Requirement: Reparto en cuotas
El sistema SHALL repartir una compra desde su mes de facturación, de 1 a 72 cuotas, sin perder pesos.

#### Scenario: División inexacta
- **WHEN** se reparten $100.000 en 3 cuotas
- **THEN** las cuotas son $33.334, $33.333 y $33.333

### Requirement: Avance de cuotas
El sistema SHALL mostrar cuántas cuotas van pagadas y cuánto falta, y permitir marcar cada una.

#### Scenario: Compra antigua
- **WHEN** se anota una compra de 12 cuotas con 5 ya pagadas
- **THEN** se muestra 5 de 12 y el monto restante
