// Copia consistente de la base, segura aunque la app esté corriendo. Conserva las últimas 30.
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const { DB_PATH = './data/gastos.db', RESPALDOS = './respaldos' } = process.env;
if (!existsSync(DB_PATH)) { console.error(`No existe ${DB_PATH}`); process.exit(1); }
mkdirSync(RESPALDOS, { recursive: true, mode: 0o700 });
const destino = join(RESPALDOS, `gastos-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
const db = new DatabaseSync(DB_PATH);
db.prepare('VACUUM INTO ?').run(destino);
db.close();
chmodSync(destino, 0o600);
const copias = readdirSync(RESPALDOS).filter((f) => /^gastos-.*\.db$/.test(f)).sort();
copias.slice(0, -30).forEach((f) => rmSync(join(RESPALDOS, f)));
console.log(`Respaldo listo: ${destino}`);
