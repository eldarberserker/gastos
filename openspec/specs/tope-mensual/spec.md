# tope-mensual Specification

## Purpose

Avisa antes de que el gasto del mes supere el máximo que el usuario definió.

## Requirements

### Requirement: Tope por defecto
El sistema SHALL permitir definir, cambiar y quitar un tope por defecto, que rige en todos los meses sin ajuste propio.

#### Scenario: Quitar tope
- **WHEN** se quita el tope por defecto
- **THEN** dejan de mostrarse avisos en los meses sin ajuste propio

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

### Requirement: Tope de un mes
El sistema SHALL permitir ajustar el tope de un mes sin cambiar los demás, indicar que es propio de ese mes y volver al por defecto.

#### Scenario: Ajustar un mes
- **WHEN** el tope por defecto es $500.000 y se fija $800.000 sólo para marzo
- **THEN** marzo usa $800.000 y los demás meses siguen en $500.000

#### Scenario: Cambia el tope por defecto
- **WHEN** se cambia el tope por defecto
- **THEN** los meses con ajuste propio lo conservan

#### Scenario: Volver al tope por defecto
- **WHEN** se quita el ajuste de marzo
- **THEN** marzo vuelve a usar el tope por defecto

### Requirement: Elegir el mes
El sistema SHALL permitir elegir en el mismo formulario el mes que se ajusta, y listar en Ajustes el tope por defecto y los meses con tope propio.

#### Scenario: Desde otro mes
- **WHEN** se mira enero y se elige diciembre en el formulario
- **THEN** se ajusta diciembre y enero no cambia
