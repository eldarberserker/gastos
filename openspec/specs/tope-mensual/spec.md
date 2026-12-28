# tope-mensual Specification

## Purpose

Avisa antes de que el gasto del mes supere el máximo que el usuario definió.

## Requirements

### Requirement: Un tope para todos los meses
El sistema SHALL permitir definir, cambiar y quitar un único tope mensual.

#### Scenario: Quitar tope
- **WHEN** se quita el tope
- **THEN** dejan de mostrarse avisos

### Requirement: Niveles de aviso
El sistema SHALL comparar con el tope lo gastado más las cuentas por llegar, avisar desde el 80% e indicar por cuánto se supera.

#### Scenario: Cerca
- **WHEN** lo proyectado llega al 80% del tope
- **THEN** se muestra que está cerca y cuánto queda

### Requirement: Aviso al anotar
El sistema SHALL mostrar, antes de guardar un gasto, cómo quedaría el mes en que entra.

#### Scenario: Se pasa
- **WHEN** el gasto llevaría enero sobre el tope
- **THEN** se muestra por cuánto se pasa enero
