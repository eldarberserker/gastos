# dinero-disponible Specification

## Purpose

Muestra con cuánto dinero se cuenta, cuánto falta pagar y cuánto pasa al mes siguiente.

## Requirements

### Requirement: Saldo de la cuenta
El sistema SHALL permitir anotar el saldo actual y, desde ahí, sumar los ingresos y restar los pagos según su fecha. Una compra con tarjeta MUST restar al pagar la tarjeta, no al comprar.

#### Scenario: Compra con tarjeta
- **WHEN** se compra con tarjeta y después se paga la tarjeta
- **THEN** el saldo baja una vez, el día en que se paga la tarjeta

#### Scenario: Corregir el saldo
- **WHEN** el saldo real no coincide y se corrige
- **THEN** rige el nuevo desde hoy, los meses anteriores no cambian y la diferencia se muestra como ajuste

### Requirement: Ingresos
El sistema SHALL permitir anotar, editar y eliminar ingresos con fecha, detalle y monto, sin que cuenten como gasto ni cambien el tope.

#### Scenario: Ingreso ya incluido en el saldo
- **WHEN** el ingreso es del mismo día en que se anotó el saldo y se indica que ya estaba incluido
- **THEN** queda registrado y el saldo no cambia

### Requirement: Traspaso al próximo mes
El sistema SHALL mostrar en el mes actual lo disponible menos lo que falta pagar, incluidas las cuentas estimadas y lo atrasado, como lo que pasa al próximo mes.

#### Scenario: Luz por llegar
- **WHEN** hay $500.000 disponibles y sólo falta la luz, estimada en $40.000
- **THEN** pasan $460.000 al próximo mes

#### Scenario: Lo usado con tarjeta
- **WHEN** ya hay compras que se facturan el próximo mes
- **THEN** se muestra cuánto está comprometido y cuánto quedaría sin contar el próximo sueldo

### Requirement: Otros meses
El sistema SHALL mostrar en un mes pasado con cuánto empezó, qué entró, qué se pagó y cuánto pasó al siguiente, y en uno futuro la misma cuenta estimada, hasta 12 meses.

#### Scenario: Mes anterior al primer saldo
- **WHEN** el mes es anterior al primer saldo anotado
- **THEN** no se muestra una cifra
