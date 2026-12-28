# Design

## Context

Los colores estaban en variables propias con dos bloques, uno por `prefers-color-scheme`. La CSP no permite scripts en línea. Motivación en proposal.md.

## Goals / Non-Goals

**Goals:** una sola definición de cada token por tema; sin destello del tema equivocado al cargar.

**Non-Goals:** más paletas o colores configurables.

## Decisions

- **`data-theme` lo pone un script propio en `<head>`** (`public/tema.js`), antes de pintar. Así los tokens oscuros se definen una vez; duplicarlos en una media query arriesgaba diferencias.
- **Tintes con `color-mix()` entre tokens**, para no introducir otros hex.
- **Ámbar y demás semánticos sólo en íconos, fondos y barras.** `--semantic-warn` da 4,4:1 sobre blanco, bajo el mínimo para texto.
- **Bordes de campos con `--text-muted`**: `--border-subtle` da 1,4:1 y no distingue un control.

## Risks / Trade-offs

- [El manifiesto PWA no admite variables CSS] → Lleva el valor de `--bg-canvas` claro; es la única excepción, junto con el ícono PNG.
