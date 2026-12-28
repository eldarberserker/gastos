// Datos inventados en memoria, sólo para mirar la app en este computador. No toca tu base.
process.env.TZ ||= 'America/Santiago';
import { abrirDb } from '../src/db.js';
import { crearApp } from '../src/app.js';
import { fechaEnMes, hoyLocal, mesDe, sumarMeses } from '../public/periodos.js';

const CLAVE = 'demo-gastos-local';
const { server, auth, store: s } = crearApp(abrirDb(':memory:'));
await auth.fijarClave(CLAVE);

const mes = mesDe(hoyLocal());
const f = (atras, dia) => fechaEnMes(sumarMeses(mes, -atras), dia);
const cat = Object.fromEntries(s.categorias().map((c) => [c.name, c.id]));
const visa = s.crearTarjeta({ name: 'Visa Signature', closing_day: 25, due_day: 10 });
const master = s.crearTarjeta({ name: 'Master Card Black', closing_day: 18, due_day: 5 });
const inicio = sumarMeses(mes, -1);
const cuenta = (name, c, due_day, estimate) => s.crearCuenta({ name, category_id: cat[c], due_day, estimate, start_month: inicio });
// Montos inventados de los 11 meses anteriores, del más antiguo al más reciente.
const historial = (id, montos) => s.cargarHistorial(id, { months: Object.fromEntries(montos.flatMap((v, i) => (v ? [[sumarMeses(mes, i - 11), v]] : []))) });
const luz = cuenta('Luz casa', 'Luz', 12, 48000);
const net = cuenta('Internet hogar', 'Internet', 5, 24990);
const gas = cuenta('Gas', 'Gas', 20, 31000);
cuenta('Agua', 'Agua', 22, 19500);
cuenta('Plan celular', 'Teléfono móvil', 28, 15990);
cuenta('Autopista Central', 'Autopista', 30, 27000);
historial(luz, [38200, 36900, 39400, 43100, 51800, 62300, 66900, 61200, 52700, 47900, 45300]);
historial(net, Array(11).fill(24990));
historial(gas, [null, null, null, 28400, 47600, 71200, 78900, 66300, 41800, 29700, null]);
const g = (date, detail, amount, c, extra = {}) => s.guardarGasto(null, { date, detail, amount, category_id: cat[c], ...extra });
g(f(5, 10), 'Refrigerador', 599990, 'Compras', { card_id: visa, installments: 12, paid_count: 5 });
g(f(2, 21), 'Notebook', 849990, 'Compras', { card_id: master, installments: 6, paid_count: 1 });
g(f(1, 28), 'Zapatillas', 64990, 'Compras', { card_id: visa, installments: 3 });
g(f(0, 6), 'Supermercado quincena', 87450, 'Supermercado', { card_id: visa });
g(f(0, 14), 'Feria', 18500, 'Supermercado');
g(f(0, 26), 'Cena fin de mes', 42800, 'Otros', { card_id: visa });
g(f(0, 11), 'Luz casa', 46730, 'Luz', { bill_id: luz, bill_month: mes });
g(f(0, 5), 'Internet hogar', 24990, 'Internet', { bill_id: net, bill_month: mes, card_id: master });
s.crearCredito({ name: 'Crédito auto', category_id: cat.Otros, total: 24, paid_count: 9, amount: 98000, last_amount: 97950, next_due: fechaEnMes(sumarMeses(mes, 1), 3) });
s.fijarTope({ amount: 550000 });
s.fijarSaldo({ amount: 640000 });
s.guardarIngreso(null, { date: hoyLocal(), detail: 'Sueldo', amount: 900000, included: true });
s.fijarTope({ amount: 700000, month: sumarMeses(mes, -3) });

server.listen(4100, '127.0.0.1', () => console.log(`Demo en http://localhost:4100  contraseña: ${CLAVE}`));
