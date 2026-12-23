// Base de datos en memoria. En cada petición se carga solo lo de una empresa, se hace la cuenta y se tira.
// Tiene las mismas funciones que lib/datos.js, para que lo demás no note la diferencia
'use strict';
let db = null;
const usa = (x) => { db = x; };
function sql(q) { db.hechas ??= new Map(); if (!db.hechas.has(q)) db.hechas.set(q, db.prepare(q)); return db.hechas.get(q); }
function todos(q, ...v) { const s = sql(q), r = []; try { s.bind(v); while (s.step()) r.push(s.getAsObject()); } finally { s.reset(); } return r; }
function uno(q, ...v) { const s = sql(q); try { s.bind(v); return s.step() ? s.getAsObject() : undefined; } finally { s.reset(); } }
function haz(q, ...v) { const s = sql(q); try { s.bind(v); s.step(); } finally { s.reset(); } const changes = db.getRowsModified(); return { changes, get lastInsertRowid() { return uno('SELECT last_insert_rowid() AS n').n; } }; }
function junto(f) { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
module.exports = { usa, uno, todos, haz, junto };
