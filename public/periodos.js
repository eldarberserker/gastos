// Reglas de fechas y facturación. Lo usan el servidor y el navegador,
// para que el aviso del formulario y el cálculo guardado nunca difieran.
// Fechas: 'YYYY-MM-DD'. Meses: 'YYYY-MM'.

const pad = (n) => String(n).padStart(2, '0');

export const mesDe = (fecha) => fecha.slice(0, 7);

export function diasDelMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function sumarMeses(mes, n) {
  const [y, m] = mes.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** ¿Toca cobro en este mes? cada = meses entre cobros, contados desde inicio. */
export function tocaCobro(inicio, cada, mes) {
  const n = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
  const distancia = n(mes) - n(inicio);
  return distancia >= 0 && distancia % cada === 0;
}

export function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Un día 31 en un mes corto pasa a ser el último día de ese mes. */
export const fechaEnMes = (mes, dia) => `${mes}-${pad(Math.min(dia, diasDelMes(mes)))}`;

/** tarjeta: { closing_day, closings: { 'YYYY-MM': día } } */
export const fechaCierre = (tarjeta, mes) =>
  fechaEnMes(mes, tarjeta.closings?.[mes] ?? tarjeta.closing_day);

/** El día de facturación todavía entra en el mes; desde el siguiente, es del próximo. */
export function mesFacturacion(fecha, tarjeta) {
  const mes = mesDe(fecha);
  if (!tarjeta) return mes;
  return fecha <= fechaCierre(tarjeta, mes) ? mes : sumarMeses(mes, 1);
}

export function periodo(tarjeta, mes) {
  return {
    desde: sumarDias(fechaCierre(tarjeta, sumarMeses(mes, -1)), 1),
    hasta: fechaCierre(tarjeta, mes),
  };
}

export function fechaVencimiento(tarjeta, mes) {
  if (!tarjeta.due_day) return null;
  const mismoMes = fechaEnMes(mes, tarjeta.due_day);
  return mismoMes > fechaCierre(tarjeta, mes)
    ? mismoMes
    : fechaEnMes(sumarMeses(mes, 1), tarjeta.due_day);
}

/** Reparte sin perder pesos: el sobrante va en las primeras cuotas. */
export function repartir(total, n) {
  const base = Math.floor(total / n);
  const resto = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0));
}

/** Desde este porcentaje del tope se avisa. */
export const AVISO_TOPE = 80;

export function nivelTope(total, tope) {
  if (!tope) return null;
  if (total > tope) return 'pasado';
  return total * 100 >= tope * AVISO_TOPE ? 'cerca' : 'bien';
}

export function esFecha(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= diasDelMes(v.slice(0, 7));
}

export const esMes = (v) => typeof v === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);

export function hoyLocal(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
