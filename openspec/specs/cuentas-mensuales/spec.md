# cuentas-mensuales Specification

## Purpose

Lleva las cuentas que se repiten cada mes, por categoría, y muestra cuáles faltan por pagar.

## Requirements

### Requirement: Cuentas por categoría
El sistema SHALL permitir cuentas con nombre, categoría, y opcionalmente día de vencimiento y monto aproximado.

#### Scenario: Categorías iniciales
- **WHEN** se usa la app por primera vez
- **THEN** existen Luz, Internet, Gas, Agua, Teléfono móvil, Autopista y Tag

### Requirement: Pendiente hasta pagar
El sistema SHALL mostrar cada cuenta activa como pendiente en cada mes hasta registrar su pago, y aceptar un solo pago por mes.

#### Scenario: Pago duplicado
- **WHEN** se paga de nuevo una cuenta ya pagada ese mes
- **THEN** se rechaza

### Requirement: Mes del pago
El sistema SHALL contar un pago directo en el mes que cubre, y uno con tarjeta en el mes que factura la tarjeta.

#### Scenario: Pago atrasado
- **WHEN** se paga con débito el 2 de enero la cuenta de diciembre
- **THEN** el gasto cuenta en diciembre
