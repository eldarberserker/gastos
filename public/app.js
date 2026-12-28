import {
  esMes, fechaCierre, hoyLocal, mesDe, mesFacturacion, nivelTope, periodo, sumarMeses,
} from './periodos.js';

// ---------- Utilidades ----------
const $app = document.getElementById('app');
const $aviso = document.getElementById('aviso');

/** Crea elementos sin pasar nunca texto por HTML. */
function h(tag, props = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'ancho') el.style.width = `${v}%`;
    else if (['value', 'checked', 'hidden', 'disabled', 'required'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

const nf = new Intl.NumberFormat('es-CL');
const plata = (n) => `$${nf.format(n)}`;
const fmt = (o) => new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', ...o });
const fMes = fmt({ month: 'long', year: 'numeric' });
const fMesCorto = fmt({ month: 'short', year: '2-digit' });
const fDia = fmt({ day: 'numeric', month: 'short' });
const comoFecha = (s) => new Date(`${s.length === 7 ? `${s}-01` : s}T00:00:00Z`);
const mesLargo = (m) => fMes.format(comoFecha(m)).replace(' de ', ' ');
const mesCorto = (m) => fMesCorto.format(comoFecha(m)).replace('.', '');
const dia = (d) => fDia.format(comoFecha(d)).replace('.', '');
const rango = (p) => `${dia(p.desde)} al ${dia(p.hasta)}`;
const mayus = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

let reloj;
function avisar(texto) {
  $aviso.textContent = texto;
  clearTimeout(reloj);
  reloj = setTimeout(() => { $aviso.textContent = ''; }, 4000);
}

async function api(metodo, ruta, datos) {
  let r;
  try {
    r = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: datos ? { 'Content-Type': 'application/json' } : {},
      body: datos ? JSON.stringify(datos) : undefined,
    });
  } catch { throw new Error('Sin conexión con el servidor. No se guardó nada; inténtalo de nuevo.'); }
  const cuerpo = await r.json().catch(() => ({}));
  if (r.status === 401 && ruta !== 'sesion') { vistaEntrar(true, 'Tu sesión terminó. Entra de nuevo.'); }
  if (!r.ok) throw new Error(cuerpo.error ?? 'El servidor no respondió bien. Inténtalo de nuevo.');
  return cuerpo;
}

// ---------- Estado y navegación ----------
const VISTAS = { mes: 'Mes', resumen: 'Resumen', cuotas: 'Cuotas', cuentas: 'Cuentas', tarjetas: 'Tarjetas', ajustes: 'Ajustes' };
let base = { cards: [], categories: [], bills: [], loans: [], limits: { default: null, months: [] } };
let vista = 'mes';
let mes = mesDe(hoyLocal());
let verTerminadas = false;
let turno = 0;
let eleccion = 'todo'; // 'todo', 'cuenta-3' o 'categoria-1'

function leerRuta() {
  const [v, m] = location.hash.slice(1).split('/');
  vista = VISTAS[v] ? v : 'mes';
  if (vista === 'mes') mes = esMes(m) ? m : mesDe(hoyLocal());
  if (vista === 'resumen') eleccion = /^(cuenta|categoria)-\d+$/.test(m) ? m : 'todo';
}
const irAEvolucion = (e) => { location.hash = `resumen/${e}`; };
const irAMes = (m) => { location.hash = `mes/${m}`; };

async function pintar() {
  const mio = ++turno;
  try {
    const [b, contenido] = await Promise.all([
      api('GET', 'base'),
      vista === 'mes' ? api('GET', `mes/${mes}`) : vista === 'cuotas' ? api('GET', 'compras')
        : vista === 'resumen' ? api('GET', eleccion === 'todo' ? 'evolucion' : `evolucion/${eleccion.replace('-', '/')}`) : null,
    ]);
    if (mio !== turno) return;
    base = b;
    const y = scrollY;
    const enFiltro = document.activeElement?.id === 'filtro';
    $app.replaceChildren(
      h('nav', { class: 'nav', 'aria-label': 'Secciones' }, Object.entries(VISTAS).map(([k, t]) =>
        h('button', { type: 'button', 'aria-current': vista === k && 'page', onclick: () => { location.hash = k; } }, t))),
      h('main', { class: 'marco' }, { mes: vistaMes, resumen: vistaResumen, cuotas: vistaCuotas, cuentas: vistaCuentas, tarjetas: vistaTarjetas, ajustes: vistaAjustes }[vista](contenido)),
      h('button', { type: 'button', class: 'boton principal anotar', onclick: () => formGasto() }, 'Anotar gasto'),
    );
    scrollTo(0, y);
    if (enFiltro) document.getElementById('filtro')?.focus();
  } catch (e) {
    if (mio !== turno || document.querySelector('.entrada')) return;
    if (!$app.childElementCount) {
      $app.replaceChildren(h('div', { class: 'entrada' }, h('p', {}, e.message),
        h('button', { class: 'boton', onclick: pintar }, 'Reintentar')));
    } else avisar(e.message);
  }
}

/** Ejecuta una acción de un botón, avisa el resultado y refresca. */
const accion = (fn, listo) => async (ev) => {
  const b = ev.currentTarget;
  b.disabled = true;
  try { await fn(); if (listo) avisar(listo); await pintar(); } catch (e) { avisar(e.message); }
  b.disabled = false;
};

// ---------- Piezas ----------
const boton = (texto, onclick, clase = 'chico') => h('button', { type: 'button', class: `boton ${clase}`, onclick }, texto);
const seccion = (titulo, extra, ...c) => h('section', { class: 'seccion' }, h('div', { class: 'cabeza' }, h('h2', {}, titulo), extra), ...c);
const lista = (items) => h('ul', { class: 'panel' }, items.map((i) => h('li', {}, i)));
const vacio = (texto, btn) => h('div', { class: 'panel vacio' }, h('p', {}, texto), btn);
const estado = (ok, texto, grave) => h('span', { class: `estado ${ok ? 'ok' : grave ? 'mal' : 'ojo'}` }, texto);

// ---------- Mes ----------
function vistaMes(r) {
  const t = r.totals;
  const hoy = hoyLocal();
  const max = Math.max(1, ...r.categories.map((c) => c.amount));
  return [
    h('div', { class: 'cabeza' },
      h('div', { class: 'mes' },
        h('button', { type: 'button', class: 'boton', 'aria-label': 'Mes anterior', onclick: () => irAMes(sumarMeses(mes, -1)) }, '‹'),
        h('h1', {}, mayus(mesLargo(mes))),
        h('button', { type: 'button', class: 'boton', 'aria-label': 'Mes siguiente', onclick: () => irAMes(sumarMeses(mes, 1)) }, '›')),
      mes !== mesDe(hoy) && boton('Ir a este mes', () => irAMes(mesDe(hoy)))),
    h('section', { class: 'panel total' },
      h('p', { class: 'suave' }, mes > mesDe(hoy) ? 'Ya comprometido para el mes' : 'Gastado en el mes'),
      h('strong', { class: 'num' }, plata(t.spent)),
      t.spent > 0 && h('div', { class: 'barra' }, h('i', { ancho: (t.paid / t.spent) * 100 })),
      h('dl', { class: 'partes' },
        [['Pagado', t.paid], ['Por pagar', t.unpaid], ['Cuentas por llegar (estimado)', t.bills_estimate], ['Total proyectado', t.spent + t.bills_estimate]]
          .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, plata(v))))),
      bloqueTope(t.spent + t.bills_estimate, r)),
    seccionDinero(r),
    h('div', { class: 'columnas' },
      h('div', {},
        seccion('Tarjetas', null, r.cards.length ? lista(r.cards.map((c) => filaTarjeta(c, hoy)))
          : vacio('Agrega tus tarjetas con su día de facturación para separar bien cada mes.', boton('Agregar tarjeta', () => formTarjeta()))),
        r.movements.some((m) => m.due_date) && seccion('Créditos', null, lista(r.movements.filter((m) => m.due_date).map((m) => filaCredito(m, hoy)))),
        seccion('Cuentas del mes', null, r.bills.length ? lista(r.bills.map((b) => filaCuenta(b, hoy)))
          : vacio('Agrega luz, agua, internet y las demás para saber cuáles faltan por pagar.', boton('Agregar cuenta', () => formCuenta()))),
        seccion('Movimientos', r.movements.length > 0 && h('span', { class: 'suave' }, plural(r.movements.length, 'gasto', 'gastos')),
          r.movements.length ? lista(r.movements.map(filaMovimiento)) : vacio('Nada anotado en este mes.'))),
      h('div', {},
        r.categories.length > 0 && seccion('Por categoría', null, lista(r.categories.map((c) => h('div', { class: 'fila' },
          h('div', { class: 'cuerpo' }, c.name, h('div', { class: 'medida' }, h('i', { ancho: (c.amount / max) * 100 }))),
          h('div', { class: 'lado num' }, plata(c.amount)))))),
        seccion('Próximos meses', null, lista(r.upcoming.map((u) => h('button', { type: 'button', class: 'fila', onclick: () => irAMes(u.month) },
          h('span', { class: 'cuerpo' }, mayus(mesLargo(u.month)), avisoCorto(u.committed + u.bills_estimate, u.limit)),
          h('span', { class: 'lado num' }, plata(u.committed), u.bills_estimate > 0 && h('div', { class: 'suave' }, `+ ${plata(u.bills_estimate)} en cuentas`)))))))),
  ];
}

const conSigno = (n) => (n < 0 ? `-${plata(-n)}` : plata(n));

/** Con cuánto se cuenta, qué falta pagar y cuánto pasa al mes siguiente. */
function seccionDinero(r) {
  const c = r.cash;
  const este = mesLargo(r.month).split(' ')[0];
  const otro = (n) => mesLargo(sumarMeses(r.month, n)).split(' ')[0];
  if (c.kind === 'sin-saldo') {
    return seccion('Dinero disponible', null, vacio('Anota cuánto tienes en la cuenta. Desde ahí la app suma tus ingresos, resta lo que pagas y te dice cuánto pasa al próximo mes.',
      boton('Anotar mi saldo', () => formSaldo(c))));
  }
  const ingresos = r.incomes.map((i) => h('button', { type: 'button', class: 'fila', onclick: () => formIngreso(r, i) },
    h('span', { class: 'cuerpo' }, h('b', {}, i.detail), h('span', { class: 'suave' }, dia(i.date), c.since && i.date < c.since && ', ya incluido en el saldo')),
    h('span', { class: 'lado num ingreso' }, `+${plata(i.amount)}`)));
  const anotar = boton('Anotar ingreso', () => formIngreso(r));
  if (c.kind === 'fuera') return ingresos.length > 0 && seccion('Ingresos', anotar, lista(ingresos));
  const partes = (filas) => h('dl', { class: 'partes' }, filas.filter(Boolean).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, v))));
  const inicio = c.since ? `Saldo al partir el ${dia(c.since)}` : `Pasó de ${otro(-1)}`;
  let cuerpo;
  if (c.kind === 'actual') {
    const queda = c.end - c.next_pending;
    cuerpo = [
      h('p', { class: 'suave' }, 'Tienes ahora'), h('strong', { class: 'num' }, conSigno(c.now)),
      partes([['Falta pagar, con cuentas estimadas', plata(c.pending)], [`Pasa a ${otro(1)}`, conSigno(c.end)]]),
      c.end < 0 && h('p', { class: 'aviso-dinero' }, `▲ Te faltan ${plata(-c.end)} para pagar todo lo de ${este}.`),
      c.late.amount > 0 && h('p', { class: 'suave' }, `Incluye ${plata(c.late.amount)} atrasados${c.late.bills.length ? `. Cuentas: ${c.late.bills.map((b) => `${b.name} (${mesCorto(b.month)})`).join(', ')}` : ''}.`),
      c.next_pending > 0 && h('p', {}, `Para ${otro(1)} ya tienes ${plata(c.next_pending)} entre tarjetas, cuotas y cuentas. Sin contar el próximo sueldo, ${queda < 0 ? `te faltarían ${plata(-queda)}` : `te quedarían ${plata(queda)}`}.`),
      h('div', { class: 'botones' }, anotar, boton('Corregir saldo', () => formSaldo(c))),
    ];
  } else if (c.kind === 'pasado') {
    cuerpo = [partes([[inicio, conSigno(c.start)], ['Ingresos', plata(c.income)], ['Pagado', plata(c.paid)],
      c.adjust !== 0 && ['Ajuste de saldo', `${c.adjust > 0 ? '+' : ''}${conSigno(c.adjust)}`], [`Pasó a ${otro(1)}`, conSigno(c.end)]]),
    h('p', { class: 'suave' }, 'Cuenta lo pagado en este mes, aunque sea de otro.'), h('div', { class: 'botones' }, anotar)];
  } else {
    cuerpo = [partes([[`Pasa de ${otro(-1)}`, conSigno(c.start)], ['Ingresos anotados', plata(c.income)], ['Falta pagar', plata(c.pending)],
      [c.end < 0 ? 'Te faltarían' : 'Te quedarían', plata(Math.abs(c.end))]]),
    h('p', { class: 'suave' }, 'Es una estimación. Sube cuando anotes el sueldo de este mes.'), h('div', { class: 'botones' }, anotar)];
  }
  return seccion('Dinero disponible', null, h('div', { class: 'panel total dinero' }, cuerpo), ingresos.length > 0 && lista(ingresos));
}

/** Compara el total proyectado (gastos más cuentas por llegar) con el tope. */
function bloqueTope(total, r) {
  const tope = r.limit;
  if (!tope) return h('div', { class: 'tope' }, h('p', { class: 'suave' }, 'Define un tope para que la app te avise antes de pasarte.'), boton('Definir tope', () => formTope()));
  const nivel = nivelTope(total, tope);
  const pct = Math.floor((total / tope) * 100);
  const texto = {
    bien: `Te quedan ${plata(tope - total)}`,
    cerca: total === tope ? 'Llegaste justo al tope' : `Cerca del tope: te quedan ${plata(tope - total)}`,
    pasado: `Te pasas del tope por ${plata(total - tope)}`,
  }[nivel];
  return h('div', { class: `tope ${nivel}` },
    h('div', { class: 'cuerpo' }, h('b', {}, texto),
      h('div', { class: 'medida' }, h('i', { ancho: Math.min(100, pct) })),
      h('span', { class: 'suave' }, `Proyectado: ${pct}% de ${plata(tope)}${r.limit_own ? ', tope sólo de este mes' : ''}`)),
    boton('Cambiar tope', () => formTope(r.month)));
}
function avisoCorto(total, tope) {
  const nivel = nivelTope(total, tope);
  if (nivel === 'pasado') return h('div', {}, h('span', { class: 'estado mal' }, 'Supera el tope'));
  return nivel === 'cerca' && h('div', {}, estado(false, 'Cerca del tope'));
}

function filaTarjeta(c, hoy) {
  let nota = `Compras del ${rango(c)}`;
  if (c.due_date) nota += `. Vence el ${dia(c.due_date)}`;
  const abierta = hoy >= c.desde && hoy <= c.hasta;
  return h('div', { class: 'fila apilada' },
    h('div', { class: 'cuerpo' }, h('b', {}, c.name), h('span', { class: 'suave' }, nota)),
    h('div', { class: 'lado num' }, plata(c.amount),
      h('div', {}, abierta ? estado(true, 'En curso') : c.count > 0 && estado(!c.unpaid, c.unpaid ? 'Por pagar' : 'Pagada'))),
    c.unpaid > 0 && !abierta && hoy > c.hasta && boton('Marcar pagada', accion(() => api('POST', `tarjetas/${c.id}/pago`, { month: mes, paid: true }), `${c.name}: mes pagado`)),
    c.count > 0 && !c.unpaid && boton('Deshacer pago', accion(() => api('POST', `tarjetas/${c.id}/pago`, { month: mes, paid: false }))));
}

function filaCredito(m, hoy) {
  const atrasada = !m.paid_at && m.due_date < hoy;
  return h('div', { class: 'fila apilada' },
    h('div', { class: 'cuerpo' }, h('b', {}, m.detail), h('span', { class: 'suave' }, `Cuota ${m.number} de ${m.installments}. ${atrasada ? 'Venció' : 'Vence'} el ${dia(m.due_date)}`)),
    h('div', { class: 'lado num' }, plata(m.amount), h('div', {}, estado(!!m.paid_at, m.paid_at ? 'Pagada' : atrasada ? 'Atrasada' : 'Por pagar', atrasada))),
    boton(m.paid_at ? 'Deshacer pago' : 'Marcar pagada', accion(() => api('POST', `cuotas/${m.installment_id}`, { paid: !m.paid_at }), !m.paid_at && `${m.detail}: cuota ${m.number} pagada`)));
}

function filaCuenta(b, hoy) {
  const p = b.payment;
  const atrasada = !p && b.due_date && b.due_date < hoy;
  const nota = p ? `Pagada el ${dia(p.date)}${p.card ? ` con ${p.card}` : ''}` : b.due_date ? `${atrasada ? 'Venció' : 'Vence'} el ${dia(b.due_date)}` : b.category;
  return h('div', { class: 'fila apilada' },
    h('div', { class: 'cuerpo' }, h('b', {}, h('a', { href: `#resumen/cuenta-${b.id}`, title: 'Ver evolución' }, b.name)), h('span', { class: 'suave' }, nota)),
    h('div', { class: 'lado num' }, p ? plata(p.amount) : b.estimate ? h('span', { class: 'suave' }, `aprox. ${plata(b.estimate)}`) : null,
      h('div', {}, estado(!!p, p ? 'Pagada' : atrasada ? 'Atrasada' : 'Pendiente', atrasada))),
    !p && boton('Pagar', () => formGasto({ bill_id: b.id, bill_month: mes, card_id: b.card_id, category_id: b.category_id, detail: b.name, amount: b.estimate || null })));
}

function filaMovimiento(m) {
  const extra = m.due_date ? [`vence ${dia(m.due_date)}`, m.category] : [dia(m.date), m.card ?? 'Contado', m.category];
  return h('button', {
    type: 'button', class: 'fila',
    onclick: () => (m.due_date ? formCredito(base.loans.find((l) => l.id === m.expense_id)) : formGasto({ ...m, id: m.expense_id, amount: m.total })),
  },
  h('span', { class: 'cuerpo' }, h('b', {}, m.detail), h('span', { class: 'suave' }, extra.join(', '))),
  h('span', { class: 'lado num' }, h('span', { class: 'gasto' }, `-${plata(m.amount)}`), m.installments > 1 && h('div', { class: 'suave' }, `cuota ${m.number} de ${m.installments}`)));
}

// ---------- Resumen ----------
const compacto = (n) => (n >= 1e6 ? `$${nf.format(Math.round(n / 1e5) / 10)} M` : n >= 1e4 ? `$${nf.format(Math.round(n / 1e3))} mil` : plata(n));
const SIN = 'Sin registro';

function vistaResumen(r) {
  const actual = r.months.at(-1);
  const conTope = r.months.some((m) => m.limit);
  const hay = r.months.some((m) => m.amount != null);
  const grupo = (label, tipo, items) => items.length > 0 && h('optgroup', { label }, items.map((i) => {
    const o = h('option', { value: `${tipo}-${i.id}` }, i.name);
    o.selected = o.value === eleccion;
    return o;
  }));
  const filtro = h('select', { id: 'filtro', onchange: (e) => irAEvolucion(e.target.value) },
    h('option', { value: 'todo' }, 'Todos los gastos'), grupo('Cuentas', 'cuenta', base.bills), grupo('Categorías', 'categoria', base.categories));
  const cuenta = r.type === 'cuenta' && base.bills.find((b) => b.id === r.id);
  const cargar = cuenta && r.months.slice(0, -1).some((m) => m.amount == null)
    && boton('Completar meses anteriores', () => formHistorial(cuenta, r.months));
  const nota = {
    todo: 'Las compras con tarjeta cuentan en el mes en que se facturan.',
    cuenta: 'Cada monto está en el mes que cubre la cuenta, aunque la tarjeta la cobre después.',
    categoria: 'Las compras con tarjeta cuentan en el mes en que se facturan.',
  }[r.type];
  const cifras = [
    ['Este mes', actual.amount == null ? SIN : plata(actual.amount)],
    ['Promedio mensual', r.average == null ? 'Aún sin datos' : plata(r.average), 'Sin contar este mes'],
    ['Mes más alto', r.highest ? plata(r.highest.amount) : SIN, r.highest && mayus(mesLargo(r.highest.month))],
    ['Total 12 meses', plata(r.total)],
  ];
  const ranking = (titulo, tipo, filas) => filas.length > 0 && seccion(titulo, null, lista(filas.map((f) =>
    h('button', { type: 'button', class: 'fila', onclick: () => { irAEvolucion(`${tipo}-${f.id}`); } },
      h('span', { class: 'cuerpo' }, f.name, h('div', { class: 'medida' }, h('i', { ancho: (f.total / filas[0].total) * 100 }))),
      h('span', { class: 'lado num' }, plata(f.total))))));
  return [
    h('div', { class: 'cabeza' }, h('h1', {}, 'Últimos 12 meses')),
    h('div', { class: 'filtro' }, campo('Ver', filtro), r.type !== 'todo' && boton('Ver todos los gastos', () => irAEvolucion('todo'))),
    !hay ? vacio(cuenta ? `${r.name} aún no tiene pagos registrados. Si tienes boletas anteriores, escribe sus montos para ver la evolución.`
      : 'Aún no hay gastos en estos 12 meses.', cargar) : [
      h('dl', { class: 'panel cifras' }, cifras.map(([k, v, n]) => h('div', {}, h('dt', {}, k), h('dd', {}, v), n && h('dd', { class: 'suave' }, n)))),
      h('section', { class: 'panel grafico' },
        h('div', { class: 'cabeza' }, h('div', {}, h('h2', {}, r.type === 'todo' ? 'Gasto por mes' : `${r.name}, por mes`),
          h('p', { class: 'suave' }, `${mayus(mesLargo(r.months[0].month))} a ${mesLargo(actual.month)}`)), cargar),
        grafico(r),
        conTope && h('p', { class: 'leyenda num' }, h('i', { class: 'referencia' }), `Tope mensual. ${actual.limit ? `Este mes: ${plata(actual.limit)}` : 'Este mes no tiene'}`),
        h('p', { class: 'suave' }, nota),
        h('details', {}, h('summary', {}, 'Ver como tabla'), h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Mes'), h('th', { scope: 'col' }, 'Monto'), conTope && h('th', { scope: 'col' }, 'Tope'))),
          h('tbody', {}, [...r.months].reverse().map((m) => h('tr', {}, h('th', { scope: 'row' }, mayus(mesLargo(m.month))),
            h('td', { class: 'num' }, m.amount == null ? SIN : plata(m.amount)),
            conTope && h('td', { class: 'num' }, m.limit ? plata(m.limit) : 'Sin tope'))))))),
      r.type === 'todo' && h('div', { class: 'dos' },
        ranking('Cuentas, total 12 meses', 'cuenta', r.bills), ranking('Categorías, total 12 meses', 'categoria', r.categories)),
    ],
  ];
}

/** Columnas de 12 meses. Cada columna ocupa todo el alto como zona para tocar. */
function grafico(r) {
  const mayor = Math.max(1, ...r.months.map((m) => Math.max(m.amount ?? 0, m.limit ?? 0)));
  const potencia = 10 ** Math.floor(Math.log10(mayor / 4));
  const paso = Math.max(1, [1, 2, 2.5, 5, 10].map((x) => x * potencia).find((x) => x * 4 >= mayor));
  const techo = paso * Math.ceil(mayor / paso);
  const pct = (n) => `${(n / techo) * 100}%`;
  const linea = (n, clase, ...hijos) => { const el = h('div', { class: clase }, ...hijos); el.style.bottom = pct(n); return el; };
  const globo = h('div', { class: 'globo', hidden: true });
  const barras = r.months.map((m, i) => {
    const barra = h('i');
    barra.style.height = pct(m.amount ?? 0);
    const valor = m.amount == null ? SIN : plata(m.amount);
    const mostrar = () => {
      globo.replaceChildren(...[h('b', {}, valor), h('span', {}, mayus(mesLargo(m.month)) + (i === 11 ? ', en curso' : '')),
        m.limit && h('span', {}, `Tope ${plata(m.limit)}`)].filter(Boolean));
      globo.hidden = false;
      globo.style.left = `${((i + 0.5) / 12) * 100}%`;
      globo.style.transform = `translateX(-${(i / 11) * 100}%)`;
    };
    const ocultar = () => { globo.hidden = true; };
    return h('button', {
      type: 'button', class: 'col', 'aria-label': `${mesLargo(m.month)}: ${valor}${m.limit ? `, tope ${plata(m.limit)}` : ''}`,
      onpointerenter: mostrar, onpointerleave: (e) => { if (e.pointerType === 'mouse') ocultar(); }, onfocus: mostrar, onclick: mostrar, onblur: ocultar,
    }, m.amount == null ? h('span', { class: 'nada', 'aria-hidden': 'true' }, '–') : barra);
  });
  return h('div', { class: 'marco-grafico' },
    h('div', { class: 'eje num', 'aria-hidden': 'true' }, Array.from({ length: Math.round(techo / paso) + 1 }, (_, k) => linea(k * paso, 'marca', compacto(k * paso)))),
    h('div', { class: 'trazo' },
      Array.from({ length: Math.round(techo / paso) + 1 }, (_, k) => linea(k * paso, 'guia')),
      h('div', { class: 'cols' }, barras),
      r.months.map((m, i) => {
        if (!m.limit) return null;
        const el = linea(m.limit, 'referencia');
        el.style.left = `${(i / 12) * 100}%`;
        return el;
      }), globo),
    h('div', { class: 'meses', 'aria-hidden': 'true' }, r.months.map((m) => h('span', {}, mesCorto(m.month).slice(0, 3)))));
}

// ---------- Cuotas ----------
const botonesCuota = (cuotas) => h('div', { class: 'cuotas' }, cuotas.map((q) => h('button', {
  type: 'button', class: `cuota num ${q.month === mesDe(hoyLocal()) ? 'actual' : ''}`, 'aria-pressed': String(!!q.paid_at),
  'aria-label': `Cuota ${q.number}, ${mesLargo(q.month)}, ${plata(q.amount)}, ${q.paid_at ? 'pagada' : 'pendiente'}`,
  onclick: accion(() => api('POST', `cuotas/${q.id}`, { paid: !q.paid_at })),
}, h('b', {}, q.paid_at ? `✓ ${q.number}` : q.number), mesCorto(q.month))));

function seccionCreditos() {
  return base.loans.length > 0 && seccion('Créditos', null, h('ul', { class: 'panel' }, base.loans.map((l) => h('li', {}, h('article', { class: 'compra' },
    h('header', {},
      h('div', {}, h('b', {}, l.name), h('div', { class: 'suave' }, l.next
        ? `Próxima: cuota ${l.next.number}, vence el ${dia(l.next.due_date)} ${l.next.due_date.slice(0, 4)}, ${plata(l.next.amount)}` : 'Terminado')),
      h('div', { class: 'num' }, h('b', {}, `${l.paid_count} de ${l.total} pagadas`), h('div', { class: 'suave' }, `Faltan ${plata(l.remaining)}`))),
    h('div', { class: 'medida' }, h('i', { ancho: (l.paid_count / l.total) * 100 })),
    h('details', {}, h('summary', {}, 'Ver cuotas'),
      l.first_number > 1 && h('p', { class: 'suave' }, `Las cuotas 1 a ${l.first_number - 1} se pagaron antes de usar la app.`), botonesCuota(l.cuotas)),
    h('div', { class: 'acciones cuotas' }, boton('Editar crédito', () => formCredito(l))))))));
}

function vistaCuotas(compras) {
  const activas = compras.filter((c) => c.paid_count < c.installments);
  const ver = verTerminadas ? compras : activas;
  const terminadas = compras.length - activas.length;
  return [
    h('div', { class: 'cabeza' }, h('h1', {}, 'Cuotas')),
    seccionCreditos(),
    h('div', { class: 'cabeza seccion' }, h('h2', {}, 'Compras en cuotas'),
      terminadas > 0 && boton(verTerminadas ? 'Ocultar terminadas' : `Ver terminadas (${terminadas})`, () => { verTerminadas = !verTerminadas; pintar(); })),
    activas.length > 0 && h('p', { class: 'cabeza' }, h('span', {}, 'Te falta pagar ', h('b', { class: 'num' }, plata(activas.reduce((s, c) => s + c.remaining, 0))),
      ` en ${plural(activas.length, 'compra', 'compras')}. Toca una cuota para marcarla como pagada.`)),
    ver.length ? h('ul', { class: 'panel' }, ver.map((c) => h('li', {}, h('article', { class: 'compra' },
      h('header', {},
        h('div', {}, h('b', {}, c.detail), h('div', { class: 'suave' }, `${dia(c.date)}, ${c.card ?? 'sin tarjeta'}. Total ${plata(c.amount)}`)),
        h('div', { class: 'num' }, h('b', {}, `${c.paid_count} de ${c.installments} pagadas`), h('div', { class: 'suave' }, `Faltan ${plata(c.remaining)}`))),
      botonesCuota(c.cuotas),
      h('div', { class: 'acciones cuotas' }, boton('Editar compra', () => formGasto(c)))))))
      : vacio('No tienes compras en cuotas pendientes. Al anotar un gasto, elige la cantidad de cuotas y aparecerá aquí.'),
  ];
}

// ---------- Cuentas, tarjetas y ajustes ----------
const FRECUENCIAS = { 1: 'Cada mes', 2: 'Cada 2 meses', 3: 'Cada 3 meses', 6: 'Cada 6 meses', 12: 'Cada año' };

function vistaCuentas() {
  return [
    h('div', { class: 'cabeza' }, h('h1', {}, 'Cuentas mensuales'), boton('Agregar cuenta', () => formCuenta())),
    base.bills.length ? lista(base.bills.map((b) => h('div', { class: 'fila apilada' },
      h('span', { class: 'cuerpo' }, h('b', {}, b.name), h('span', { class: 'suave' }, [b.category, b.every_months > 1 && FRECUENCIAS[b.every_months].toLowerCase(), b.due_day && `vence el día ${b.due_day}${b.due_offset ? `, ${plural(b.due_offset, 'mes', 'meses')} después del cobro` : ''}`,
        base.cards.find((c) => c.id === b.card_id)?.name].filter(Boolean).join(', '))),
      h('span', { class: 'lado num' }, b.active ? (b.estimate ? `aprox. ${plata(b.estimate)}` : '') : h('span', { class: 'suave' }, 'Archivada')),
      h('div', { class: 'acciones' }, b.active && boton('Pagar varios meses', () => formPagos(b)), boton('Ver evolución', () => irAEvolucion(`cuenta-${b.id}`)), boton('Editar', () => formCuenta(b))))))
      : vacio('Aquí van las cuentas que se repiten: luz, internet, gas, agua, teléfono, autopista, tag. Cada mes aparecerán como pendientes hasta que las pagues.'),
  ];
}

function vistaTarjetas() {
  const hoy = hoyLocal();
  return [
    h('div', { class: 'cabeza' }, h('h1', {}, 'Tarjetas'), boton('Agregar tarjeta', () => formTarjeta())),
    base.cards.length ? lista(base.cards.map((c) => {
      const m = mesFacturacion(hoy, c);
      return h('div', { class: 'fila apilada' },
        h('div', { class: 'cuerpo' }, h('b', {}, c.name),
          h('span', { class: 'suave' }, c.active
            ? `Lo que compres hoy entra en ${mesLargo(m)} (${rango(periodo(c, m))})` : 'Archivada')),
        h('div', { class: 'acciones' }, c.active && boton('Cambiar fecha de un mes', () => formCierre(c, m)), boton('Editar', () => formTarjeta(c))));
    })) : vacio('Agrega cada tarjeta con el nombre que quieras, como “Visa Signature”. Nunca se pide el número.'),
    seccion('Créditos', boton('Agregar crédito', () => formCredito()), base.loans.length ? lista(base.loans.map((l) => h('div', { class: 'fila apilada' },
      h('div', { class: 'cuerpo' }, h('b', {}, l.name), h('span', { class: 'suave' }, `${l.paid_count} de ${l.total} pagadas${l.next ? `, próxima el ${dia(l.next.due_date)} ${l.next.due_date.slice(0, 4)}` : ''}`)),
      h('div', { class: 'lado num' }, plata(l.remaining), h('div', { class: 'suave' }, 'por pagar')),
      boton('Editar', () => formCredito(l))))) : vacio('Agrega un crédito para ver cuántas cuotas llevas y cuánto falta.')),
  ];
}

function vistaAjustes() {
  const temas = opciones(window.tema.leer(), [['auto', 'Según el sistema'], ['light', 'Claro'], ['dark', 'Oscuro']]);
  temas.addEventListener('change', () => window.tema.guardar(temas.value));
  return [
    h('div', { class: 'cabeza' }, h('h1', {}, 'Ajustes')),
    seccion('Tope mensual', boton('Ajustar un mes', () => formTope(mesDe(hoyLocal()))), lista([
      ['', 'Todos los meses (por defecto)', base.limits.default],
      ...base.limits.months.map((x) => [x.month, `Sólo ${mesLargo(x.month)}`, x.amount]),
    ].map(([m, nombre, monto]) => h('button', { type: 'button', class: 'fila', onclick: () => formTope(m) },
      h('span', { class: 'cuerpo' }, nombre), h('span', { class: 'lado num' }, monto ? plata(monto) : 'Sin tope'))))),
    seccion('Categorías', boton('Agregar categoría', () => formCategoria()),
      lista(base.categories.map((c) => h('button', { type: 'button', class: 'fila', onclick: () => formCategoria(c) }, h('span', { class: 'cuerpo' }, c.name), h('span', { class: 'suave' }, 'Editar'))))),
    seccion('Apariencia', null, h('div', { class: 'panel vacio' }, campo('Tema', temas, 'Se recuerda sólo en este equipo.'))),
    seccion('Sesión', null, h('div', { class: 'panel vacio' },
      h('p', {}, 'La contraseña se cambia en el servidor con ', h('code', {}, 'npm run clave'), '. Eso también cierra las demás sesiones.'),
      boton('Cerrar sesión', async () => {
        try { await api('DELETE', 'sesion'); vistaEntrar(true); } catch (e) { avisar(e.message); }
      }))),
  ];
}

// ---------- Formularios ----------
const campo = (etiqueta, control, ayuda) => h('label', { class: 'campo' }, h('span', {}, etiqueta), control, ayuda && h('small', { class: 'suave' }, ayuda));
const opciones = (sel, items) => h('select', {}, items.map(([v, t]) => {
  const o = h('option', { value: String(v) }, t);
  o.selected = String(v) === String(sel ?? '');
  return o;
}));
const numero = (v, min, max, req) => h('input', { type: 'number', inputmode: 'numeric', min, max, value: v ?? '', required: !!req });
const soloDigitos = (s) => s.replace(/\D/g, '').slice(0, 12);
const leerMonto = (i) => Number(soloDigitos(i.value));
function inputMonto(v, clase = '') {
  const poner = (s) => (s ? nf.format(Number(s)) : '');
  return h('input', {
    class: `num ${clase}`, inputmode: 'numeric', autocomplete: 'off', value: poner(v ? String(v) : ''), placeholder: '0',
    oninput: (e) => {
      const i = e.target;
      const tras = soloDigitos(i.value.slice(i.selectionStart)).length;
      i.value = poner(soloDigitos(i.value));
      let pos = i.value.length;
      for (let n = tras; n > 0 && pos > 0;) if (/\d/.test(i.value[--pos])) n--;
      i.setSelectionRange(pos, pos);
    },
  });
}
const enteroDe = (i) => (i.value === '' ? null : Number(i.value));

function abrirForm({ titulo, cuerpo, guardar, listo = 'Guardado', borrar, archivar }) {
  const error = h('p', { class: 'error', role: 'alert' });
  const correr = (fn, mensaje) => async (e) => {
    e?.preventDefault();
    if (d.dataset.ocupado) return;
    d.dataset.ocupado = '1';
    error.textContent = '';
    try { await fn(); d.close(); avisar(mensaje); await pintar(); } catch (x) { error.textContent = x.message; }
    delete d.dataset.ocupado;
  };
  let seguro = false;
  const bBorrar = borrar && h('button', {
    type: 'button', class: 'boton peligro', onclick: (e) => {
      if (seguro) return correr(borrar, 'Eliminado')(e);
      seguro = true;
      bBorrar.textContent = 'Sí, eliminar';
    },
  }, 'Eliminar');
  const d = h('dialog', { 'aria-label': titulo, onclose: () => d.remove() },
    h('form', { onsubmit: correr(guardar, listo) }, h('h2', {}, titulo), cuerpo, error,
      h('div', { class: 'pie' }, bBorrar, archivar && h('button', { type: 'button', class: 'boton', onclick: correr(archivar.fn, archivar.listo) }, archivar.texto),
        h('button', { type: 'button', class: 'boton', onclick: () => d.close() }, 'Cancelar'),
        h('button', { class: 'boton principal' }, 'Guardar'))));
  document.body.append(d);
  d.showModal();
}

function formGasto(g = {}) {
  const editando = !!g.id;
  const esCuenta = !!g.bill_id;
  const hoy = hoyLocal();
  const monto = inputMonto(g.amount, 'monto');
  const detalle = h('input', { value: g.detail ?? '', maxlength: 120, required: true, autocomplete: 'off' });
  const fecha = h('input', { type: 'date', value: g.date ?? hoy, required: true });
  const cat = opciones(g.category_id, [...(g.category_id ? [] : [['', 'Elige una']]), ...base.categories.map((c) => [c.id, c.name])]);
  cat.required = true;
  const medio = opciones(g.card_id, [['', 'Efectivo, débito o transferencia'],
    ...base.cards.filter((c) => c.active || c.id === g.card_id).map((c) => [c.id, c.name])]);
  const cuotas = numero(g.installments ?? 1, 1, 72, true);
  const modo = opciones('total', [['total', 'Total'], ['cuota', 'Por cuota']]);
  const pagadas = numero(0, 0, 72);
  const campoModo = campo('El monto es', modo);
  const campoPagadas = campo('Cuotas ya pagadas', pagadas, 'Si la compra es antigua');
  const filaCuotas = h('div', { class: 'par' }, campoModo, !editando && campoPagadas);
  const pista = h('p', { class: 'pista', role: 'status' });

  const pistaTope = h('p', { class: 'pista', role: 'status' });
  const meses = new Map();
  let consulta = 0;
  /** Cómo quedaría contra el tope el mes en que entra este gasto. */
  async function revisarTope(m, n) {
    const mia = ++consulta;
    const suma = Math.ceil(total() / n);
    if (!m || !suma) { pistaTope.textContent = ''; return; }
    if (!meses.has(m)) meses.set(m, api('GET', `mes/${m}`).catch(() => { meses.delete(m); return null; }));
    const r = await meses.get(m);
    if (mia !== consulta) return;
    pistaTope.textContent = '';
    if (!r?.limit) return;
    // No contar dos veces: lo ya guardado de este gasto, ni el estimado de la cuenta que se paga.
    const previo = editando ? r.movements.filter((x) => x.expense_id === g.id).reduce((s, x) => s + x.amount, 0) : 0;
    const estimado = !editando && esCuenta ? r.bills.find((b) => b.id === g.bill_id && !b.payment && g.bill_month === m)?.estimate ?? 0 : 0;
    const queda = r.totals.spent + r.totals.bills_estimate - previo - estimado + suma;
    const nivel = nivelTope(queda, r.limit);
    pistaTope.className = `pista ${nivel}`;
    if (nivel === 'pasado') pistaTope.textContent = `Con este gasto, ${mesLargo(m)} pasa el tope por ${plata(queda - r.limit)}.`;
    if (nivel === 'cerca') pistaTope.textContent = `Con este gasto, a ${mesLargo(m)} le quedan ${plata(r.limit - queda)} antes del tope.`;
  }

  const total = () => leerMonto(monto) * (modo.value === 'cuota' && Number(cuotas.value) > 1 ? Number(cuotas.value) : 1);
  const tarjeta = () => base.cards.find((c) => String(c.id) === medio.value);
  function actualizar() {
    const n = Number(cuotas.value) || 1;
    filaCuotas.hidden = n < 2;
    const t = tarjeta();
    if (!fecha.value) { pista.textContent = ''; revisarTope(null); return; }
    const m = t ? mesFacturacion(fecha.value, t) : g.bill_month ?? mesDe(fecha.value);
    const partes = [];
    if (t) partes.push(`Entra en ${mesLargo(m)}: ${t.name} factura el ${dia(fechaCierre(t, mesDe(fecha.value)))}.`);
    else if (esCuenta) partes.push(`Se cuenta en ${mesLargo(m)}, el mes de esta cuenta.`);
    if (n > 1) partes.push(`${n} cuotas${total() ? ` de ${plata(Math.floor(total() / n))} aprox.` : ''}, de ${mesLargo(m)} a ${mesLargo(sumarMeses(m, n - 1))}.`);
    pista.textContent = partes.join(' ');
    revisarTope(m, n);
  }

  abrirForm({
    titulo: editando ? 'Editar gasto' : esCuenta ? `Pagar ${g.detail}, ${mesLargo(g.bill_month)}` : 'Anotar gasto',
    cuerpo: [
      campo('Monto', monto), campo('Detalle', detalle),
      h('div', { class: 'par' }, campo('Fecha', fecha), campo('Categoría', cat)),
      campo('Pagado con', medio),
      !esCuenta && campo('Cantidad de cuotas', cuotas),
      !esCuenta && filaCuotas, pista, pistaTope,
      esCuenta && !editando && h('div', {}, boton('Pagar varios meses', (e) => {
        e.currentTarget.closest('dialog').close();
        formPagos(base.bills.find((b) => b.id === g.bill_id));
      })),
    ],
    listo: editando ? 'Gasto actualizado' : 'Gasto anotado',
    guardar: async () => {
      if (!total()) { monto.focus(); throw new Error('Escribe el monto.'); }
      const n = esCuenta ? 1 : Number(cuotas.value);
      const datos = {
        date: fecha.value, detail: detalle.value, amount: total(), category_id: Number(cat.value),
        card_id: medio.value ? Number(medio.value) : null, installments: n,
      };
      if (editando) return api('PUT', `gastos/${g.id}`, datos);
      if (n > 1) datos.paid_count = Number(pagadas.value) || 0;
      if (esCuenta) Object.assign(datos, { bill_id: g.bill_id, bill_month: g.bill_month });
      return api('POST', 'gastos', datos);
    },
    borrar: editando && (() => api('DELETE', `gastos/${g.id}`)),
  });
  for (const c of [monto, fecha, medio, cuotas, modo]) c.addEventListener('input', actualizar);
  actualizar();
}

function formSaldo(c) {
  const monto = inputMonto(c.now > 0 ? c.now : null, 'monto');
  abrirForm({
    titulo: c.kind === 'sin-saldo' ? 'Anotar mi saldo' : 'Corregir saldo',
    cuerpo: [campo('¿Cuánto tienes ahora en la cuenta?', monto),
      h('p', { class: 'pista' }, 'Antes marca como pagado lo que ya pagaste, para no restarlo de nuevo. Escribe el saldo real, con el sueldo incluido si ya llegó.')],
    listo: 'Saldo guardado',
    guardar: () => {
      if (!soloDigitos(monto.value)) throw new Error('Escribe el saldo. Si no te queda nada, pon 0.');
      return api('PUT', 'saldo', { amount: leerMonto(monto) });
    },
  });
}

function formIngreso(r, i) {
  const c = r.cash;
  const hoy = hoyLocal();
  const monto = inputMonto(i?.amount, 'monto');
  const detalle = h('input', { value: i?.detail ?? 'Sueldo', maxlength: 120, required: true, autocomplete: 'off' });
  const fecha = h('input', { type: 'date', value: i?.date ?? (r.month === mesDe(hoy) ? hoy : `${r.month}-01`), required: true });
  const incluido = opciones('', [['', 'Elige una'], ['no', 'No, se suma al saldo'], ['si', 'Sí, ya estaba incluido']]);
  const pregunta = campo('¿Ya estaba en el saldo que anotaste ese día?', incluido);
  const mismoDia = () => !i && !!c.balance_date && fecha.value === c.balance_date;
  const alCambiar = () => { pregunta.hidden = !mismoDia(); incluido.required = mismoDia(); };
  fecha.addEventListener('input', alCambiar);
  alCambiar();
  abrirForm({
    titulo: i ? 'Editar ingreso' : 'Anotar ingreso',
    cuerpo: [campo('Monto', monto), campo('Detalle', detalle), campo('Fecha en que lo recibiste', fecha), pregunta],
    listo: 'Ingreso guardado',
    guardar: () => {
      if (!leerMonto(monto)) { monto.focus(); throw new Error('Escribe el monto.'); }
      const datos = { date: fecha.value, detail: detalle.value, amount: leerMonto(monto) };
      return i ? api('PUT', `ingresos/${i.id}`, datos) : api('POST', 'ingresos', { ...datos, included: mismoDia() && incluido.value === 'si' });
    },
    borrar: i && (() => api('DELETE', `ingresos/${i.id}`)),
  });
}

/** Tope por defecto o de un mes. Sin `elegido`, parte en el por defecto. */
function formTope(elegido) {
  const { default: general, months: propios } = base.limits;
  const propio = (m) => propios.find((x) => x.month === m)?.amount;
  const actual = mesDe(hoyLocal());
  const meses = [...new Set([...Array.from({ length: 37 }, (_, i) => sumarMeses(actual, i - 12)), ...propios.map((x) => x.month), ...(elegido ? [elegido] : [])])].sort();
  const alcance = opciones(elegido, [['', 'Todos los meses (por defecto)'],
    ...meses.map((m) => [m, `Sólo ${mesLargo(m)}${propio(m) ? ` (${plata(propio(m))})` : ''}`])]);
  const monto = inputMonto(null, 'monto');
  const pista = h('p', { class: 'pista' });
  const quitar = h('span');
  const mesElegido = () => alcance.value || null;
  const alCambiar = () => {
    const m = mesElegido();
    const valor = (m && propio(m)) || general;
    monto.value = valor ? nf.format(valor) : '';
    pista.textContent = !m ? 'Rige en todos los meses, también los pasados, salvo los que tengan un tope propio.'
      : general ? `Los meses sin tope propio siguen en ${plata(general)}.` : 'Los meses sin tope propio siguen sin aviso.';
    quitar.textContent = m && general ? 'Usar el por defecto' : 'Quitar tope';
    quitar.parentElement.hidden = !(m ? propio(m) : general);
  };
  abrirForm({
    titulo: 'Tope mensual',
    cuerpo: [campo('Se aplica a', alcance), campo('Máximo que quieres gastar', monto), pista],
    listo: 'Tope guardado',
    guardar: () => {
      if (!leerMonto(monto)) throw new Error('Escribe el monto del tope.');
      return api('PUT', 'tope', { amount: leerMonto(monto), month: mesElegido() });
    },
    archivar: { texto: quitar, listo: 'Tope quitado', fn: () => api('PUT', 'tope', { amount: null, month: mesElegido() }) },
  });
  alcance.addEventListener('change', alCambiar);
  alCambiar();
}

function formTarjeta(t) {
  const nombre = h('input', { value: t?.name ?? '', maxlength: 60, required: true, placeholder: 'Visa Signature', autocomplete: 'off' });
  const cierre = numero(t?.closing_day, 1, 31, true);
  const pago = numero(t?.due_day, 1, 31);
  const datos = () => ({ name: nombre.value, closing_day: enteroDe(cierre), due_day: enteroDe(pago) });
  abrirForm({
    titulo: t ? 'Editar tarjeta' : 'Agregar tarjeta',
    cuerpo: [
      campo('Nombre', nombre, 'Sólo para reconocerla. No escribas el número.'),
      h('div', { class: 'par' }, campo('Día de facturación', cierre), campo('Día de pago', pago, 'Opcional')),
      h('p', { class: 'pista' }, t ? 'Si cambias el día de facturación, rige desde este mes. Los meses anteriores no se mueven.'
        : 'Las compras hasta el día de facturación cuentan en ese mes. Las posteriores pasan al siguiente.'),
    ],
    guardar: () => (t ? api('PUT', `tarjetas/${t.id}`, datos()) : api('POST', 'tarjetas', datos())),
    borrar: t && (() => api('DELETE', `tarjetas/${t.id}`)),
    archivar: t && { texto: t.active ? 'Archivar' : 'Reactivar', listo: t.active ? 'Tarjeta archivada' : 'Tarjeta reactivada', fn: () => api('PUT', `tarjetas/${t.id}`, { ...datos(), active: !t.active }) },
  });
}

function formCredito(l) {
  const nombre = h('input', { value: l?.name ?? '', maxlength: 60, required: true, autocomplete: 'off' });
  const cat = opciones(l?.category_id, base.categories.map((c) => [c.id, c.name]));
  const valor = inputMonto(l?.amount);
  const ultima = inputMonto(l && l.last_amount !== l.amount ? l.last_amount : null);
  const total = numero(null, 1, 480, !l);
  const pagadas = numero(0, 0, 479, !l);
  const vence = h('input', { type: 'date', value: l?.next?.due_date ?? '', required: true });
  const terminado = l && !l.next;
  abrirForm({
    titulo: l ? 'Editar crédito' : 'Agregar crédito',
    cuerpo: terminado ? h('p', {}, `${l.name} ya está pagado por completo.`) : [
      campo('Nombre', nombre), campo('Categoría', cat),
      h('div', { class: 'par' }, campo('Valor de la cuota', valor), campo('Última cuota', ultima, 'Si es distinta')),
      !l && h('div', { class: 'par' }, campo('Cuotas en total', total), campo('Ya pagadas', pagadas)),
      campo(l ? `Vencimiento de la cuota ${l.next.number}` : 'Próximo vencimiento', vence),
      h('p', { class: 'pista' }, l ? 'Los cambios se aplican a las cuotas sin pagar.' : 'Las cuotas ya pagadas cuentan en el avance, pero no se suman a meses anteriores.'),
    ],
    guardar: () => {
      if (terminado) return null;
      const datos = { name: nombre.value, category_id: Number(cat.value), amount: leerMonto(valor), last_amount: leerMonto(ultima) || null, next_due: vence.value };
      return l ? api('PUT', `creditos/${l.id}`, datos) : api('POST', 'creditos', { ...datos, total: enteroDe(total), paid_count: enteroDe(pagadas) });
    },
    borrar: l && (() => api('DELETE', `creditos/${l.id}`)),
  });
}

function formCierre(t, inicial) {
  const actual = mesDe(hoyLocal());
  const cual = opciones(inicial, [-2, -1, 0, 1, 2, 3].map((n) => sumarMeses(actual, n)).map((m) => [m, mayus(mesLargo(m))]));
  const diaI = numero(null, 1, 31);
  const cargar = () => { diaI.value = t.closings[cual.value] ?? t.closing_day; };
  cual.addEventListener('input', cargar);
  cargar();
  abrirForm({
    titulo: `Facturación de ${t.name}`,
    cuerpo: [
      h('p', { class: 'suave' }, `Úsalo si el banco corre la fecha un mes. El día habitual es el ${t.closing_day}; las compras se reubican solas.`),
      h('div', { class: 'par' }, campo('Mes', cual), campo('Día de facturación', diaI, 'Vacío vuelve al habitual')),
    ],
    guardar: () => {
      const d = enteroDe(diaI);
      return api('POST', `tarjetas/${t.id}/cierre`, { month: cual.value, day: d === t.closing_day ? null : d });
    },
  });
}

function formCuenta(b) {
  const nombre = h('input', { value: b?.name ?? '', maxlength: 60, required: true, placeholder: 'Luz casa', autocomplete: 'off' });
  const cat = opciones(b?.category_id, base.categories.map((c) => [c.id, c.name]));
  const vence = numero(b?.due_day, 1, 31);
  const est = inputMonto(b?.estimate);
  const actual = mesDe(hoyLocal());
  const cada = opciones(b?.every_months ?? 1, Object.entries(FRECUENCIAS));
  const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(actual, i));
  if (b && !meses.includes(b.start_month)) meses.unshift(b.start_month);
  const inicio = opciones(b?.start_month ?? actual, meses.map((m) => [m, mayus(mesLargo(m))]));
  const plazo = opciones(b?.due_offset ?? 0, Array.from({ length: 12 }, (_, i) => [i, i ? `+${plural(i, 'mes', 'meses')}` : 'Mismo mes']));
  const tarjetaFija = opciones(b?.card_id, [['', 'Sin tarjeta'], ...base.cards.filter((c) => c.active || c.id === b?.card_id).map((c) => [c.id, c.name])]);
  const datos = () => ({
    name: nombre.value, category_id: Number(cat.value), due_day: enteroDe(vence), estimate: leerMonto(est),
    every_months: Number(cada.value), start_month: inicio.value, due_offset: Number(plazo.value), card_id: tarjetaFija.value ? Number(tarjetaFija.value) : null,
  });
  abrirForm({
    titulo: b ? 'Editar cuenta' : 'Agregar cuenta',
    cuerpo: [
      campo('Nombre', nombre), campo('Categoría', cat),
      h('div', { class: 'par' }, campo('Día de vencimiento', vence, 'Opcional'), campo('Monto aproximado', est, 'Para proyectar el mes')),
      h('div', { class: 'par' }, campo('Se cobra', cada), campo('Desde', inicio)),
      h('div', { class: 'par' }, campo('Vence', plazo), campo('Se paga con', tarjetaFija)),
    ],
    guardar: () => (b ? api('PUT', `cuentas/${b.id}`, datos()) : api('POST', 'cuentas', datos())),
    borrar: b && (() => api('DELETE', `cuentas/${b.id}`)),
    archivar: b && { texto: b.active ? 'Archivar' : 'Reactivar', listo: b.active ? 'Cuenta archivada' : 'Cuenta reactivada', fn: () => api('PUT', `cuentas/${b.id}`, { ...datos(), active: !b.active }) },
  });
}

/** Un pago que cubre varios meses de una cuenta, atrasados o por adelantado. */
async function formPagos(b) {
  let meses;
  try { meses = await api('GET', `cuentas/${b.id}/pagos`); } catch (e) { avisar(e.message); return; }
  if (!meses.length) { avisar(`${b.name} no tiene meses por pagar`); return; }
  const actual = mesDe(hoyLocal());
  const marcas = meses.map((m, i) => ({ mes: m, caja: h('input', { type: 'checkbox', checked: m <= actual || i === 0 }) }));
  const elegidos = () => marcas.filter((x) => x.caja.checked).map((x) => x.mes);
  const monto = inputMonto(b.estimate, 'monto');
  const modo = opciones('mes', [['mes', 'Por cada mes'], ['total', 'Total']]);
  const fecha = h('input', { type: 'date', value: hoyLocal(), required: true });
  const medio = opciones(b.card_id, [['', 'Efectivo, débito o transferencia'],
    ...base.cards.filter((c) => c.active || c.id === b.card_id).map((c) => [c.id, c.name])]);
  const pista = h('p', { class: 'pista', role: 'status' });
  const total = () => leerMonto(monto) * (modo.value === 'mes' ? elegidos().length : 1);
  const actualizar = () => {
    const n = elegidos().length;
    const t = base.cards.find((c) => String(c.id) === medio.value);
    if (!n || !total() || !fecha.value) { pista.textContent = ''; return; }
    pista.textContent = `Pagas ${plata(total())} por ${plural(n, 'mes', 'meses')}${modo.value === 'total' && n > 1 ? `, ${plata(Math.floor(total() / n))} aprox. cada uno` : ''}. `
      + (t ? `Todo entra en ${mesLargo(mesFacturacion(fecha.value, t))}, cuando lo factura ${t.name}.` : 'Cada parte se cuenta en el mes que cubre.');
  };
  const grupo = h('fieldset', { class: 'meses-pago' }, h('legend', {}, 'Meses que cubre'),
    marcas.map((x) => h('label', {}, x.caja, h('span', {}, mayus(mesLargo(x.mes)), x.mes < actual && ' (atrasado)'))));
  abrirForm({
    titulo: `Pagar ${b.name}`,
    cuerpo: [grupo, campo('Monto', monto), h('div', { class: 'par' }, campo('El monto es', modo), campo('Fecha de pago', fecha)), campo('Pagado con', medio), pista],
    listo: 'Pago registrado',
    guardar: () => {
      if (!elegidos().length) throw new Error('Elige al menos un mes.');
      if (!total()) { monto.focus(); throw new Error('Escribe el monto.'); }
      return api('POST', `cuentas/${b.id}/pagos`, { months: elegidos(), amount: total(), date: fecha.value, card_id: medio.value ? Number(medio.value) : null });
    },
  });
  for (const c of [grupo, monto, modo, fecha, medio]) c.addEventListener('input', actualizar);
  actualizar();
}

function formHistorial(b, meses) {
  const faltan = meses.slice(0, -1).filter((m) => m.amount == null).reverse().map((m) => ({ month: m.month, monto: inputMonto() }));
  abrirForm({
    titulo: `${b.name}: meses anteriores`,
    cuerpo: [
      h('p', { class: 'suave' }, 'Escribe lo que pagaste cada mes y deja en blanco los que no sepas. Se guardan como pagos al contado y se suman al gasto de esos meses.'),
      h('div', { class: 'par' }, faltan.map((f) => campo(mayus(mesLargo(f.month)), f.monto))),
    ],
    listo: 'Meses anteriores guardados',
    guardar: () => {
      const months = Object.fromEntries(faltan.filter((f) => leerMonto(f.monto)).map((f) => [f.month, leerMonto(f.monto)]));
      return api('POST', `cuentas/${b.id}/historial`, { months });
    },
  });
}

function formCategoria(c) {
  const nombre = h('input', { value: c?.name ?? '', maxlength: 40, required: true, autocomplete: 'off' });
  abrirForm({
    titulo: c ? 'Editar categoría' : 'Agregar categoría',
    cuerpo: campo('Nombre', nombre),
    guardar: () => (c ? api('PUT', `categorias/${c.id}`, { name: nombre.value }) : api('POST', 'categorias', { name: nombre.value })),
    borrar: c && (() => api('DELETE', `categorias/${c.id}`)),
  });
}

// ---------- Entrada ----------
function vistaEntrar(configurada, mensaje = '') {
  turno++;
  document.querySelectorAll('dialog').forEach((d) => d.close());
  const clave = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const error = h('p', { class: 'error', role: 'alert' }, mensaje);
  $app.replaceChildren(h('main', { class: 'entrada' },
    h('img', { src: '/icons/192.png', alt: '' }), h('h1', {}, 'Gastos'),
    configurada ? h('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        const b = e.target.querySelector('button');
        b.disabled = true;
        error.textContent = '';
        try { await api('POST', 'sesion', { password: clave.value }); $app.replaceChildren(); leerRuta(); await pintar(); } catch (x) { error.textContent = x.message; }
        b.disabled = false;
      },
    }, campo('Contraseña', clave), error, h('button', { class: 'boton principal' }, 'Entrar'))
      : h('p', {}, 'Falta crear la contraseña. En el servidor, dentro de la carpeta de la app, ejecuta ', h('code', {}, 'npm run clave'), ' y recarga esta página.')));
  if (configurada) clave.focus();
}

async function iniciar() {
  leerRuta();
  try {
    const s = await api('GET', 'sesion');
    if (s.ok) await pintar(); else vistaEntrar(s.configurada);
  } catch (e) {
    $app.replaceChildren(h('main', { class: 'entrada' }, h('h1', {}, 'Gastos'), h('p', {}, e.message), h('button', { class: 'boton', onclick: iniciar }, 'Reintentar')));
  }
}
addEventListener('hashchange', () => { if (!document.querySelector('.entrada')) { leerRuta(); scrollTo(0, 0); pintar(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
iniciar();
