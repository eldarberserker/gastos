# Spec Delta

## MODIFIED Requirements

### Requirement: Tope en la vista general
El sistema SHALL mostrar como referencia el tope de cada mes, sólo en el gasto total.

#### Scenario: Con tope definido
- **WHEN** hay tope y se ve el total
- **THEN** aparece una línea a la altura del tope de cada mes, con el monto del mes actual

#### Scenario: Un mes con tope propio
- **WHEN** un mes tiene un tope distinto
- **THEN** la línea cambia de altura en ese mes, y el valor se ve al tocarlo y en la tabla
