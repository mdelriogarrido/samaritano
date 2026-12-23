// Base de datos: un solo archivo SQLite dentro de la carpeta DATOS
'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs'), path = require('path');

const CARPETA = process.env.DATOS || path.join(__dirname, '..', 'datos');
fs.mkdirSync(CARPETA, { recursive: true });
const db = new DatabaseSync(path.join(CARPETA, 'samaritano.db'));
db.exec(`
PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
CREATE TABLE IF NOT EXISTS empresas (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, entrada TEXT UNIQUE, activa INTEGER NOT NULL DEFAULT 1, creada TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, empresa_id INTEGER REFERENCES empresas ON DELETE CASCADE, correo TEXT NOT NULL UNIQUE, clave TEXT NOT NULL, dueno INTEGER NOT NULL DEFAULT 0, cambiar INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sesiones (hash TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios ON DELETE CASCADE, caduca INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS productos (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, codigo TEXT NOT NULL, nombre TEXT NOT NULL, unidad TEXT, por_caja REAL, precio REAL, UNIQUE (empresa_id, codigo));
CREATE TABLE IF NOT EXISTS clientes (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, codigo TEXT NOT NULL DEFAULT '', nombre TEXT NOT NULL, telefono TEXT NOT NULL DEFAULT '', correo TEXT NOT NULL DEFAULT '', nota TEXT NOT NULL DEFAULT '', UNIQUE (empresa_id, nombre));
CREATE TABLE IF NOT EXISTS alias (id INTEGER PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes ON DELETE CASCADE, dice TEXT NOT NULL, codigo TEXT NOT NULL, UNIQUE (cliente_id, dice));
CREATE TABLE IF NOT EXISTS pedidos (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, cliente_id INTEGER REFERENCES clientes ON DELETE SET NULL, canal TEXT NOT NULL, de TEXT NOT NULL DEFAULT '', texto TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'nuevo', lector TEXT NOT NULL, aviso TEXT NOT NULL DEFAULT '', archivo BLOB, tipo TEXT, creado TEXT NOT NULL, exportado TEXT);
CREATE TABLE IF NOT EXISTS lineas (id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos ON DELETE CASCADE, original TEXT NOT NULL, dice TEXT NOT NULL DEFAULT '', codigo TEXT, opciones TEXT NOT NULL DEFAULT '[]', cantidad REAL, unidad TEXT, duda TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS registro (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, pedido_id INTEGER, quien TEXT NOT NULL, texto TEXT NOT NULL, cuando TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS i_pedidos ON pedidos (empresa_id, estado); CREATE INDEX IF NOT EXISTS i_lineas ON lineas (pedido_id); CREATE INDEX IF NOT EXISTS i_registro ON registro (empresa_id, id);
`);

// Lo que se ha ido añadiendo después. Si la base de datos ya existía, se completa sin tocar lo guardado
const NUEVO = {
  productos: { coste: 'REAL', stock: 'REAL', minimo: 'REAL', reponer: 'REAL', proveedor: "TEXT NOT NULL DEFAULT ''", oferta: 'REAL', oferta_hasta: 'TEXT', hueco: "TEXT NOT NULL DEFAULT ''" },
  clientes: { descuento: 'REAL NOT NULL DEFAULT 0', zona: "TEXT NOT NULL DEFAULT ''", direccion: "TEXT NOT NULL DEFAULT ''", parada: 'REAL', recordado: 'TEXT', avisado: 'TEXT', lat: 'REAL', lon: 'REAL', desde: "TEXT NOT NULL DEFAULT ''", hasta: "TEXT NOT NULL DEFAULT ''", ultimo: 'TEXT' },
  empresas: { lat: 'REAL', lon: 'REAL', sale: "TEXT NOT NULL DEFAULT '08:00'", caben: 'REAL', pasillos: 'INTEGER', huecos: 'INTEGER' },
  pedidos: { entrega: 'TEXT', aprobado: 'TEXT', respondido: 'TEXT', entregado: 'TEXT', incidencia: "TEXT NOT NULL DEFAULT ''" }, lineas: { importe: 'REAL', coste: 'REAL', movido: 'REAL' }
};
for (const t in NUEVO) { const hay = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name); for (const c in NUEVO[t]) if (!hay.includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${NUEVO[t][c]}`); }
db.exec(`
CREATE TABLE IF NOT EXISTS precios (cliente_id INTEGER NOT NULL REFERENCES clientes ON DELETE CASCADE, codigo TEXT NOT NULL, precio REAL NOT NULL, PRIMARY KEY (cliente_id, codigo));
CREATE TABLE IF NOT EXISTS facturas (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, cliente_id INTEGER NOT NULL REFERENCES clientes ON DELETE CASCADE, numero TEXT NOT NULL, importe REAL NOT NULL, vence TEXT NOT NULL, cobrada TEXT, UNIQUE (empresa_id, numero));
CREATE TABLE IF NOT EXISTS lotes (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresas ON DELETE CASCADE, codigo TEXT NOT NULL, lote TEXT NOT NULL DEFAULT '', caduca TEXT NOT NULL, cantidad REAL NOT NULL);
CREATE INDEX IF NOT EXISTS i_lotes ON lotes (empresa_id, codigo, caduca);
CREATE INDEX IF NOT EXISTS i_facturas ON facturas (cliente_id); CREATE INDEX IF NOT EXISTS i_pedcli ON pedidos (cliente_id, estado); CREATE INDEX IF NOT EXISTS i_entrega ON pedidos (empresa_id, entrega);
`);
db.exec('UPDATE clientes SET ultimo = (SELECT max(creado) FROM pedidos p WHERE p.cliente_id = clientes.id) WHERE ultimo IS NULL');

const cache = new Map();
function sql(q) { if (!cache.has(q)) cache.set(q, db.prepare(q)); return cache.get(q); }
const uno = (q, ...v) => sql(q).get(...v);
const todos = (q, ...v) => sql(q).all(...v);
const haz = (q, ...v) => sql(q).run(...v);
// O se guarda todo o no se guarda nada
function junto(f) { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }

// Una copia al día, y se guardan las siete últimas
function copia() {
  const dir = path.join(CARPETA, 'copias'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, new Date().toISOString().slice(0, 10) + '.db');
  if (!fs.existsSync(f)) haz('VACUUM INTO ?', f);
  fs.readdirSync(dir).filter((n) => /^\d{4}-\d\d-\d\d\.db$/.test(n)).sort().slice(0, -7).forEach((n) => fs.unlinkSync(path.join(dir, n)));
}
module.exports = { db, uno, todos, haz, junto, copia };
