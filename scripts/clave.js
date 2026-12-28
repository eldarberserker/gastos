// Crea o cambia la contraseña y cierra todas las sesiones abiertas.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { abrirDb } from '../src/db.js';
import { crearAuth, LARGO_MINIMO } from '../src/auth.js';

const mudo = new Writable({ write: (_c, _e, cb) => cb() });
const rl = createInterface({ input: process.stdin, output: mudo, terminal: process.stdin.isTTY });
const lineas = rl[Symbol.asyncIterator]();
const pedir = async (t) => { process.stdout.write(t); const { value } = await lineas.next(); process.stdout.write('\n'); return value ?? ''; };

try {
  const a = await pedir(`Contraseña nueva (mínimo ${LARGO_MINIMO} caracteres, no se muestra): `);
  if (a !== await pedir('Repítela: ')) throw new Error('No coinciden.');
  await crearAuth(abrirDb(process.env.DB_PATH ?? './data/gastos.db')).fijarClave(a);
  console.log('Contraseña guardada.');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
rl.close();
