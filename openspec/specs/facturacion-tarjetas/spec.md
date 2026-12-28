# facturacion-tarjetas Specification

## Purpose

Asigna cada compra con tarjeta al mes que corresponde según la fecha de facturación, para saber cuánto se debe cada mes.

## Requirements

### Requirement: Tarjetas sin datos sensibles
El sistema SHALL identificar cada tarjeta sólo por un nombre único elegido por el usuario, con día de facturación y día de pago opcional, y MUST NOT pedir su número.

#### Scenario: Nombre repetido
- **WHEN** se agrega una tarjeta con un nombre ya usado
- **THEN** se rechaza y se explica el motivo

### Requirement: Mes según facturación
El sistema SHALL contar en el mes las compras hechas hasta el día de facturación, inclusive, y en el mes siguiente las posteriores.

#### Scenario: Compra el día de facturación
- **WHEN** la tarjeta factura el 25 y se compra el 25 de diciembre
- **THEN** el gasto cuenta en diciembre

#### Scenario: Compra posterior
- **WHEN** la tarjeta factura el 25 y se compra el 26 de diciembre
- **THEN** el gasto cuenta en enero

#### Scenario: Mes corto
- **WHEN** la tarjeta factura el 31 y el mes es febrero
- **THEN** el cierre es el último día de febrero

### Requirement: Fecha especial de un mes
El sistema SHALL permitir otro día de facturación para un mes puntual y reubicar las compras afectadas.

#### Scenario: El banco corre la fecha
- **WHEN** se cambia el cierre de diciembre del 25 al 28
- **THEN** una compra del 27 de diciembre pasa a contar en diciembre

### Requirement: Cambio del día habitual
El sistema SHALL aplicar un nuevo día de facturación desde el mes actual y conservar el de los meses anteriores.

#### Scenario: Historial intacto
- **WHEN** se cambia el día habitual en diciembre
- **THEN** las compras de octubre siguen en su mes

### Requirement: Pago del mes de una tarjeta
El sistema SHALL permitir marcar como pagado, y deshacer, todo lo facturado por una tarjeta en un mes.

#### Scenario: Marcar pagada
- **WHEN** se marca pagada una tarjeta en diciembre
- **THEN** todas sus cuotas de diciembre quedan pagadas
