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
El sistema SHALL mostrar cada cuenta activa como pendiente en cada mes que le toca cobro hasta registrar su pago, y aceptar un solo pago por mes.

#### Scenario: Pago duplicado
- **WHEN** se paga de nuevo una cuenta ya pagada ese mes
- **THEN** se rechaza

#### Scenario: Cuenta anual
- **WHEN** una cuenta se cobra cada 12 meses desde enero de 2027
- **THEN** aparece pendiente en enero de 2027 y no en febrero

### Requirement: Mes del pago
El sistema SHALL contar un pago directo en el mes que cubre, y uno con tarjeta en el mes que factura la tarjeta.

#### Scenario: Pago atrasado
- **WHEN** se paga con débito el 2 de enero la cuenta de diciembre
- **THEN** el gasto cuenta en diciembre

### Requirement: Plazo posterior al cobro
El sistema SHALL permitir que una cuenta venza hasta 11 meses después del mes en que se cobra, y MUST NOT mostrarla atrasada antes.

#### Scenario: Cobro en enero con plazo a marzo
- **WHEN** una cuenta se cobra en enero, vence el día 31 dos meses después, y hoy es febrero
- **THEN** aparece pendiente con vencimiento el 31 de marzo

### Requirement: Tarjeta habitual
El sistema SHALL permitir asociar una cuenta a una tarjeta y proponerla al registrar cada pago, sin impedir usar otro medio.

#### Scenario: Suscripción
- **WHEN** se paga una suscripción asociada a una tarjeta
- **THEN** el formulario trae esa tarjeta elegida
