# acceso Specification

## Purpose

Protege los datos financieros cuando la app se publica en internet.

## Requirements

### Requirement: Sesión obligatoria
El sistema MUST rechazar toda consulta de datos sin una sesión válida.

#### Scenario: Sin sesión
- **WHEN** se piden datos sin haber entrado
- **THEN** se responde 401 sin entregar datos

### Requirement: Límite de intentos
El sistema MUST bloquear por 15 minutos una dirección tras 5 contraseñas incorrectas.

#### Scenario: Sexto intento
- **WHEN** se hace un sexto intento desde la misma dirección
- **THEN** se rechaza aunque la contraseña sea correcta

### Requirement: Contraseña desde el servidor
El sistema SHALL permitir crear o cambiar la contraseña sólo desde el servidor, y cerrar entonces todas las sesiones.

#### Scenario: Cambio de contraseña
- **WHEN** se cambia la contraseña
- **THEN** las sesiones abiertas dejan de servir
