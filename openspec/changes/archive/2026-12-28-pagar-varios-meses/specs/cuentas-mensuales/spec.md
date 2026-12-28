# Spec Delta

## ADDED Requirements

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
