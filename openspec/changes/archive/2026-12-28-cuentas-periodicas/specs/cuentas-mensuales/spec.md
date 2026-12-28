# Spec Delta

## MODIFIED Requirements

### Requirement: Pendiente hasta pagar
El sistema SHALL mostrar cada cuenta activa como pendiente en cada mes que le toca cobro hasta registrar su pago, y aceptar un solo pago por mes.

#### Scenario: Pago duplicado
- **WHEN** se paga de nuevo una cuenta ya pagada ese mes
- **THEN** se rechaza

#### Scenario: Cuenta anual
- **WHEN** una cuenta se cobra cada 12 meses desde enero de 2027
- **THEN** aparece pendiente en enero de 2027 y no en febrero

## ADDED Requirements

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
