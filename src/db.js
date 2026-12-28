import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';

const ESQUEMA = `
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE categories (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE cards (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  closing_day INTEGER NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day INTEGER CHECK (due_day BETWEEN 1 AND 31),
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE card_closings (
  card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  month TEXT NOT NULL, day INTEGER NOT NULL CHECK (day BETWEEN 1 AND 31),
  PRIMARY KEY (card_id, month)
);
CREATE TABLE bills (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  due_day INTEGER CHECK (due_day BETWEEN 1 AND 31),
  estimate INTEGER NOT NULL DEFAULT 0 CHECK (estimate >= 0),
  start_month TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE expenses (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, detail TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  card_id INTEGER REFERENCES cards(id),
  installments INTEGER NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 72),
  bill_id INTEGER REFERENCES bills(id), bill_month TEXT,
  CHECK ((bill_id IS NULL) = (bill_month IS NULL))
);
CREATE UNIQUE INDEX one_payment_per_bill_month ON expenses(bill_id, bill_month) WHERE bill_id IS NOT NULL;
CREATE INDEX expenses_card ON expenses(card_id);
CREATE TABLE installments (
  id INTEGER PRIMARY KEY,
  expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  number INTEGER NOT NULL, month TEXT NOT NULL, amount INTEGER NOT NULL,
  paid_at TEXT, UNIQUE (expense_id, number)
);
CREATE INDEX installments_month ON installments(month);
`;

// Cada entrada lleva la base a la versión siguiente. No se editan: se agregan nuevas al final.
const MIGRACIONES = [
  `ALTER TABLE bills ADD COLUMN every_months INTEGER NOT NULL DEFAULT 1 CHECK (every_months IN (1, 2, 3, 6, 12));
   ALTER TABLE bills ADD COLUMN due_offset INTEGER NOT NULL DEFAULT 0 CHECK (due_offset BETWEEN 0 AND 11);
   ALTER TABLE bills ADD COLUMN card_id INTEGER REFERENCES cards(id);`,
  // first_number: primera cuota registrada; las anteriores ya estaban pagadas y no suman gasto.
  `CREATE TABLE loans (
     expense_id INTEGER PRIMARY KEY REFERENCES expenses(id) ON DELETE CASCADE,
     total INTEGER NOT NULL CHECK (total BETWEEN 1 AND 480),
     first_number INTEGER NOT NULL CHECK (first_number BETWEEN 1 AND total),
     amount INTEGER NOT NULL CHECK (amount > 0),
     last_amount INTEGER NOT NULL CHECK (last_amount > 0),
     due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31)
   );`,
  // Sólo los meses con tope propio; los demás usan settings.monthly_limit.
  'CREATE TABLE month_limits (month TEXT PRIMARY KEY, amount INTEGER NOT NULL CHECK (amount > 0));',
  // balances: saldo al empezar ese día; puede ser negativo al descontar lo registrado el mismo día.
  `CREATE TABLE incomes (
     id INTEGER PRIMARY KEY, date TEXT NOT NULL, detail TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0)
   );
   CREATE INDEX incomes_date ON incomes(date);
   CREATE TABLE balances (date TEXT PRIMARY KEY, amount INTEGER NOT NULL);`,
];

const CATEGORIAS = [
  'Luz', 'Internet', 'Gas', 'Agua', 'Teléfono móvil', 'Autopista', 'Tag',
  'Supermercado', 'Compras', 'Otros',
];

export function abrirDb(ruta) {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(ruta);
  if (ruta !== ':memory:') chmodSync(ruta, 0o600);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  const version = () => db.prepare('PRAGMA user_version').get().user_version;
  if (version() === 0) {
    transaccion(db, () => {
      db.exec(ESQUEMA);
      const ins = db.prepare('INSERT INTO categories (name) VALUES (?)');
      CATEGORIAS.forEach((c) => ins.run(c));
      db.exec('PRAGMA user_version = 1');
    });
  }
  for (let v = version(); v <= MIGRACIONES.length; v++) {
    transaccion(db, () => db.exec(`${MIGRACIONES[v - 1]} PRAGMA user_version = ${v + 1}`));
  }
  return db;
}

export function transaccion(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
