# creditos Specification

## Purpose

Sigue los créditos en cuotas fijas: cuántas van pagadas, cuándo vence la próxima, cuánto falta y cuánto pesa cada una en su mes.

## Requirements

### Requirement: Registro de un crédito
El sistema SHALL registrar un crédito con nombre, categoría, cuotas totales, cuotas ya pagadas, valor de la cuota, próximo vencimiento y, si es distinta, el valor de la última.

#### Scenario: Crédito en curso
- **WHEN** se agrega un crédito de 24 cuotas con 10 pagadas y la próxima el 15 de febrero de 2027
- **THEN** se crean las cuotas 11 a 24, de febrero de 2027 a marzo de 2028

#### Scenario: Última cuota distinta
- **WHEN** la última cuota tiene otro valor
- **THEN** sólo esa cuota usa ese valor

### Requirement: Pagos previos fuera del gasto
El sistema MUST contar en el avance las cuotas pagadas antes de registrar el crédito, y MUST NOT sumarlas al gasto de ningún mes.

#### Scenario: Avance inicial
- **WHEN** se registra un crédito con 10 de 24 cuotas pagadas
- **THEN** se muestra 10 de 24 y ningún mes anterior cambia

### Requirement: Cuota en su mes
El sistema SHALL contar cada cuota en el mes en que vence, por pagar hasta que se marque, y mostrarla atrasada si pasa su fecha.

#### Scenario: Marcar pagada
- **WHEN** se marca pagada la cuota 11
- **THEN** el avance sube a 11 de 24 y baja lo que falta

### Requirement: Corregir un crédito
El sistema SHALL permitir cambiar nombre, categoría, valores y próximo vencimiento, afectando sólo a las cuotas sin pagar.

#### Scenario: Cambia el vencimiento
- **WHEN** se cambia el próximo vencimiento
- **THEN** las cuotas sin pagar se reubican desde esa fecha y las pagadas no se mueven
