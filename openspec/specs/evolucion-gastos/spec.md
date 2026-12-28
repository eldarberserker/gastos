# evolucion-gastos Specification

## Purpose

Muestra cómo cambia el gasto en los últimos 12 meses, en total y por cuenta o categoría, para detectar alzas.

## Requirements

### Requirement: Resumen de 12 meses
El sistema SHALL mostrar el gasto de cada uno de los últimos 12 meses, incluido el actual, con el total, el promedio y el mes más alto.

#### Scenario: Vista general
- **WHEN** se abre Resumen sin elegir nada
- **THEN** se ve el gasto total de los 12 meses, por mes de facturación

#### Scenario: Sin datos
- **WHEN** no hay gastos en el período
- **THEN** se explica que aún no hay datos en lugar de un gráfico vacío

### Requirement: Evolución de una cuenta
El sistema SHALL mostrar, al elegir una cuenta, lo pagado por ella en cada uno de los últimos 12 meses, según el mes que cubre el pago.

#### Scenario: Cuenta de la luz
- **WHEN** se elige la cuenta de la luz
- **THEN** se ve su monto de cada mes

#### Scenario: Pagada con tarjeta tras el cierre
- **WHEN** la luz de diciembre se paga con una tarjeta que la factura en enero
- **THEN** su monto aparece en diciembre

### Requirement: Evolución de una categoría
El sistema SHALL mostrar, al elegir una categoría, la suma de sus gastos en cada mes.

#### Scenario: Supermercado
- **WHEN** se elige Supermercado
- **THEN** se ve la suma de cada mes

### Requirement: Meses sin registro
El sistema SHALL distinguir un mes sin registro de un gasto y MUST NOT contarlo en el promedio.

#### Scenario: Historial parcial
- **WHEN** una cuenta tiene pagos en 3 de los 12 meses
- **THEN** el promedio considera sólo esos 3

### Requirement: Promedio sin el mes en curso
El sistema SHALL excluir el mes actual del promedio, porque puede estar incompleto.

#### Scenario: Mes recién iniciado
- **WHEN** es día 2 del mes
- **THEN** el promedio no baja por el mes actual

### Requirement: Tope en la vista general
El sistema SHALL mostrar como referencia el tope de cada mes, sólo en el gasto total.

#### Scenario: Con tope definido
- **WHEN** hay tope y se ve el total
- **THEN** aparece una línea a la altura del tope de cada mes, con el monto del mes actual

#### Scenario: Un mes con tope propio
- **WHEN** un mes tiene un tope distinto
- **THEN** la línea cambia de altura en ese mes, y el valor se ve al tocarlo y en la tabla

### Requirement: Valores accesibles
El sistema SHALL entregar cada valor del gráfico también al tocarlo, con teclado y en una tabla.

#### Scenario: Ver como tabla
- **WHEN** se abre la tabla
- **THEN** se ven los 12 meses con su monto o «Sin registro»

### Requirement: Carga de meses anteriores
El sistema SHALL permitir registrar de una vez los montos de una cuenta en meses anteriores sin pago, y guardar todos o ninguno.

#### Scenario: Completar historial
- **WHEN** se escriben los montos de la luz de 5 meses anteriores
- **THEN** quedan como pagos al contado de esos meses y aparecen en el gráfico

#### Scenario: Mes ya pagado
- **WHEN** uno de los meses ya tiene pago
- **THEN** se rechaza todo y no cambia nada

#### Scenario: Mes actual o futuro
- **WHEN** se intenta cargar el mes actual
- **THEN** se rechaza
