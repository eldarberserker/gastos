import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const PARAMS = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
export const LARGO_MINIMO = 12;
export const DURACION_S = 30 * 24 * 3600;
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

const sha = (t) => createHash('sha256').update(t).digest('hex');

export function crearAuth(db) {
  const leer = () => db.prepare("SELECT value FROM settings WHERE key='password'").get()?.value;
  const fallos = new Map();

  async function fijarClave(clave) {
    if (typeof clave !== 'string' || clave.length < LARGO_MINIMO) {
      throw new Error(`La contraseña debe tener al menos ${LARGO_MINIMO} caracteres.`);
    }
    const sal = randomBytes(16);
    const hash = await scrypt(clave, sal, 32, PARAMS);
    db.prepare("INSERT INTO settings VALUES ('password', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
      .run(`${sal.toString('hex')}:${hash.toString('hex')}`);
    db.exec('DELETE FROM sessions');
  }

  async function verificar(clave) {
    const guardado = leer();
    if (!guardado || typeof clave !== 'string' || clave.length > 1024) return false;
    const [sal, hash] = guardado.split(':').map((h) => Buffer.from(h, 'hex'));
    return timingSafeEqual(hash, await scrypt(clave, sal, 32, PARAMS));
  }

  /** Devuelve { token } o { bloqueado } o {}. */
  async function entrar(clave, ip) {
    const ahora = Date.now();
    for (const [k, f] of fallos) if (f.hasta < ahora) fallos.delete(k);
    const f = fallos.get(ip) ?? { n: 0, hasta: 0 };
    if (f.n >= MAX_FALLOS) return { bloqueado: true };
    // Se cuenta antes de verificar, para que intentos simultáneos no se salten el límite.
    fallos.set(ip, { n: f.n + 1, hasta: ahora + BLOQUEO_MS });
    if (!(await verificar(clave))) return {};
    fallos.delete(ip);
    const token = randomBytes(32).toString('base64url');
    const s = Math.floor(ahora / 1000);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(s);
    db.prepare('INSERT INTO sessions VALUES (?, ?)').run(sha(token), s + DURACION_S);
    return { token };
  }

  const valida = (token) => !!token && !!db.prepare('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at > ?')
    .get(sha(token), Math.floor(Date.now() / 1000));
  const salir = (token) => token && db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(token));

  return { fijarClave, entrar, valida, salir, configurada: () => !!leer() };
}
