# Gastos

Control personal de gastos mensuales, tarjetas de crédito, cuotas y cuentas. Node 22.13 o superior y SQLite; sin dependencias que instalar.

## Usarla en este computador

```bash
npm run clave    # crea la contraseña (una vez)
npm start        # http://127.0.0.1:4080
```

`npm run demo` abre en el puerto 4100 una copia con datos inventados que no toca tu base. `npm test` corre las pruebas.

## Reglas de cálculo

- **Tarjeta:** lo comprado hasta el día de facturación, inclusive, cuenta en ese mes. Desde el día siguiente, en el próximo.
- **Cuotas:** la primera cae en el mes facturado y el resto en los siguientes. Si la división no es exacta, los pesos sobrantes van en las primeras.
- **Meses cortos:** un cierre el día 31 pasa al último día del mes.
- **Fecha corrida por el banco:** Tarjetas → «Cambiar fecha de un mes». Sus compras se reubican solas.
- **Cambio del día habitual:** rige desde el mes actual; los anteriores no se mueven.
- **Efectivo o débito:** cuenta en el mes de la fecha y queda pagado.
- **Cuentas mensuales:** pagadas directo cuentan en el mes que cubren, aunque pagues unos días después. Pagadas con tarjeta, en el mes que factura la tarjeta.
- **Cuentas no mensuales:** pueden cobrarse cada 2, 3, 6 o 12 meses y vencer meses después del cobro. Sólo aparecen pendientes en los meses que les toca.
- **Créditos:** cada cuota cuenta en el mes en que vence. Las pagadas antes de registrar el crédito cuentan en el avance, no en el gasto.
- **Pago de varios meses:** pagado directo, cada parte cuenta en el mes que cubre; con tarjeta, todo cuenta en el mes que la factura.
- **Tope mensual:** hay uno por defecto y cada mes puede tener el suyo. Cambiar el por defecto también rige en los meses pasados sin ajuste. Se compara con lo gastado más las cuentas por llegar. Avisa desde el 80%. Al anotar una compra en cuotas, el aviso revisa el mes de la primera; los siguientes se ven en «Próximos meses».
- **Dinero disponible:** parte del saldo que anotas, suma los ingresos y resta los pagos según la fecha en que se hicieron. Una compra con tarjeta resta al pagar la tarjeta. Lo que pasa al próximo mes descuenta lo que falta pagar, con cuentas estimadas y atrasos. Si corriges el saldo, los meses anteriores no cambian.
- **Resumen de 12 meses:** el total y las categorías usan el mes facturado; una cuenta usa el mes que cubre cada pago. El promedio omite el mes en curso y los meses sin registro.

## Colores

La paleta Obsidian & Sage está en los primeros bloques de `public/styles.css`; el resto usa sólo `var(--...)` y una prueba lo revisa. El tema se elige en Ajustes y se recuerda en cada equipo. `public/manifest.webmanifest` repite el color de fondo porque ese formato no admite variables.

## Desarrollo con OpenSpec

Las reglas de la app están en `openspec/specs/` y cada cambio se propone en `openspec/changes/`. Requiere el comando `openspec` (`npm install -g @fission-ai/openspec`).

Skills disponibles en Claude Code y en GitHub Copilot para VS Code: `/openspec-explore`, `/openspec-propose`, `/openspec-apply-change`, `/openspec-update-change`, `/openspec-sync-specs` y `/openspec-archive-change`.

```bash
openspec list                      # cambios en curso
openspec validate --all --strict   # revisa specs y cambios
```

## Publicarla en tu servidor

Necesitas Node 22.13 o superior, un subdominio con HTTPS y un proxy como Apache o nginx.

1. Copia el proyecto al servidor, sin `data/` ni `respaldos/`. Crea ahí esas dos carpetas, con acceso sólo para el usuario que ejecuta la app.
2. Crea la contraseña: `npm run clave`.
3. Crea un servicio que ejecute `node server.js` desde la carpeta del proyecto y arranque con el sistema, con `DETRAS_DE_PROXY=1`. En systemd, `ExecStart` necesita la ruta completa de Node.
4. Configura el proxy del subdominio hacia `http://127.0.0.1:4080/`. Debe permitir `PUT` y `DELETE`, y enviar la IP del visitante en `X-Forwarded-For`; Apache lo hace solo con `mod_proxy_http`.
5. Programa `npm run respaldo` una vez al día.

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `4080` | Puerto local |
| `HOST` | `127.0.0.1` | Dirección donde escucha |
| `DB_PATH` | `./data/gastos.db` | Base de datos |
| `RESPALDOS` | `./respaldos` | Carpeta de respaldos |
| `TZ` | `America/Santiago` | Zona horaria |
| `DETRAS_DE_PROXY` | sin activar | `1` cuando hay un proxy con HTTPS delante |

Guarda la configuración de tu servidor en `deploy/`: git ignora esa carpeta.

La app sólo escucha en `127.0.0.1`: se llega a ella por el proxy. `DETRAS_DE_PROXY=1` marca la cookie como segura (exige HTTPS) y usa la IP real para limitar intentos de ingreso. No lo actives sin un proxy delante.

**Android:** abre el sitio en Chrome → menú → «Instalar app». Requiere HTTPS y conexión al servidor.

## Respaldos

`npm run respaldo` crea una copia en `respaldos/` y conserva las últimas 30. Prográmalo a diario y guarda copias en otro equipo: contienen tus datos sin cifrar. Para restaurar, detén la app, borra `data/gastos.db-wal` y `data/gastos.db-shm`, y reemplaza `data/gastos.db` por la copia.

## Variables

| Variable | Por defecto |
|---|---|
| `PORT` / `HOST` | `4080` / `127.0.0.1` |
| `DB_PATH` | `./data/gastos.db` |
| `RESPALDOS` | `./respaldos` |
| `TZ` | `America/Santiago` |
| `DETRAS_DE_PROXY` | sin activar |
