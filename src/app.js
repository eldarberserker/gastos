import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearAuth, DURACION_S } from './auth.js';
import { crearStore, ErrorUsuario } from './store.js';

const PUBLICO = fileURLToPath(new URL('../public/', import.meta.url));
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
const SEGURIDAD = {
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

// Sólo se sirve lo que existe en public/ al arrancar: ninguna ruta de la URL toca el disco.
function cargarEstaticos() {
  const m = new Map();
  for (const f of readdirSync(PUBLICO, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !TIPOS[extname(f.name)]) continue;
    const ruta = join(f.parentPath, f.name);
    m.set('/' + ruta.slice(PUBLICO.length), { tipo: TIPOS[extname(f.name)], datos: readFileSync(ruta) });
  }
  m.set('/', m.get('/index.html'));
  return m;
}

async function leerJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new ErrorUsuario('Se esperaba JSON.', 415);
  let largo = 0;
  const partes = [];
  for await (const p of req) {
    largo += p.length;
    if (largo > 64 * 1024) throw new ErrorUsuario('Solicitud demasiado grande.', 413);
    partes.push(p);
  }
  try {
    const v = JSON.parse(Buffer.concat(partes).toString('utf8'));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* cae al error de abajo */ }
  throw new ErrorUsuario('JSON inválido.');
}

export function crearApp(db, { confiarProxy = false, cookieSegura = false, hoy } = {}) {
  const auth = crearAuth(db);
  const s = crearStore(db, hoy);
  const estaticos = cargarEstaticos();

  const rutas = [
    ['GET', /^\/api\/base$/, () => ({ cards: s.tarjetas(), categories: s.categorias(), bills: s.cuentas(), loans: s.creditos(), limits: s.topes() })],
    ['GET', /^\/api\/mes\/([\d-]+)$/, (_, mes) => s.resumen(mes)],
    ['GET', /^\/api\/evolucion$/, () => s.evolucion('todo')],
    ['GET', /^\/api\/evolucion\/(cuenta|categoria)\/(\d+)$/, (_, tipo, id) => s.evolucion(tipo, +id)],
    ['POST', /^\/api\/cuentas\/(\d+)\/historial$/, (d, id) => { s.cargarHistorial(+id, d); }],
    ['GET', /^\/api\/cuentas\/(\d+)\/pagos$/, (_, id) => s.mesesPorPagar(+id)],
    ['POST', /^\/api\/cuentas\/(\d+)\/pagos$/, (d, id) => { s.pagarMeses(+id, d); }],
    ['PUT', /^\/api\/tope$/, (d) => { s.fijarTope(d); }],
    ['PUT', /^\/api\/saldo$/, (d) => { s.fijarSaldo(d); }],
    ['POST', /^\/api\/ingresos$/, (d) => ({ id: s.guardarIngreso(null, d) })],
    ['PUT', /^\/api\/ingresos\/(\d+)$/, (d, id) => { s.guardarIngreso(+id, d); }],
    ['DELETE', /^\/api\/ingresos\/(\d+)$/, (_, id) => { s.borrarIngreso(+id); }],
    ['GET', /^\/api\/compras$/, () => s.compras()],
    ['POST', /^\/api\/gastos$/, (d) => ({ id: s.guardarGasto(null, d) })],
    ['PUT', /^\/api\/gastos\/(\d+)$/, (d, id) => { s.guardarGasto(+id, d); }],
    ['DELETE', /^\/api\/gastos\/(\d+)$/, (_, id) => { s.borrarGasto(+id); }],
    ['POST', /^\/api\/cuotas\/(\d+)$/, (d, id) => { s.marcarCuota(+id, d); }],
    ['POST', /^\/api\/creditos$/, (d) => ({ id: s.crearCredito(d) })],
    ['PUT', /^\/api\/creditos\/(\d+)$/, (d, id) => { s.editarCredito(+id, d); }],
    ['DELETE', /^\/api\/creditos\/(\d+)$/, (_, id) => { s.borrarCredito(+id); }],
    ['POST', /^\/api\/tarjetas$/, (d) => ({ id: s.crearTarjeta(d) })],
    ['PUT', /^\/api\/tarjetas\/(\d+)$/, (d, id) => { s.editarTarjeta(+id, d); }],
    ['DELETE', /^\/api\/tarjetas\/(\d+)$/, (_, id) => { s.borrarTarjeta(+id); }],
    ['POST', /^\/api\/tarjetas\/(\d+)\/cierre$/, (d, id) => { s.fijarCierre(+id, d); }],
    ['POST', /^\/api\/tarjetas\/(\d+)\/pago$/, (d, id) => { s.pagarTarjeta(+id, d); }],
    ['POST', /^\/api\/categorias$/, (d) => ({ id: s.crearCategoria(d) })],
    ['PUT', /^\/api\/categorias\/(\d+)$/, (d, id) => { s.editarCategoria(+id, d); }],
    ['DELETE', /^\/api\/categorias\/(\d+)$/, (_, id) => { s.borrarCategoria(+id); }],
    ['POST', /^\/api\/cuentas$/, (d) => ({ id: s.crearCuenta(d) })],
    ['PUT', /^\/api\/cuentas\/(\d+)$/, (d, id) => { s.editarCuenta(+id, d); }],
    ['DELETE', /^\/api\/cuentas\/(\d+)$/, (_, id) => { s.borrarCuenta(+id); }],
  ];

  const cookie = (valor, edad) =>
    `sesion=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${edad}${cookieSegura ? '; Secure' : ''}`;
  const tokenDe = (req) => /(?:^|;\s*)sesion=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
  // El proxy agrega la IP real al final; lo anterior lo puede inventar el cliente.
  const ipDe = (req) => (confiarProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

  async function atender(req, res) {
    const json = (status, datos, extra = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
      res.end(JSON.stringify(datos ?? { ok: true }));
    };
    for (const [k, v] of Object.entries(SEGURIDAD)) res.setHeader(k, v);
    const ruta = req.url.split('?')[0];

    if (!ruta.startsWith('/api/')) {
      const f = estaticos.get(ruta);
      if (!f || !['GET', 'HEAD'].includes(req.method)) return json(404, { error: 'No encontrado.' });
      res.writeHead(200, { 'Content-Type': f.tipo, 'Cache-Control': 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : f.datos);
    }
    try {
      if (req.method !== 'GET' && ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) {
        throw new ErrorUsuario('Origen no permitido.', 403);
      }
      const token = tokenDe(req);
      if (ruta === '/api/sesion') {
        if (req.method === 'GET') return json(200, { ok: auth.valida(token), configurada: auth.configurada() });
        if (req.method === 'DELETE') { auth.salir(token); return json(200, null, { 'Set-Cookie': cookie('', 0) }); }
        if (req.method === 'POST') {
          const r = await auth.entrar((await leerJson(req)).password, ipDe(req));
          if (r.bloqueado) throw new ErrorUsuario('Demasiados intentos. Prueba de nuevo en 15 minutos.', 429);
          if (!r.token) throw new ErrorUsuario('Contraseña incorrecta.', 401);
          return json(200, null, { 'Set-Cookie': cookie(r.token, DURACION_S) });
        }
      }
      if (!auth.valida(token)) throw new ErrorUsuario('Tu sesión terminó. Entra de nuevo.', 401);
      for (const [metodo, patron, fn] of rutas) {
        const m = metodo === req.method && patron.exec(ruta);
        if (m) {
          const datos = ['POST', 'PUT'].includes(metodo) ? await leerJson(req) : null;
          return json(200, fn(datos, ...m.slice(1)));
        }
      }
      throw new ErrorUsuario('No encontrado.', 404);
    } catch (e) {
      if (e instanceof ErrorUsuario) return json(e.status, { error: e.message });
      console.error(e);
      return json(500, { error: 'Error interno. Revisa el registro del servidor.' });
    }
  }

  return { server: createServer(atender), auth, store: s };
}
