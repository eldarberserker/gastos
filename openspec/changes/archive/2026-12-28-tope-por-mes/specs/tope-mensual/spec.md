# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Un tope para todos los meses`
- TO: `### Requirement: Tope por defecto`

## MODIFIED Requirements

### Requirement: Tope por defecto
El sistema SHALL permitir definir, cambiar y quitar un tope por defecto, que rige en todos los meses sin ajuste propio.

#### Scenario: Quitar tope
- **WHEN** se quita el tope por defecto
- **THEN** dejan de mostrarse avisos en los meses sin ajuste propio

## ADDED Requirements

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
