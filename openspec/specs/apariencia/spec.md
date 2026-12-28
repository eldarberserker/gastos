# apariencia Specification

## Purpose

Define los colores, los temas y la forma de presentar montos y estados, para que la app sea coherente y legible en ambos modos.

## Requirements

### Requirement: Paleta Obsidian & Sage
El sistema MUST usar sólo los colores de la paleta Obsidian & Sage, o mezclas entre ellos, y MUST NOT mostrar azules en botones, enlaces, foco, gráficos ni estados activos.

#### Scenario: Foco con teclado
- **WHEN** se recorre la app con el teclado
- **THEN** el borde de foco usa el color de acento de la paleta

### Requirement: Tema elegido por el usuario
El sistema SHALL ofrecer tema claro, oscuro o según el sistema, y recordar la elección en ese equipo.

#### Scenario: Sin preferencia guardada
- **WHEN** el usuario no ha elegido tema y su sistema está en modo oscuro
- **THEN** la app se ve oscura

#### Scenario: Con preferencia guardada
- **WHEN** el usuario eligió claro y su sistema está en modo oscuro
- **THEN** la app se ve clara desde que carga

### Requirement: Cifras alineadas
El sistema SHALL mostrar montos, porcentajes y tablas numéricas con dígitos de ancho uniforme.

#### Scenario: Lista de montos
- **WHEN** se muestra una lista de montos
- **THEN** sus dígitos quedan alineados en columna

### Requirement: Significado sin depender del color
El sistema MUST acompañar con un signo o ícono todo color que indique gasto o estado.

#### Scenario: Movimiento
- **WHEN** se muestra un gasto en Movimientos
- **THEN** su monto lleva el signo «-»

#### Scenario: Estado de una cuenta
- **WHEN** una cuenta está pagada, pendiente o atrasada
- **THEN** su estado se lee en texto y lleva un ícono distinto

### Requirement: Contraste legible
El sistema MUST mantener un contraste de al menos 4,5:1 en los textos, en ambos temas.

#### Scenario: Aviso de advertencia
- **WHEN** se muestra un aviso cerca del tope en modo claro
- **THEN** el texto usa el color primario y la advertencia se indica con ícono y fondo
