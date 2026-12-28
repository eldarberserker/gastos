import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirDb } from '../src/db.js';
import { crearApp } from '../src/app.js';
import { crearStore } from '../src/store.js';
import { fechaVencimiento, mesFacturacion, periodo, repartir, sumarMeses, esFecha, nivelTope, tocaCobro } from '../public/periodos.js';

const HOY = '2026-12-28';
const nuevo = (hoy = HOY) => {
  const s = crearStore(abrirDb(':memory:'), () => hoy);
  const cat = Object.fromEntries(s.categorias().map((c) => [c.name, c.id]));
  const card = s.crearTarjeta({ name: 'Visa Signature', closing_day: 25, due_day: 10 });
  const gasto = (d) => s.guardarGasto(null, { date: HOY, detail: 'x', amount: 1000, category_id: cat.Otros, ...d });
  return { s, cat, card, gasto };
};

test('el día de facturación entra en el mes y el siguiente pasa al próximo', () => {
  const t = { closing_day: 25 };
  assert.equal(mesFacturacion('2026-12-25', t), '2026-12');
  assert.equal(mesFacturacion('2026-12-26', t), '2027-01');
  assert.deepEqual(periodo(t, '2027-01'), { desde: '2026-12-26', hasta: '2027-01-25' });
});

test('cierre 31 en meses cortos y bisiestos', () => {
  const t = { closing_day: 31 };
  assert.equal(mesFacturacion('2027-02-28', t), '2027-02');
  assert.deepEqual(periodo(t, '2027-02'), { desde: '2027-02-01', hasta: '2027-02-28' });
  assert.equal(periodo({ closing_day: 30 }, '2028-02').hasta, '2028-02-29');
  assert.equal(mesFacturacion('2027-01-31', { closing_day: 30 }), '2027-02');
});

test('vencimiento, suma de meses, fechas y reparto', () => {
  assert.equal(fechaVencimiento({ closing_day: 25, due_day: 10 }, '2026-12'), '2027-01-10');
  assert.equal(fechaVencimiento({ closing_day: 5, due_day: 20 }, '2026-12'), '2026-12-20');
  assert.equal(sumarMeses('2026-01', -1), '2025-12');
  assert.equal(esFecha('2026-02-30'), false);
  assert.deepEqual(repartir(100, 3), [34, 33, 33]);
});

test('una compra en cuotas se reparte desde el mes facturado', () => {
  const { s, card, gasto } = nuevo();
  gasto({ date: '2026-12-26', amount: 100000, card_id: card, installments: 3, paid_count: 1 });
  assert.equal(s.resumen('2026-12').totals.spent, 0);
  assert.deepEqual(['2027-01', '2027-02', '2027-03', '2027-04'].map((m) => s.resumen(m).totals.spent), [33334, 33333, 33333, 0]);
  const [c] = s.compras();
  assert.equal(c.paid_count, 1);
  assert.equal(c.remaining, 66666);
});

test('contado queda pagado; tarjeta queda por pagar hasta pagar el estado', () => {
  const { s, card, gasto } = nuevo();
  gasto({ date: '2026-12-10', amount: 5000 });
  gasto({ date: '2026-12-10', amount: 7000, card_id: card });
  assert.deepEqual(s.resumen('2026-12').totals, { spent: 12000, paid: 5000, unpaid: 7000, bills_estimate: 0 });
  s.pagarTarjeta(card, { month: '2026-12', paid: true });
  assert.equal(s.resumen('2026-12').totals.unpaid, 0);
});

test('editar conserva cuotas pagadas, y pasar de contado a tarjeta no', () => {
  const { s, cat, card, gasto } = nuevo();
  const id = gasto({ amount: 6000, card_id: card, installments: 3, paid_count: 2 });
  const base = { date: HOY, detail: 'y', category_id: cat.Otros, card_id: card };
  s.guardarGasto(id, { ...base, amount: 9000, installments: 3 });
  assert.equal(s.compras()[0].paid_count, 2);
  const id2 = gasto({ date: '2026-12-01' });
  s.guardarGasto(id2, { ...base, date: '2026-12-01', amount: 1000 });
  assert.equal(s.resumen('2026-12').totals.unpaid, 1000);
});

test('cambiar el día de facturación no reescribe meses anteriores', () => {
  const { s, card, gasto } = nuevo();
  gasto({ date: '2026-10-22', amount: 100, card_id: card });
  gasto({ date: '2026-12-22', amount: 200, card_id: card });
  s.editarTarjeta(card, { name: 'Visa', closing_day: 20, due_day: 10 });
  assert.equal(s.resumen('2026-10').totals.spent, 100);
  assert.equal(s.resumen('2026-12').totals.spent, 0);
  assert.equal(s.resumen('2027-01').totals.spent, 200);
});

test('una fecha de facturación especial afecta sólo a su mes', () => {
  const { s, card, gasto } = nuevo();
  gasto({ date: '2026-12-27', amount: 300, card_id: card });
  s.fijarCierre(card, { month: '2026-12', day: 28 });
  assert.equal(s.resumen('2026-12').totals.spent, 300);
  s.fijarCierre(card, { month: '2026-12', day: null });
  assert.equal(s.resumen('2027-01').totals.spent, 300);
});

test('cuentas: pendiente, pagada una sola vez, y el mes que cubre', () => {
  const { s, cat, gasto } = nuevo();
  const luz = s.crearCuenta({ name: 'Luz', category_id: cat.Luz, due_day: 31, estimate: 40000 });
  assert.equal(s.resumen('2026-11').bills.length, 0);
  assert.equal(s.resumen('2026-12').totals.bills_estimate, 40000);
  const pago = { date: '2027-01-02', amount: 41000, bill_id: luz, bill_month: '2026-12' };
  gasto(pago);
  const r = s.resumen('2026-12');
  assert.equal(r.totals.spent, 41000);
  assert.equal(r.totals.bills_estimate, 0);
  assert.throws(() => gasto(pago), /ya está pagada/);
  assert.throws(() => s.borrarCuenta(luz), /Archívala/);
});

test('tope mensual: niveles, guardar y quitar', () => {
  assert.deepEqual([[799, 1000], [800, 1000], [1000, 1000], [1001, 1000], [5, null]].map((a) => nivelTope(...a)),
    ['bien', 'cerca', 'cerca', 'pasado', null]);
  const { s } = nuevo();
  assert.equal(s.resumen('2026-12').limit, null);
  s.fijarTope({ amount: 500000 });
  s.fijarTope({ amount: 600000 });
  assert.equal(s.resumen('2027-03').limit, 600000);
  s.fijarTope({ amount: 900000, month: '2027-01' });
  const topes = (m) => { const r = s.resumen(m); return [r.limit, r.limit_own]; };
  assert.deepEqual([topes('2027-01'), topes('2027-02')], [[900000, true], [600000, false]]);
  assert.deepEqual(s.resumen('2026-12').upcoming.slice(0, 2).map((u) => u.limit), [900000, 600000]);
  s.fijarTope({ amount: 300000, month: '2026-11' });
  assert.deepEqual(s.topes().months.map((x) => [x.month, x.amount]), [['2026-11', 300000], ['2027-01', 900000]]);
  s.fijarTope({ amount: 650000 });
  assert.deepEqual(s.evolucion('todo').months.slice(-3).map((m) => m.limit), [650000, 300000, 650000]);
  s.fijarTope({ amount: null, month: '2026-11' });
  assert.equal(s.resumen('2026-11').limit, 650000);
  assert.throws(() => s.fijarTope({ amount: 1, month: '2027-13' }), /Mes/);
  assert.throws(() => s.fijarTope({ amount: 0, month: '2027-01' }), /El tope/);
  assert.throws(() => s.fijarTope({ amount: 0 }), /El tope/);
  s.fijarTope({ amount: null });
  assert.equal(s.resumen('2026-12').limit, null);
  assert.equal(s.resumen('2027-01').limit, 900000);
});

test('evolución: una cuenta usa el mes que cubre, y el total el facturado', () => {
  const { s, cat, card, gasto } = nuevo();
  const luz = s.crearCuenta({ name: 'Luz', category_id: cat.Luz, due_day: 31, estimate: 0 });
  gasto({ date: '2026-12-27', amount: 50000, category_id: cat.Luz, card_id: card, bill_id: luz, bill_month: '2026-12' });
  const e = s.evolucion('cuenta', luz);
  assert.equal(e.months.length, 12);
  assert.deepEqual([e.months[0].month, e.months[11]], ['2026-01', { month: '2026-12', amount: 50000 }]);
  assert.equal(e.average, null);
  assert.equal(s.evolucion('todo').total, 0);
  assert.throws(() => s.evolucion('cuenta', 99), /No se encontró/);
});

test('historial: promedio sin mes actual ni vacíos, y todo o nada', () => {
  const { s, cat, gasto } = nuevo();
  const luz = s.crearCuenta({ name: 'Luz', category_id: cat.Luz, due_day: 31, estimate: 0 });
  s.cargarHistorial(luz, { months: { '2026-02': 30000, '2026-07': 60000 } });
  gasto({ amount: 99000, category_id: cat.Luz, bill_id: luz, bill_month: '2026-12' });
  const e = s.evolucion('cuenta', luz);
  assert.equal(e.average, 45000);
  assert.equal(e.total, 189000);
  assert.deepEqual(e.highest, { month: '2026-12', amount: 99000 });
  assert.equal(e.months[0].amount, null);
  assert.equal(s.resumen('2026-02').totals.unpaid, 0);
  assert.equal(s.evolucion('categoria', cat.Luz).total, 189000);
  assert.throws(() => s.cargarHistorial(luz, { months: { '2026-03': 1, '2026-07': 2 } }), /ya tiene un pago/);
  assert.equal(s.evolucion('cuenta', luz).months[2].amount, null);
  for (const months of [{ '2026-12': 5 }, { '2027-01': 5 }, { '2026-03': 0 }, {}, null]) assert.throws(() => s.cargarHistorial(luz, { months }));
});

test('cuentas periódicas: anual con plazo, bimestral y tarjeta fija', () => {
  assert.deepEqual(['2026-12', '2027-01', '2027-02', '2028-01'].map((m) => tocaCobro('2027-01', 12, m)), [false, true, false, true]);
  const { s, cat, card, gasto } = nuevo();
  const id = s.crearCuenta({ name: 'Membresía', category_id: cat.Otros, due_day: 31, due_offset: 2, estimate: 30000, every_months: 12, start_month: '2027-01', card_id: card });
  assert.deepEqual(['2026-12', '2027-01', '2027-02'].map((m) => s.resumen(m).totals.bills_estimate), [0, 30000, 0]);
  assert.equal(s.resumen('2027-01').bills[0].due_date, '2027-03-31');
  gasto({ date: '2026-07-01', bill_id: id, bill_month: '2026-07' });
  assert.equal(s.resumen('2026-07').bills.length, 1);
  assert.throws(() => s.crearCuenta({ name: 'x', category_id: cat.Otros, every_months: 5 }), /frecuencia/);
  const otra = s.crearTarjeta({ name: 'Otra', closing_day: 5 });
  s.editarCuenta(id, { name: 'Membresía', category_id: cat.Otros, every_months: 2, card_id: otra });
  assert.equal(s.resumen('2027-03').bills.length, 1);
  assert.throws(() => s.borrarTarjeta(otra), /asociadas/);
});

test('pagar varios meses: directo, con tarjeta, y todo o nada', () => {
  const { s, cat, card } = nuevo();
  const cuenta = (x) => s.crearCuenta({ name: 'Revista', category_id: cat.Otros, estimate: 5000, start_month: '2026-11', ...x });
  const a = cuenta();
  const meses = s.mesesPorPagar(a);
  assert.deepEqual([meses[0], meses.at(-1), meses.length], ['2026-11', '2027-12', 14]);
  s.pagarMeses(a, { date: HOY, amount: 10000, months: ['2027-01', '2026-11', '2026-12'] });
  assert.deepEqual(['2026-11', '2026-12', '2027-01'].map((m) => s.resumen(m).totals), [3334, 3333, 3333].map((n) => ({ spent: n, paid: n, unpaid: 0, bills_estimate: 0 })));
  assert.equal(s.mesesPorPagar(a)[0], '2027-02');
  assert.throws(() => s.pagarMeses(a, { date: HOY, amount: 5800, months: ['2027-02', '2027-01'] }), /No se guardó nada/);
  assert.equal(s.resumen('2027-02').totals.spent, 0);
  for (const d of [{ months: [] }, { months: ['2028-06'] }, { amount: 0 }, { date: 'x' }]) {
    assert.throws(() => s.pagarMeses(a, { date: HOY, amount: 5000, months: ['2027-02'], ...d }));
  }
  const b = cuenta({ start_month: '2027-01', every_months: 2 });
  assert.deepEqual(s.mesesPorPagar(b).slice(0, 2), ['2027-01', '2027-03']);
  s.pagarMeses(b, { date: HOY, amount: 4000, months: ['2027-01', '2027-03'], card_id: card });
  assert.equal(s.resumen('2027-01').totals.unpaid, 4000);
  assert.equal(s.resumen('2027-03').bills.find((x) => x.id === b).payment.amount, 2000);
});

test('créditos: avance, última cuota, edición y borrado', () => {
  const { s, cat } = nuevo();
  const d = { name: 'Banco', category_id: cat.Otros, total: 24, paid_count: 10, amount: 1000, last_amount: 900, next_due: '2027-02-15' };
  const id = s.crearCredito(d);
  let [l] = s.creditos();
  assert.deepEqual([l.paid_count, l.remaining, l.cuotas.length, l.next.number, l.next.due_date], [10, 13900, 14, 11, '2027-02-15']);
  assert.deepEqual([l.cuotas.at(-1).number, l.cuotas.at(-1).month, l.cuotas.at(-1).amount], [24, '2028-03', 900]);
  assert.equal(s.resumen('2027-01').totals.spent, 0);
  const m = s.resumen('2027-02').movements[0];
  assert.deepEqual([m.number, m.installments, m.due_date, m.paid_at], [11, 24, '2027-02-15', null]);
  s.marcarCuota(l.next.id, { paid: true });
  s.editarCredito(id, { ...d, amount: 1100, next_due: '2027-04-15' });
  [l] = s.creditos();
  assert.deepEqual([l.paid_count, l.cuotas[0].month, l.cuotas[0].amount, l.next.number, l.next.due_date, l.next.amount], [11, '2027-02', 1000, 12, '2027-04-15', 1100]);
  assert.equal(l.cuotas.at(-1).amount, 900);
  assert.equal(l.remaining, 12 * 1100 + 900);
  assert.equal(s.compras().length, 0);
  assert.throws(() => s.guardarGasto(id, { date: HOY, detail: 'x', amount: 1, category_id: cat.Otros }), /crédito/);
  for (const x of [{ paid_count: 24 }, { total: 0 }, { amount: 0 }, { next_due: '' }]) assert.throws(() => s.crearCredito({ ...d, ...x }));
  s.borrarCredito(id);
  assert.equal(s.resumen('2027-03').totals.spent, 0);
});

test('dinero disponible: saldo, ingresos, traspaso y corrección', () => {
  const db = abrirDb(':memory:');
  let hoy = '2026-12-28';
  const s = crearStore(db, () => hoy);
  const cat = s.categorias()[0].id;
  const card = s.crearTarjeta({ name: 'Visa', closing_day: 20 });
  const luz = s.crearCuenta({ name: 'Luz', category_id: cat, estimate: 40000, start_month: '2026-12' });
  const gasto = (date, amount, x = {}) => s.guardarGasto(null, { date, detail: 'x', amount, category_id: cat, ...x });
  const caja = (m) => s.resumen(m).cash;
  assert.equal(caja('2026-12').kind, 'sin-saldo');
  gasto('2026-12-28', 10000);
  s.fijarSaldo({ amount: 500000 });
  assert.equal(caja('2026-12').now, 500000);
  s.guardarIngreso(null, { date: hoy, detail: 'Sueldo', amount: 900000, included: true });
  assert.equal(caja('2026-12').now, 500000);
  gasto('2026-12-28', 5000);
  gasto('2026-12-28', 70000, { card_id: card });
  let c = caja('2026-12');
  assert.deepEqual([c.now, c.pending, c.end, c.next_pending], [495000, 40000, 455000, 110000]);
  assert.deepEqual([caja('2027-01').start, caja('2027-01').end, caja('2026-11').kind], [455000, 345000, 'fuera']);

  hoy = '2027-01-05';
  c = caja('2026-12');
  assert.deepEqual([c.kind, c.end, c.adjust, c.start + c.income - c.paid], ['pasado', 495000, 0, 495000]);
  c = caja('2027-01');
  assert.deepEqual([c.now, c.late.amount, c.late.bills[0].name, c.pending], [495000, 40000, 'Luz', 150000]);
  gasto('2027-01-05', 38000, { bill_id: luz, bill_month: '2026-12' });
  s.pagarTarjeta(card, { month: '2027-01', paid: true });
  assert.equal(caja('2027-01').now, 387000);
  const id = s.guardarIngreso(null, { date: '2027-01-20', detail: 'Bono', amount: 1000 });
  assert.deepEqual([caja('2027-01').now, caja('2027-01').end], [387000, 348000]);
  s.borrarIngreso(id);
  s.fijarSaldo({ amount: 380000 });
  assert.deepEqual([caja('2027-01').now, caja('2026-12').end], [380000, 495000]);
  hoy = '2027-02-01';
  assert.deepEqual([caja('2027-01').end, caja('2027-01').adjust, caja('2027-02').now], [380000, -7000, 380000]);
  // Una compra antigua con cuotas ya pagadas no cambia el saldo de hoy.
  gasto('2026-10-10', 60000, { card_id: card, installments: 6, paid_count: 2 });
  assert.equal(caja('2027-02').now, 380000);
  assert.throws(() => s.guardarIngreso(null, { date: hoy, detail: '', amount: 1 }), /detalle/);
  assert.throws(() => s.fijarSaldo({ amount: -1 }), /saldo/);
});

test('migración: una base de la versión 1 conserva sus cuentas', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gastos-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const ruta = join(dir, 'v1.db');
  let db = abrirDb(ruta);
  db.exec(`INSERT INTO bills (name, category_id, start_month) VALUES ('Luz', 1, '2026-12');
    ALTER TABLE bills DROP COLUMN card_id; ALTER TABLE bills DROP COLUMN due_offset;`);
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE name='bills'").get().sql;
  assert.match(sql, /every_months/);
  db.exec("INSERT INTO settings VALUES ('monthly_limit', '500000')");
  db.exec('DROP TABLE incomes; DROP TABLE balances; DROP TABLE month_limits; DROP TABLE loans; ALTER TABLE bills DROP COLUMN every_months; PRAGMA user_version = 1');
  db.close();
  db = abrirDb(ruta);
  const b = crearStore(db, () => HOY).cuentas()[0];
  assert.equal(crearStore(db, () => HOY).resumen('2026-12').limit, 500000);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM loans').get().n, 0);
  assert.deepEqual([b.name, b.every_months, b.due_offset, b.card_id], ['Luz', 1, 0, null]);
  db.close();
});

test('colores: sólo tokens, y ninguno fuera de sus bloques', () => {
  const leer = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  const color = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/i;
  const css = leer('styles.css');
  assert.doesNotMatch(css.slice(css.indexOf('* { box-sizing')), color);
  for (const f of ['app.js', 'tema.js', 'index.html']) assert.doesNotMatch(leer(f), color, f);
  const definidas = new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
  for (const [, v] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(definidas.has(v), v);
});

test('rechaza datos inválidos', () => {
  const { gasto } = nuevo();
  for (const d of [{ amount: 0 }, { amount: 1.5 }, { amount: '100' }, { date: '2026-02-30' }, { detail: ' ' }, { installments: 73 }, { card_id: 99 }]) {
    assert.throws(() => gasto(d), { name: 'Error' }, JSON.stringify(d));
  }
});

test('API: exige sesión, limita intentos y no expone archivos', async (t) => {
  const { server, auth } = crearApp(abrirDb(':memory:'), { confiarProxy: true, cookieSegura: true });
  await auth.fijarClave('clave-de-prueba-123');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const entrar = (password, ip = '1.1.1.1') => fetch(`${url}/api/sesion`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `9.9.9.9, ${ip}` }, body: JSON.stringify({ password }),
  });
  for (const r of ['/api/base', '/api/mes/2026-12', '/api/compras', '/api/evolucion', '/api/evolucion/cuenta/1']) assert.equal((await fetch(url + r)).status, 401);
  assert.equal((await fetch(`${url}/..%2fpackage.json`)).status, 404);
  assert.equal((await fetch(`${url}/`)).status, 200);

  const ok = await entrar('clave-de-prueba-123');
  const galleta = ok.headers.get('set-cookie');
  assert.match(galleta, /HttpOnly; SameSite=Strict.*Secure/);
  const cookie = galleta.split(';')[0];
  assert.equal((await fetch(`${url}/api/base`, { headers: { cookie } })).status, 200);
  const ajeno = await fetch(`${url}/api/categorias`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }, body: '{"name":"z"}',
  });
  assert.equal(ajeno.status, 403);
  await fetch(`${url}/api/sesion`, { method: 'DELETE', headers: { cookie } });
  assert.equal((await fetch(`${url}/api/base`, { headers: { cookie } })).status, 401);

  const estados = (await Promise.all(Array.from({ length: 8 }, () => entrar('mala', '2.2.2.2')))).map((r) => r.status);
  assert.equal(estados.filter((x) => x === 401).length, 5);
  assert.equal((await entrar('clave-de-prueba-123', '2.2.2.2')).status, 429);
  assert.equal((await entrar('clave-de-prueba-123', '3.3.3.3')).status, 200);
});
