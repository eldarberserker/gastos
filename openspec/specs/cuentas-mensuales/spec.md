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

### Requirement: Pago de varios meses
El sistema SHALL permitir pagar de una vez varios meses pendientes de una cuenta, hasta 12 meses por adelantado, y guardar todos o ninguno.

#### Scenario: Seis meses juntos
- **WHEN** se pagan $30.000 por enero a junio de una cuenta mensual
- **THEN** esos 6 meses quedan pagados con $5.000 cada uno y dejan de estar pendientes

#### Scenario: Un mes ya pagado
- **WHEN** uno de los meses elegidos ya tiene pago o no le toca cobro
- **THEN** se rechaza todo y no cambia nada

### Requirement: Mes en que cuenta un pago de varios meses
El sistema SHALL contar cada parte en el mes que cubre si el pago es directo, y todas en el mes que factura la tarjeta si se paga con ella.

#### Scenario: Pago directo
- **WHEN** se pagan con transferencia enero, febrero y marzo
- **THEN** cada mes suma su propia parte

#### Scenario: Pago con tarjeta
- **WHEN** se pagan los mismos meses con una tarjeta que factura la compra en enero
- **THEN** enero suma las tres partes, por pagar, y febrero y marzo no quedan pendientes
