import { transaccion } from './db.js';
import {
  esFecha, esMes, fechaEnMes, fechaVencimiento, hoyLocal, mesDe, mesFacturacion,
  periodo, repartir, sumarDias, sumarMeses, tocaCobro,
} from '../public/periodos.js';

export class ErrorUsuario extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}

const texto = (v, campo, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw new ErrorUsuario(`Falta ${campo}.`);
  if (s.length > max) throw new ErrorUsuario(`${campo} admite hasta ${max} caracteres.`);
  return s;
};
const entero = (v, campo, min, max) => {
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new ErrorUsuario(`${campo} debe ser un número entre ${min} y ${max}.`);
  }
  return v;
};
const diaOpcional = (v, campo) => (v == null || v === '' ? null : entero(v, campo, 1, 31));
const MONTO_MAX = 999_999_999_999;

export function crearStore(db, hoy = hoyLocal) {
  const q = (sql) => db.prepare(sql);
  const existe = (tabla, id, nombre) => {
    const fila = Number.isInteger(id) ? q(`SELECT * FROM ${tabla} WHERE id = ?`).get(id) : null;
    if (!fila) throw new ErrorUsuario(`No se encontró ${nombre}.`, 404);
    return fila;
  };
  const unico = (fn, mensaje) => {
    try { return fn(); } catch (e) {
      if (/UNIQUE constraint/.test(e.message)) throw new ErrorUsuario(mensaje, 409);
      throw e;
    }
  };

  // ---------- Tarjetas ----------
  const conCierres = (t) => ({
    ...t,
    active: !!t.active,
    closings: Object.fromEntries(
      q('SELECT month, day FROM card_closings WHERE card_id = ?').all(t.id).map((c) => [c.month, c.day]),
    ),
  });
  const tarjeta = (id) => conCierres(existe('cards', id, 'la tarjeta'));
  const tarjetas = () => q('SELECT * FROM cards ORDER BY active DESC, name').all().map(conCierres);

  function datosTarjeta(d) {
    return [
      texto(d.name, 'el nombre de la tarjeta', 60),
      entero(d.closing_day, 'El día de facturación', 1, 31),
      diaOpcional(d.due_day, 'El día de pago'),
    ];
  }

  function crearTarjeta(d) {
    const v = datosTarjeta(d);
    return unico(() => Number(q('INSERT INTO cards (name, closing_day, due_day) VALUES (?,?,?)').run(...v).lastInsertRowid),
      'Ya tienes una tarjeta con ese nombre.');
  }

  /** Reubica las cuotas de una tarjeta cuando cambian sus fechas de facturación. */
  function reubicar(cardId) {
    const t = tarjeta(cardId);
    const upd = q('UPDATE installments SET month = ? WHERE expense_id = ? AND number = ?');
    for (const g of q('SELECT id, date, installments FROM expenses WHERE card_id = ?').all(cardId)) {
      const base = mesFacturacion(g.date, t);
      for (let n = 1; n <= g.installments; n++) upd.run(sumarMeses(base, n - 1), g.id, n);
    }
  }

  function editarTarjeta(id, d) {
    const antes = tarjeta(id);
    const [name, closing, due] = datosTarjeta(d);
    const activa = d.active === undefined ? antes.active : !!d.active;
    transaccion(db, () => {
      if (closing !== antes.closing_day) {
        // El día nuevo rige desde este mes: los meses anteriores conservan el suyo.
        const primera = q('SELECT MIN(date) f FROM expenses WHERE card_id = ?').get(id).f;
        const ins = q('INSERT OR IGNORE INTO card_closings (card_id, month, day) VALUES (?,?,?)');
        const actual = mesDe(hoy());
        for (let m = primera && mesDe(primera); m && m < actual; m = sumarMeses(m, 1)) {
          ins.run(id, m, antes.closing_day);
        }
      }
      unico(() => q('UPDATE cards SET name=?, closing_day=?, due_day=?, active=? WHERE id=?')
        .run(name, closing, due, activa ? 1 : 0, id), 'Ya tienes una tarjeta con ese nombre.');
      reubicar(id);
    });
  }

  /** Los bancos corren la fecha algunos meses; day = null vuelve al día habitual. */
  function fijarCierre(id, { month, day }) {
    existe('cards', id, 'la tarjeta');
    if (!esMes(month)) throw new ErrorUsuario('Mes inválido.');
    const dia = diaOpcional(day, 'El día de facturación');
    transaccion(db, () => {
      if (dia == null) q('DELETE FROM card_closings WHERE card_id=? AND month=?').run(id, month);
      else {
        q(`INSERT INTO card_closings (card_id, month, day) VALUES (?,?,?)
           ON CONFLICT (card_id, month) DO UPDATE SET day = excluded.day`).run(id, month, dia);
      }
      reubicar(id);
    });
  }

  function borrarTarjeta(id) {
    existe('cards', id, 'la tarjeta');
    if (q('SELECT 1 FROM expenses WHERE card_id=? LIMIT 1').get(id)) {
      throw new ErrorUsuario('Esta tarjeta tiene gastos. Archívala para conservar su historial.', 409);
    }
    if (q('SELECT 1 FROM bills WHERE card_id=? LIMIT 1').get(id)) {
      throw new ErrorUsuario('Hay cuentas asociadas a esta tarjeta. Cámbialas de tarjeta antes de eliminarla.', 409);
    }
    q('DELETE FROM cards WHERE id=?').run(id);
  }

  function pagarTarjeta(id, { month, paid }) {
    existe('cards', id, 'la tarjeta');
    if (!esMes(month)) throw new ErrorUsuario('Mes inválido.');
    const deEsteMes = 'month = ? AND expense_id IN (SELECT id FROM expenses WHERE card_id = ?)';
    if (paid) q(`UPDATE installments SET paid_at = ? WHERE paid_at IS NULL AND ${deEsteMes}`).run(hoy(), month, id);
    else q(`UPDATE installments SET paid_at = NULL WHERE ${deEsteMes}`).run(month, id);
  }

  // ---------- Categorías ----------
  const categorias = () => q('SELECT * FROM categories ORDER BY id').all();
  const DUP_CAT = 'Ya existe una categoría con ese nombre.';
  const crearCategoria = (d) => unico(() => Number(q('INSERT INTO categories (name) VALUES (?)')
    .run(texto(d.name, 'el nombre de la categoría', 40)).lastInsertRowid), DUP_CAT);
  function editarCategoria(id, d) {
    existe('categories', id, 'la categoría');
    unico(() => q('UPDATE categories SET name=? WHERE id=?').run(texto(d.name, 'el nombre de la categoría', 40), id), DUP_CAT);
  }
  function borrarCategoria(id) {
    existe('categories', id, 'la categoría');
    const uso = q('SELECT (SELECT COUNT(*) FROM expenses WHERE category_id=?1) + (SELECT COUNT(*) FROM bills WHERE category_id=?1) n').get(id).n;
    if (uso) throw new ErrorUsuario('Esta categoría está en uso. Puedes cambiarle el nombre.', 409);
    q('DELETE FROM categories WHERE id=?').run(id);
  }

  // ---------- Cuentas mensuales ----------
  const cuentas = () => q(`SELECT b.*, c.name category FROM bills b JOIN categories c ON c.id = b.category_id
    ORDER BY b.active DESC, COALESCE(b.due_day, 99), b.name`).all().map((b) => ({ ...b, active: !!b.active }));
  function datosCuenta(d) {
    existe('categories', d.category_id, 'la categoría');
    if (d.card_id != null) existe('cards', d.card_id, 'la tarjeta');
    const cada = d.every_months ?? 1;
    if (![1, 2, 3, 6, 12].includes(cada)) throw new ErrorUsuario('La frecuencia no es válida.');
    return [
      texto(d.name, 'el nombre de la cuenta', 60), d.category_id,
      diaOpcional(d.due_day, 'El día de vencimiento'),
      entero(d.estimate ?? 0, 'El monto estimado', 0, MONTO_MAX),
      cada, entero(d.due_offset ?? 0, 'El plazo', 0, 11), d.card_id ?? null,
    ];
  }
  const crearCuenta = (d) => Number(q('INSERT INTO bills (name, category_id, due_day, estimate, every_months, due_offset, card_id, start_month) VALUES (?,?,?,?,?,?,?,?)')
    .run(...datosCuenta(d), esMes(d.start_month) ? d.start_month : mesDe(hoy())).lastInsertRowid);
  function editarCuenta(id, d) {
    const antes = existe('bills', id, 'la cuenta');
    const activa = d.active === undefined ? antes.active : (d.active ? 1 : 0);
    q(`UPDATE bills SET name=?, category_id=?, due_day=?, estimate=?, every_months=?, due_offset=?, card_id=?,
      start_month=?, active=? WHERE id=?`).run(...datosCuenta(d), esMes(d.start_month) ? d.start_month : antes.start_month, activa, id);
  }
  function borrarCuenta(id) {
    existe('bills', id, 'la cuenta');
    if (q('SELECT 1 FROM expenses WHERE bill_id=? LIMIT 1').get(id)) {
      throw new ErrorUsuario('Esta cuenta tiene pagos registrados. Archívala para conservar su historial.', 409);
    }
    q('DELETE FROM bills WHERE id=?').run(id);
  }

  // ---------- Gastos ----------
  function guardarGasto(id, d) {
    const antes = id == null ? null : existe('expenses', id, 'el gasto');
    if (antes && q('SELECT 1 FROM loans WHERE expense_id = ?').get(id)) throw new ErrorUsuario('Es la cuota de un crédito. Edítalo en Tarjetas.', 409);
    if (!esFecha(d.date)) throw new ErrorUsuario('La fecha no es válida.');
    const detail = texto(d.detail, 'el detalle', 120);
    const amount = entero(d.amount, 'El monto', 1, MONTO_MAX);
    const n = entero(d.installments ?? 1, 'Las cuotas', 1, 72);
    if (amount < n) throw new ErrorUsuario('El monto es menor que la cantidad de cuotas.');
    existe('categories', d.category_id, 'la categoría');
    const cardId = d.card_id ?? null;
    const t = cardId == null ? null : tarjeta(cardId);
    const pagadas = entero(d.paid_count ?? 0, 'Las cuotas ya pagadas', 0, n);
    const billId = antes ? antes.bill_id : d.bill_id ?? null;
    const billMonth = antes ? antes.bill_month : billId == null ? null : d.bill_month;
    if (billId != null) {
      existe('bills', billId, 'la cuenta');
      if (!esMes(billMonth)) throw new ErrorUsuario('Falta el mes de la cuenta.');
      if (n !== 1) throw new ErrorUsuario('El pago de una cuenta no lleva cuotas.');
    }
    // Con tarjeta manda la facturación. Una cuenta pagada directo cuenta en el mes que cubre.
    const base = t ? mesFacturacion(d.date, t) : billMonth ?? mesDe(d.date);
    const alContado = !t && n === 1;

    return transaccion(db, () => {
      let gastoId = id;
      const previas = new Map();
      if (antes) {
        // Al pasar de contado a tarjeta (o al revés) el "pagado" anterior ya no significa lo mismo.
        const mismoMedio = (antes.card_id == null) === (cardId == null) && !(antes.card_id == null && antes.installments === 1);
        if (mismoMedio) {
          for (const c of q('SELECT number, paid_at FROM installments WHERE expense_id=?').all(id)) previas.set(c.number, c.paid_at);
        }
        q('UPDATE expenses SET date=?, detail=?, amount=?, category_id=?, card_id=?, installments=? WHERE id=?')
          .run(d.date, detail, amount, d.category_id, cardId, n, id);
        q('DELETE FROM installments WHERE expense_id=?').run(id);
      } else {
        gastoId = unico(() => Number(q(`INSERT INTO expenses
          (date, detail, amount, category_id, card_id, installments, bill_id, bill_month) VALUES (?,?,?,?,?,?,?,?)`)
          .run(d.date, detail, amount, d.category_id, cardId, n, billId, billMonth).lastInsertRowid),
        'Esa cuenta ya está pagada en ese mes.');
      }
      const ins = q('INSERT INTO installments (expense_id, number, month, amount, paid_at) VALUES (?,?,?,?,?)');
      repartir(amount, n).forEach((monto, i) => {
        // Lo pagado antes de anotar la compra se fecha en su mes, para no restarlo del saldo de hoy.
        const finMes = fechaEnMes(sumarMeses(base, i), 31);
        const pagada = alContado ? d.date : previas.get(i + 1) ?? (!antes && i < pagadas ? (finMes < hoy() ? finMes : hoy()) : null);
        ins.run(gastoId, i + 1, sumarMeses(base, i), monto, pagada);
      });
      return gastoId;
    });
  }

  function borrarGasto(id) {
    existe('expenses', id, 'el gasto');
    q('DELETE FROM expenses WHERE id=?').run(id);
  }

  function marcarCuota(id, { paid }) {
    existe('installments', id, 'la cuota');
    q('UPDATE installments SET paid_at=? WHERE id=?').run(paid ? hoy() : null, id);
  }

  // ---------- Créditos ----------
  function creditos() {
    return q(`SELECT l.*, e.id, e.detail name, e.category_id, c.name category FROM loans l
      JOIN expenses e ON e.id = l.expense_id JOIN categories c ON c.id = e.category_id ORDER BY e.id`).all().map((l) => {
      const cuotas = q('SELECT * FROM installments WHERE expense_id = ? ORDER BY number').all(l.id)
        .map((c) => ({ ...c, due_date: fechaEnMes(c.month, l.due_day) }));
      const faltan = cuotas.filter((c) => !c.paid_at);
      return {
        ...l, cuotas, paid_count: l.total - faltan.length,
        remaining: faltan.reduce((s, c) => s + c.amount, 0), next: faltan[0] ?? null,
      };
    });
  }

  function datosCredito(d) {
    existe('categories', d.category_id, 'la categoría');
    const amount = entero(d.amount, 'El valor de la cuota', 1, MONTO_MAX);
    if (!esFecha(d.next_due)) throw new ErrorUsuario('Falta la fecha del próximo vencimiento.');
    return {
      name: texto(d.name, 'el nombre del crédito', 60), amount,
      last: d.last_amount == null ? amount : entero(d.last_amount, 'El valor de la última cuota', 1, MONTO_MAX),
      mes: mesDe(d.next_due), dia: Number(d.next_due.slice(8)),
    };
  }

  function crearCredito(d) {
    const c = datosCredito(d);
    const total = entero(d.total, 'La cantidad de cuotas', 1, 480);
    const pagadas = entero(d.paid_count ?? 0, 'Las cuotas pagadas', 0, total - 1);
    return transaccion(db, () => {
      const n = total - pagadas;
      const id = Number(q('INSERT INTO expenses (date, detail, amount, category_id) VALUES (?,?,?,?)')
        .run(d.next_due, c.name, c.amount * (n - 1) + c.last, d.category_id).lastInsertRowid);
      q('INSERT INTO loans VALUES (?,?,?,?,?,?)').run(id, total, pagadas + 1, c.amount, c.last, c.dia);
      const ins = q('INSERT INTO installments (expense_id, number, month, amount) VALUES (?,?,?,?)');
      for (let i = 0; i < n; i++) ins.run(id, pagadas + 1 + i, sumarMeses(c.mes, i), i === n - 1 ? c.last : c.amount);
      return id;
    });
  }

  /** Sólo cambia las cuotas sin pagar: las pagadas conservan su mes y su valor. */
  function editarCredito(id, d) {
    const l = q('SELECT * FROM loans WHERE expense_id = ?').get(id);
    if (!l) throw new ErrorUsuario('No se encontró el crédito.', 404);
    const c = datosCredito(d);
    transaccion(db, () => {
      const upd = q('UPDATE installments SET month = ?, amount = ? WHERE id = ?');
      q('SELECT id, number FROM installments WHERE expense_id = ? AND paid_at IS NULL ORDER BY number').all(id)
        .forEach((f, i) => upd.run(sumarMeses(c.mes, i), f.number === l.total ? c.last : c.amount, f.id));
      q('UPDATE loans SET amount = ?, last_amount = ?, due_day = ? WHERE expense_id = ?').run(c.amount, c.last, c.dia, id);
      q(`UPDATE expenses SET detail = ?2, category_id = ?3,
        amount = (SELECT SUM(amount) FROM installments WHERE expense_id = ?1) WHERE id = ?1`).run(id, c.name, d.category_id);
    });
  }

  function borrarCredito(id) {
    if (!q('SELECT 1 FROM loans WHERE expense_id = ?').get(id)) throw new ErrorUsuario('No se encontró el crédito.', 404);
    borrarGasto(id);
  }

  /** Compras en más de una cuota, con su avance. */
  function compras() {
    const porGasto = new Map();
    for (const c of q(`SELECT i.* FROM installments i JOIN expenses e ON e.id = i.expense_id
      WHERE e.installments > 1 ORDER BY i.number`).all()) {
      if (!porGasto.has(c.expense_id)) porGasto.set(c.expense_id, []);
      porGasto.get(c.expense_id).push(c);
    }
    return q(`SELECT e.*, c.name category, t.name card FROM expenses e
      JOIN categories c ON c.id = e.category_id LEFT JOIN cards t ON t.id = e.card_id
      WHERE e.installments > 1 ORDER BY e.date DESC, e.id DESC`).all().map((e) => {
      const cuotas = porGasto.get(e.id);
      const pagadas = cuotas.filter((c) => c.paid_at);
      return {
        ...e, cuotas, paid_count: pagadas.length,
        remaining: e.amount - pagadas.reduce((s, c) => s + c.amount, 0),
      };
    });
  }

  /** Registra de una vez pagos de meses anteriores: se guardan todos o ninguno. */
  function cargarHistorial(id, { months }) {
    const b = existe('bills', id, 'la cuenta');
    const filas = Object.entries(months && typeof months === 'object' ? months : {});
    if (!filas.length) throw new ErrorUsuario('Escribe el monto de al menos un mes.');
    const actual = mesDe(hoy());
    for (const [m, monto] of filas) {
      if (!esMes(m) || m >= actual) throw new ErrorUsuario('Sólo se pueden cargar meses anteriores al actual.');
      entero(monto, 'El monto', 1, MONTO_MAX);
    }
    insertarPagos(b, filas.map(([m, monto]) => ({ mes: m, monto, fecha: fechaEnMes(m, b.due_day ?? 1) })));
  }

  /** Un gasto por mes cubierto, todos o ninguno. Sin tarjeta queda pagado; con tarjeta, por facturar. */
  function insertarPagos(b, pagos, t = null) {
    transaccion(db, () => {
      const gasto = q('INSERT INTO expenses (date, detail, amount, category_id, card_id, bill_id, bill_month) VALUES (?,?,?,?,?,?,?)');
      const cuota = q('INSERT INTO installments (expense_id, number, month, amount, paid_at) VALUES (?,1,?,?,?)');
      for (const { mes, monto, fecha } of pagos) {
        const nuevo = unico(() => gasto.run(fecha, b.name, monto, b.category_id, t?.id ?? null, b.id, mes),
          'Uno de esos meses ya tiene un pago. No se guardó nada.');
        cuota.run(Number(nuevo.lastInsertRowid), t ? mesFacturacion(fecha, t) : mes, monto, t ? null : fecha);
      }
    });
  }

  /** Meses con cobro y sin pago: los atrasados, el actual y hasta 12 por adelantado. */
  function mesesPorPagar(id) {
    const b = existe('bills', id, 'la cuenta');
    const pagados = new Set(q('SELECT bill_month m FROM expenses WHERE bill_id = ?').all(id).map((f) => f.m));
    const fin = sumarMeses(mesDe(hoy()), 12);
    const meses = [];
    for (let m = b.start_month; m <= fin; m = sumarMeses(m, b.every_months)) if (!pagados.has(m)) meses.push(m);
    return meses;
  }

  function pagarMeses(id, d) {
    const b = existe('bills', id, 'la cuenta');
    if (!esFecha(d.date)) throw new ErrorUsuario('La fecha no es válida.');
    const meses = Array.isArray(d.months) ? [...new Set(d.months)].sort() : [];
    if (!meses.length) throw new ErrorUsuario('Elige al menos un mes.');
    const pagables = new Set(mesesPorPagar(id));
    if (!meses.every((m) => pagables.has(m))) {
      throw new ErrorUsuario('Uno de esos meses ya está pagado o no le toca cobro. No se guardó nada.', 409);
    }
    const total = entero(d.amount, 'El monto', 1, MONTO_MAX);
    if (total < meses.length) throw new ErrorUsuario('El monto es menor que la cantidad de meses.');
    const partes = repartir(total, meses.length);
    insertarPagos(b, meses.map((mes, i) => ({ mes, monto: partes[i], fecha: d.date })), d.card_id == null ? null : tarjeta(d.card_id));
  }

  // ---------- Evolución ----------
  /** Cifras de 12 meses. amount null = sin registro; el promedio omite esos meses y el actual. */
  function serie(meses, montos) {
    const months = meses.map((m) => ({ month: m, amount: montos.get(m) ?? null }));
    const con = months.filter((m) => m.amount != null);
    const cerrados = con.filter((m) => m.month !== meses.at(-1));
    const suma = (l) => l.reduce((s, m) => s + m.amount, 0);
    return {
      months,
      total: suma(con),
      average: cerrados.length ? Math.round(suma(cerrados) / cerrados.length) : null,
      highest: con.reduce((a, m) => (!a || m.amount > a.amount ? m : a), null),
    };
  }

  /**
   * tipo: 'todo' | 'cuenta' | 'categoria'. Una cuenta usa el mes que cubre cada pago;
   * el total y las categorías, el mes en que se factura.
   */
  function evolucion(tipo, id) {
    const actual = mesDe(hoy());
    const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(actual, i - 11));
    const rango12 = [meses[0], actual];
    const mapa = (filas) => new Map(filas.map((f) => [f.month, f.amount]));

    if (tipo === 'cuenta') {
      const b = existe('bills', id, 'la cuenta');
      return { type: tipo, id, name: b.name, ...serie(meses, mapa(q(`SELECT bill_month month, amount FROM expenses
        WHERE bill_id = ? AND bill_month BETWEEN ? AND ?`).all(id, ...rango12))) };
    }
    if (tipo === 'categoria') {
      const c = existe('categories', id, 'la categoría');
      return { type: tipo, id, name: c.name, ...serie(meses, mapa(q(`SELECT i.month, SUM(i.amount) amount
        FROM installments i JOIN expenses e ON e.id = i.expense_id
        WHERE e.category_id = ? AND i.month BETWEEN ? AND ? GROUP BY i.month`).all(id, ...rango12))) };
    }
    const general = serie(meses, mapa(q('SELECT month, SUM(amount) amount FROM installments WHERE month BETWEEN ? AND ? GROUP BY month').all(...rango12)));
    return {
      type: 'todo', ...general,
      months: general.months.map((m) => ({ ...m, limit: tope(m.month) })),
      bills: q(`SELECT b.id, b.name, SUM(e.amount) total, COUNT(*) count FROM expenses e JOIN bills b ON b.id = e.bill_id
        WHERE e.bill_month BETWEEN ? AND ? GROUP BY b.id ORDER BY total DESC`).all(...rango12),
      categories: q(`SELECT c.id, c.name, SUM(i.amount) total FROM installments i JOIN expenses e ON e.id = i.expense_id
        JOIN categories c ON c.id = e.category_id WHERE i.month BETWEEN ? AND ? GROUP BY c.id ORDER BY total DESC`).all(...rango12),
    };
  }

  // ---------- Tope mensual ----------
  const topePorDefecto = () => {
    const v = q("SELECT value FROM settings WHERE key = 'monthly_limit'").get()?.value;
    return v ? Number(v) : null;
  };
  const topePropio = (mes) => q('SELECT amount FROM month_limits WHERE month = ?').get(mes)?.amount ?? null;
  const tope = (mes) => topePropio(mes) ?? topePorDefecto();

  const topes = () => ({ default: topePorDefecto(), months: q('SELECT month, amount FROM month_limits ORDER BY month').all() });

  /** Con month ajusta sólo ese mes; sin él, el tope por defecto. amount null lo quita. */
  function fijarTope({ amount, month = null }) {
    if (month != null && !esMes(month)) throw new ErrorUsuario('Mes inválido.');
    const monto = amount == null ? null : entero(amount, 'El tope', 1, MONTO_MAX);
    if (month != null) {
      if (monto == null) q('DELETE FROM month_limits WHERE month = ?').run(month);
      else q('INSERT INTO month_limits VALUES (?, ?) ON CONFLICT (month) DO UPDATE SET amount = excluded.amount').run(month, monto);
    } else if (monto == null) q("DELETE FROM settings WHERE key = 'monthly_limit'").run();
    else {
      q(`INSERT INTO settings VALUES ('monthly_limit', ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`).run(String(monto));
    }
  }

  // ---------- Dinero disponible ----------
  const sumaEntre = (sql) => (desde, hasta) => q(sql).get(desde, hasta).n;
  const ingresado = sumaEntre('SELECT COALESCE(SUM(amount),0) n FROM incomes WHERE date BETWEEN ? AND ?');
  const pagadoEntre = sumaEntre('SELECT COALESCE(SUM(amount),0) n FROM installments WHERE paid_at BETWEEN ? AND ?');
  const neto = (desde, hasta) => ingresado(desde, hasta) - pagadoEntre(desde, hasta);

  /** Saldo al terminar ese día: último saldo anotado más ingresos menos pagos. null si aún no hay. */
  function saldo(fecha) {
    const b = q('SELECT * FROM balances WHERE date <= ? ORDER BY date DESC LIMIT 1').get(fecha);
    return b ? b.amount + neto(b.date, fecha) : null;
  }

  function fijarSaldo({ amount }) {
    const real = entero(amount, 'El saldo', 0, MONTO_MAX);
    q('INSERT INTO balances VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET amount = excluded.amount').run(hoy(), real - neto(hoy(), hoy()));
  }

  function guardarIngreso(id, d) {
    if (id != null) existe('incomes', id, 'el ingreso');
    if (!esFecha(d.date)) throw new ErrorUsuario('La fecha no es válida.');
    const v = [d.date, texto(d.detail, 'el detalle', 120), entero(d.amount, 'El monto', 1, MONTO_MAX)];
    if (id != null) { q('UPDATE incomes SET date=?, detail=?, amount=? WHERE id=?').run(...v, id); return id; }
    return transaccion(db, () => {
      // Ya estaba en el saldo anotado ese día: se descuenta del inicio para no sumarlo dos veces.
      if (d.included) q('UPDATE balances SET amount = amount - ? WHERE date = ?').run(v[2], d.date);
      return Number(q('INSERT INTO incomes (date, detail, amount) VALUES (?,?,?)').run(...v).lastInsertRowid);
    });
  }
  function borrarIngreso(id) {
    existe('incomes', id, 'el ingreso');
    q('DELETE FROM incomes WHERE id = ?').run(id);
  }

  /** Lo que falta pagar de un mes: cuotas facturadas y cuentas estimadas. */
  function porPagar(mes) {
    return q('SELECT COALESCE(SUM(amount),0) n FROM installments WHERE month = ? AND paid_at IS NULL').get(mes).n
      + cuentasDelMes(mes).filter((b) => !b.payment).reduce((s, b) => s + b.estimate, 0);
  }
  /** Lo que quedó sin pagar de los meses anteriores a este. */
  function atrasado(mes) {
    const pagados = new Set(q('SELECT bill_id, bill_month FROM expenses WHERE bill_id IS NOT NULL').all().map((e) => `${e.bill_id} ${e.bill_month}`));
    const cuentasAtrasadas = [];
    for (const b of cuentas()) {
      for (let m = b.start_month; b.active && m < mes; m = sumarMeses(m, b.every_months)) {
        if (!pagados.has(`${b.id} ${m}`)) cuentasAtrasadas.push({ name: b.name, month: m, amount: b.estimate });
      }
    }
    return {
      amount: q('SELECT COALESCE(SUM(amount),0) n FROM installments WHERE month < ? AND paid_at IS NULL').get(mes).n
        + cuentasAtrasadas.reduce((s, b) => s + b.amount, 0),
      bills: cuentasAtrasadas,
    };
  }

  /** Cómo entra y sale el dinero en un mes. Los pagos cuentan por su fecha, no por el mes facturado. */
  function flujo(mes) {
    const primero = q('SELECT * FROM balances ORDER BY date LIMIT 1').get();
    if (!primero) return { kind: 'sin-saldo' };
    const actual = mesDe(hoy());
    if (mes < mesDe(primero.date) || mes > sumarMeses(actual, 12)) return { kind: 'fuera' };
    const partida = mes === mesDe(primero.date);
    const desde = partida ? primero.date : `${mes}-01`;
    const hasta = fechaEnMes(mes, 31);
    const base = { since: partida ? primero.date : null, income: ingresado(desde, hasta), paid: pagadoEntre(desde, hasta) };
    const inicio = () => (partida ? primero.amount : saldo(fechaEnMes(sumarMeses(mes, -1), 31)));
    if (mes < actual) {
      const start = inicio();
      const end = saldo(hasta);
      return { kind: 'pasado', ...base, start, end, adjust: end - (start + base.income - base.paid) };
    }
    if (mes === actual) {
      const now = saldo(hoy());
      const late = atrasado(mes);
      const pending = porPagar(mes) + late.amount;
      const manana = sumarDias(hoy(), 1);
      const end = now - pending + (manana <= hasta ? neto(manana, hasta) : 0);
      return { kind: 'actual', ...base, now, pending, late, end, next_pending: porPagar(sumarMeses(mes, 1)), balance_date: q('SELECT MAX(date) d FROM balances').get().d };
    }
    const start = flujo(sumarMeses(mes, -1)).end;
    const pending = porPagar(mes);
    return { kind: 'futuro', ...base, start, pending, end: start + base.income - base.paid - pending };
  }

  // ---------- Resumen del mes ----------
  function cuentasDelMes(mes) {
    const pagos = new Map(q(`SELECT e.*, t.name card FROM expenses e LEFT JOIN cards t ON t.id = e.card_id
      WHERE e.bill_month = ?`).all(mes).map((e) => [e.bill_id, e]));
    return cuentas()
      .filter((b) => pagos.has(b.id) || (b.active && tocaCobro(b.start_month, b.every_months, mes)))
      .map((b) => ({ ...b, due_date: b.due_day ? fechaEnMes(sumarMeses(mes, b.due_offset), b.due_day) : null, payment: pagos.get(b.id) ?? null }));
  }

  function resumen(mes) {
    if (!esMes(mes)) throw new ErrorUsuario('Mes inválido.');
    const movimientos = q(`SELECT i.id installment_id, i.number, i.month, i.amount, i.paid_at,
        e.id expense_id, e.date, e.detail, e.amount total, COALESCE(l.total, e.installments) installments,
        e.category_id, e.card_id, e.bill_id, l.due_day loan_due_day,
        c.name category, t.name card
      FROM installments i JOIN expenses e ON e.id = i.expense_id
      JOIN categories c ON c.id = e.category_id LEFT JOIN cards t ON t.id = e.card_id
      LEFT JOIN loans l ON l.expense_id = e.id
      WHERE i.month = ? ORDER BY e.date DESC, e.id DESC`).all(mes)
      .map((m) => (m.loan_due_day ? { ...m, due_date: fechaEnMes(mes, m.loan_due_day) } : m));
    const sumar = (filas) => filas.reduce((s, f) => s + f.amount, 0);
    const lista = cuentasDelMes(mes);
    const gastado = sumar(movimientos);
    const pagado = sumar(movimientos.filter((m) => m.paid_at));
    const estimado = lista.filter((b) => !b.payment).reduce((s, b) => s + b.estimate, 0);

    const porCategoria = new Map();
    for (const m of movimientos) {
      const c = porCategoria.get(m.category_id) ?? { id: m.category_id, name: m.category, amount: 0 };
      c.amount += m.amount;
      porCategoria.set(m.category_id, c);
    }

    return {
      month: mes,
      limit: tope(mes), limit_own: topePropio(mes) != null,
      cash: flujo(mes),
      incomes: q('SELECT * FROM incomes WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC').all(`${mes}-01`, fechaEnMes(mes, 31)),
      totals: { spent: gastado, paid: pagado, unpaid: gastado - pagado, bills_estimate: estimado },
      cards: tarjetas().map((t) => {
        const suyos = movimientos.filter((m) => m.card_id === t.id);
        return {
          id: t.id, name: t.name, active: t.active, ...periodo(t, mes), due_date: fechaVencimiento(t, mes),
          amount: sumar(suyos), unpaid: sumar(suyos.filter((m) => !m.paid_at)), count: suyos.length,
        };
      }).filter((t) => t.active || t.count),
      bills: lista,
      categories: [...porCategoria.values()].sort((a, b) => b.amount - a.amount),
      movements: movimientos,
      upcoming: Array.from({ length: 6 }, (_, i) => {
        const m = sumarMeses(mes, i + 1);
        return {
          month: m, limit: tope(m),
          committed: q('SELECT COALESCE(SUM(amount),0) n FROM installments WHERE month = ?').get(m).n,
          bills_estimate: cuentasDelMes(m).filter((b) => !b.payment).reduce((s, b) => s + b.estimate, 0),
        };
      }),
    };
  }

  return {
    tarjetas, crearTarjeta, editarTarjeta, fijarCierre, borrarTarjeta, pagarTarjeta,
    categorias, crearCategoria, editarCategoria, borrarCategoria,
    cuentas, crearCuenta, editarCuenta, borrarCuenta,
    guardarGasto, borrarGasto, marcarCuota, compras, creditos, crearCredito, editarCredito, borrarCredito, cargarHistorial, mesesPorPagar, pagarMeses, evolucion, fijarSaldo, guardarIngreso, borrarIngreso, topes, fijarTope, resumen,
  };
}
