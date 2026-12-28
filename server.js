process.env.TZ ||= 'America/Santiago';
import { abrirDb } from './src/db.js';
import { crearApp } from './src/app.js';

const { DB_PATH = './data/gastos.db', PORT = '4080', HOST = '127.0.0.1', DETRAS_DE_PROXY } = process.env;
const proxy = DETRAS_DE_PROXY === '1';
const db = abrirDb(DB_PATH);
const { server, auth } = crearApp(db, { confiarProxy: proxy, cookieSegura: proxy });

server.listen(Number(PORT), HOST, () => {
  console.log(`Gastos en http://${HOST}:${PORT}`);
  if (!auth.configurada()) console.log('Falta crear la contraseña: npm run clave');
});
for (const s of ['SIGINT', 'SIGTERM']) {
  process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); server.closeAllConnections(); });
}
