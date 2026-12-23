// Une la aplicación con la base de datos de Base44.
// En cada petición: se trae lo que hace falta de UNA empresa, se trabaja en memoria con la lógica de siempre
// (lib/rutas.js) y se guarda solo lo que ha cambiado. Una empresa nunca ve lo de otra porque ni siquiera se carga.
import initSqlite from './sqlite.js';
import nucleo from './nucleo.js';

const { D, R, Fallo, mal, ahora, azar, txt, correo, prepara, lee, guarda, remite, aMano, LIMITE_DIA, N } = nucleo;
const TOPE = 5000, HISTORIA = 60; // lo más que da Base44 de una vez, y cuántos pedidos anteriores de un cliente se miran
const MIO = 1;                    // dentro de la memoria solo hay una empresa: la número 1

/* ---------- Qué se guarda ---------- */
const COLUMNAS = {
  productos: ['codigo', 'nombre', 'unidad', 'por_caja', 'precio', 'coste', 'stock', 'minimo', 'reponer', 'proveedor', 'oferta', 'oferta_hasta', 'hueco'],
  clientes: ['id', 'codigo', 'nombre', 'telefono', 'correo', 'nota', 'descuento', 'zona', 'direccion', 'parada', 'recordado', 'avisado', 'lat', 'lon', 'desde', 'hasta', 'ultimo'],
  pedidos: ['id', 'cliente_id', 'canal', 'de', 'texto', 'estado', 'lector', 'aviso', 'archivo', 'tipo', 'creado', 'exportado', 'entrega', 'aprobado', 'respondido', 'entregado', 'incidencia'],
  facturas: ['id', 'cliente_id', 'numero', 'importe', 'vence', 'cobrada'],
  lotes: ['id', 'codigo', 'lote', 'caduca', 'cantidad'],
  registro: ['id', 'pedido_id', 'quien', 'texto', 'cuando'],
  lineas: ['id', 'original', 'dice', 'codigo', 'opciones', 'cantidad', 'unidad', 'duda', 'importe', 'coste', 'movido'],
  alias: ['id', 'dice', 'codigo'], precios: ['codigo', 'precio']
};
const TABLA = { Producto: 'productos', Cliente: 'clientes', Pedido: 'pedidos', Factura: 'facturas', Lote: 'lotes', Registro: 'registro' };
const DENTRO = { Cliente: { alias: 'cliente_id', precios: 'cliente_id' }, Pedido: { lineas: 'pedido_id' } };
const clave = (ent, x) => ent === 'Producto' ? x.codigo : x.num;
const EMPRESA = ['lat', 'lon', 'sale', 'caben', 'pasillos', 'huecos', 'entrada'];
const CUENTAN = ['clientes', 'pedidos', 'facturas', 'lotes', 'registro', 'lineas', 'alias'];

const TEXTO = "TEXT NOT NULL DEFAULT ''", ID = 'id INTEGER PRIMARY KEY AUTOINCREMENT, ', EMP = 'empresa_id INTEGER NOT NULL DEFAULT 1, ', DE = (t) => ` INTEGER REFERENCES ${t} ON DELETE `;
const ESQUEMA = `
CREATE TABLE empresas (id INTEGER PRIMARY KEY, lat REAL, lon REAL, sale TEXT NOT NULL DEFAULT '08:00', caben REAL, pasillos INTEGER, huecos INTEGER, entrada TEXT);
CREATE TABLE productos (${ID}${EMP}codigo TEXT NOT NULL, nombre TEXT NOT NULL, unidad TEXT, por_caja REAL, precio REAL, coste REAL, stock REAL, minimo REAL, reponer REAL, proveedor ${TEXTO}, oferta REAL, oferta_hasta TEXT, hueco ${TEXTO}, UNIQUE (empresa_id, codigo));
CREATE TABLE clientes (${ID}${EMP}codigo ${TEXTO}, nombre TEXT NOT NULL, telefono ${TEXTO}, correo ${TEXTO}, nota ${TEXTO}, descuento REAL NOT NULL DEFAULT 0, zona ${TEXTO}, direccion ${TEXTO}, parada REAL, recordado TEXT, avisado TEXT, lat REAL, lon REAL, desde ${TEXTO}, hasta ${TEXTO}, ultimo TEXT, UNIQUE (empresa_id, nombre));
CREATE TABLE alias (${ID}cliente_id${DE('clientes')}CASCADE, dice TEXT NOT NULL, codigo TEXT NOT NULL, UNIQUE (cliente_id, dice));
CREATE TABLE precios (cliente_id${DE('clientes')}CASCADE, codigo TEXT NOT NULL, precio REAL NOT NULL, PRIMARY KEY (cliente_id, codigo));
CREATE TABLE pedidos (${ID}${EMP}cliente_id${DE('clientes')}SET NULL, canal ${TEXTO}, de ${TEXTO}, texto ${TEXTO}, estado TEXT NOT NULL DEFAULT 'nuevo', lector ${TEXTO}, aviso ${TEXTO}, archivo TEXT, tipo TEXT, creado ${TEXTO}, exportado TEXT, entrega TEXT, aprobado TEXT, respondido TEXT, entregado TEXT, incidencia ${TEXTO});
CREATE TABLE lineas (${ID}pedido_id${DE('pedidos')}CASCADE, original ${TEXTO}, dice ${TEXTO}, codigo TEXT, opciones TEXT NOT NULL DEFAULT '[]', cantidad REAL, unidad TEXT, duda ${TEXTO}, importe REAL, coste REAL, movido REAL);
CREATE TABLE facturas (${ID}${EMP}cliente_id${DE('clientes')}CASCADE, numero TEXT NOT NULL, importe REAL NOT NULL, vence TEXT NOT NULL, cobrada TEXT, UNIQUE (empresa_id, numero));
CREATE TABLE lotes (${ID}${EMP}codigo TEXT NOT NULL, lote ${TEXTO}, caduca TEXT NOT NULL, cantidad REAL NOT NULL);
CREATE TABLE registro (${ID}${EMP}pedido_id INTEGER, quien TEXT NOT NULL, texto TEXT NOT NULL, cuando TEXT NOT NULL);
CREATE INDEX i1 ON pedidos (cliente_id, estado); CREATE INDEX i2 ON lineas (pedido_id); CREATE INDEX i3 ON facturas (cliente_id); CREATE INDEX i4 ON lineas (codigo);`;

let motor = null; // SQLite se prepara una vez y sirve para todas las peticiones
const sqlite = (wasm) => (motor ??= initSqlite({ instantiateWasm: (im, ok) => { WebAssembly.instantiate(wasm, im).then((i) => ok(i.exports ? i : i.instance)); return {}; } }));

// Los campos que no vienen se quedan con el valor de la tabla
function mete(tabla, x, mas = {}) {
  const v = { ...mas }; COLUMNAS[tabla].forEach((c) => { const y = c === 'id' ? x.num ?? x.id : x[c]; if (y !== null && y !== undefined) v[c] = y; });
  const cs = Object.keys(v); D.haz(`INSERT OR IGNORE INTO ${tabla} (${cs.join(', ')}) VALUES (${cs.map(() => '?').join(', ')})`, ...Object.values(v));
}
function foto(ents) { // cómo está todo ahora, para saber luego qué ha cambiado
  const r = {};
  ents.forEach((ent) => {
    const t = TABLA[ent], m = r[ent] = new Map(), porNum = new Map();
    D.todos(`SELECT ${COLUMNAS[t].join(', ')} FROM ${t}`).forEach(({ id, ...x }) => { if (id !== undefined) x.num = id; for (const d in DENTRO[ent]) x[d] = []; m.set(clave(ent, x), x); porNum.set(id, x); });
    for (const d in DENTRO[ent]) D.todos(`SELECT ${DENTRO[ent][d]} AS suyo, ${COLUMNAS[d].join(', ')} FROM ${d}${d === 'precios' ? '' : ' ORDER BY id'}`).forEach(({ suyo, ...y }) => { const x = porNum.get(suyo); if (x) x[d].push(y); });
  }); return r;
}
// Monta la base en memoria, hace el trabajo de una vez y dice qué hay que guardar
async function trabaja(wasm, e, docs, f, cambia) {
  const S = await sqlite(wasm), db = new S.Database();
  try { // desde aquí no hay esperas: otra petición no se puede colar en medio
    D.usa(db); db.exec(ESQUEMA); const cont = e.contadores || {};
    db.exec('BEGIN'); const emp = Object.fromEntries(EMPRESA.map((c) => [c, e[c] ?? (c === 'sale' ? '08:00' : null)]));
    D.haz(`INSERT INTO empresas (id, ${EMPRESA.join(', ')}) VALUES (1${', ?'.repeat(EMPRESA.length)})`, ...Object.values(emp));
    const ids = {};
    for (const ent in docs) {
      ids[ent] = new Map();
      docs[ent].forEach((x) => { const k = clave(ent, x); if (ids[ent].has(k)) return; ids[ent].set(k, x.id); mete(TABLA[ent], x); for (const d in DENTRO[ent]) (x[d] || []).forEach((y) => mete(d, y, { [DENTRO[ent][d]]: x.num })); });
    }
    CUENTAN.forEach((t) => { D.haz('DELETE FROM sqlite_sequence WHERE name = ?', t); D.haz('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)', t, cont[t] || 0); });
    db.exec('COMMIT'); db.exec('PRAGMA foreign_keys = ON');
    const ents = Object.keys(TABLA), antes = cambia && foto(ents), r = f(); if (!cambia) return { r };
    const luego = foto(ents), o = { empresa: {}, crea: {}, cambia: {}, borra: {} };
    const em = D.uno(`SELECT ${EMPRESA.join(', ')} FROM empresas`); EMPRESA.forEach((c) => { if (em[c] !== emp[c]) o.empresa[c] = em[c]; });
    const nc = Object.fromEntries(D.todos('SELECT name, seq FROM sqlite_sequence').filter((x) => CUENTAN.includes(x.name)).map((x) => [x.name, x.seq])); if (CUENTAN.some((t) => nc[t] !== (cont[t] || 0))) o.empresa.contadores = nc;
    ents.forEach((ent) => {
      const cr = [], ca = [], bo = [];
      luego[ent].forEach((x, k) => { const a = antes[ent].get(k); if (!a) { cr.push({ empresa: e.id, ...x }); return; } const y = {}; for (const c in x) if (JSON.stringify(x[c]) !== JSON.stringify(a[c])) y[c] = x[c]; if (Object.keys(y).length) ca.push({ id: ids[ent].get(k), ...y }); });
      antes[ent].forEach((x, k) => { if (!luego[ent].has(k)) bo.push(ids[ent].get(k)); });
      if (cr.length) o.crea[ent] = cr; if (ca.length) o.cambia[ent] = ca; if (bo.length) o.borra[ent] = bo;
    });
    return { r, o };
  } finally { D.usa(null); db.close(); }
}

/* ---------- Guardar ---------- */
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const trozos = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
// «otraVez»: se repite algo que quizá quedó a medias, así que no se crea lo que ya esté
async function aplica(E, e, o, otraVez) {
  await Promise.all(Object.keys(TABLA).map(async (ent) => {
    for (const t of trozos(o.borra[ent] || [], 500)) await E[ent].deleteMany({ empresa: e.id, id: { $in: t } });
    for (const t of trozos(o.cambia[ent] || [], 400)) await E[ent].bulkUpdate(t);
    for (let t of trozos(o.crea[ent] || [], 400)) {
      if (otraVez) { const c = ent === 'Producto' ? 'codigo' : 'num', hay = new Set((await E[ent].filter({ empresa: e.id, [c]: { $in: t.map((x) => x[c]) } }, null, TOPE)).map((x) => x[c])); t = t.filter((x) => !hay.has(x[c])); }
      if (t.length) await E[ent].bulkCreate(t);
    }
  }));
}
// Los cambios de una empresa van de uno en uno. Antes de guardar se apunta lo que se va a hacer:
// si se corta a medias, la siguiente vez se termina
async function conCandado(E, id, f) {
  const yo = azar(9), limite = Date.now() + 20000;
  for (;;) {
    const t = Date.now(), r = await E.Empresa.updateMany({ id, candado_hasta: { $lt: t } }, { $set: { candado: yo, candado_hasta: t + 60000 } });
    if (r.updated === 1) break;
    if (Date.now() > limite) throw new Fallo(503, 'Se está guardando otro cambio. Prueba otra vez en unos segundos.');
    await espera(100 + Math.random() * 250);
  }
  const suelta = () => E.Empresa.updateMany({ id, candado: yo }, { $set: { candado: '', candado_hasta: 0 } });
  try {
    let e = await E.Empresa.get(id);
    if (e.pendiente) { await aplica(E, e, JSON.parse(e.pendiente), true); await E.Empresa.update(id, { pendiente: '' }); e = { ...e, pendiente: '' }; }
    return await f(e);
  } finally { await suelta().catch(() => {}); }
}
async function guardaTodo(E, e, o) {
  const n = ['crea', 'cambia', 'borra'].reduce((s, k) => s + Object.keys(o[k]).length, 0), t = n > 1 ? JSON.stringify(o) : '', pendiente = t.length < 250000 ? t : '';
  if (pendiente || Object.keys(o.empresa).length) await E.Empresa.update(e.id, { ...o.empresa, pendiente });
  if (!n) return;
  try { await aplica(E, e, o); } catch (x) { console.error('Guardar:', x.message); await espera(400); await aplica(E, e, o, true); }
  if (pendiente) await E.Empresa.update(e.id, { pendiente: '' });
}

/* ---------- Qué hay que traer para cada cosa ---------- */
const hace = (dias) => new Date(Date.now() - dias * 864e5).toISOString();
const LISTA = ['num', 'cliente_id', 'canal', 'de', 'estado', 'creado', 'exportado', 'entrega', 'aprobado', 'lineas'];
async function trae(E, e, que, d) {
  const q = (ent, x = {}, orden = null, tope = TOPE, campos) => E[ent].filter({ empresa: e.id, ...x }, orden, tope, 0, campos), n = +d.id || 0;
  const P = () => q('Producto'), C = (x) => q('Cliente', x), O = (x, orden, tope, campos) => q('Pedido', x, orden, tope, campos), F = (x, orden, tope) => q('Factura', x, orden, tope), L = () => q('Lote');
  const suyos = (c) => c ? O({ cliente_id: c, estado: 'aprobado' }, '-num', HISTORIA, LISTA) : [], juntos = async (x) => { const k = Object.keys(x), v = await Promise.all(Object.values(x).map((y) => Array.isArray(y) ? Promise.all(y).then((z) => z.flat()) : y)); return Object.fromEntries(k.map((c, i) => [c, v[i]])); };
  const hoy = N.hoy(), ayer = new Date(Date.parse(hoy + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  if (/^(GET pedido|POST pedido\/.+)$/.test(que) || (que === 'POST mensajes/abierto' && d.que === 'pedido')) {
    const [p] = await O({ num: n }, null, 1); if (!p) return {};
    const c = 'cliente_id' in d ? +d.cliente_id || 0 : p.cliente_id;
    return juntos({ Pedido: [[p], suyos(c)], Producto: P(), Cliente: C({ num: { $in: [...new Set([p.cliente_id, c].filter(Boolean))] } }), Factura: c ? F({ cliente_id: c, cobrada: null }) : [] });
  }
  switch (que) {
    case 'GET productos': case 'POST productos/importar': case 'POST productos/guardar': case 'POST productos/borrar': case 'POST almacen/medidas': case 'POST almacen/ubicar': return juntos({ Producto: P() });
    case 'GET clientes': case 'POST clientes/guardar': case 'POST clientes/importar': case 'POST clientes/borrar': case 'POST precios/borrar': case 'POST alias/borrar': case 'POST mensajes/abierto': return juntos({ Cliente: C() });
    case 'POST precios/guardar': case 'POST precios/importar': return juntos({ Cliente: C(), Producto: P() });
    case 'GET clientes/sin-pedir': return juntos({ Cliente: C(), Pedido: O({ estado: 'aprobado', creado: { $gte: hace(180) } }, '-num', TOPE, ['num', 'cliente_id', 'estado', 'creado']) });
    case 'POST clientes/repetir': return juntos({ Cliente: C({ num: n }), Pedido: O({ cliente_id: n, estado: 'aprobado' }, '-num', 1) });
    case 'GET cobros': return juntos({ Cliente: C(), Factura: [F({ cobrada: null }, 'vence', 2000), F({ cobrada: { $gt: '' } }, '-cobrada', 20)] });
    case 'POST facturas/guardar': return juntos({ Cliente: C(), Factura: F({ numero: String(d.numero || '').trim().slice(0, 60) }) });
    case 'POST facturas/importar': return juntos({ Cliente: C(), Factura: F() });
    case 'POST facturas/cobrada': case 'POST facturas/borrar': return juntos({ Factura: F({ num: n }) });
    case 'GET almacen': { const x = /^\d{4}-\d\d-\d\d$/.test(d.dia || '') ? d.dia : N.siguienteLaborable(); return juntos({ Producto: P(), Cliente: C(), Lote: L(), Pedido: [O({ estado: 'aprobado', entrega: x }), O({ estado: 'aprobado', entrega: { $gte: ayer } }, 'entrega', TOPE, LISTA)] }); }
    case 'GET almacen/sitios': case 'POST almacen/colocar': case 'POST almacen/recibido': return juntos({ Producto: P(), Pedido: e.pasillos ? O({ estado: 'aprobado', creado: { $gte: hace(91) } }, '-num', TOPE, LISTA) : [] });
    case 'POST lotes/borrar': return juntos({ Producto: P(), Lote: L() });
    case 'POST entrega': return juntos({ Pedido: O({ num: { $in: (Array.isArray(d.pedidos) ? d.pedidos : []).slice(0, 50).map(Number).filter(Boolean) } }) });
    case 'GET resumen': { const m = /^20\d\d-(0[1-9]|1[0-2])$/.test(d.mes || '') ? d.mes : hoy.slice(0, 7), antes = new Date(Date.parse(m + '-01T12:00:00Z') - 864e5).toISOString().slice(0, 7); return juntos({ Producto: P(), Cliente: C(), Pedido: O({ estado: 'aprobado', aprobado: { $gte: antes + '-01', $lte: m + '-31' } }, '-num', TOPE, LISTA) }); }
    case 'GET pedidos': return juntos({ Cliente: C(), Pedido: [O({ estado: 'nuevo' }, '-num', 300, LISTA), O({}, '-num', 300, LISTA)] });
    case 'POST exportar': return juntos({ Cliente: C(), Producto: P(), Pedido: d.id ? O({ num: n }) : O({ estado: 'aprobado', exportado: null }) });
    default: return {};
  }
}

/* ---------- Peticiones ---------- */
// La IA de Base44. Gasta créditos de la cuenta, así que solo se usa si el dueño la enciende para esa empresa
const conLlm = (llm, url) => async (sistema, contenido, esquema) => {
  const t = (x) => typeof x === 'string' ? x : x.map((y) => y.text || '').join('\n'), r = await llm({ prompt: t(sistema) + '\n\n' + t(contenido), response_json_schema: esquema, ...(url ? { file_urls: [url] } : {}) });
  return typeof r === 'string' ? JSON.parse(r) : r;
};
async function nuevoPedido(X, e, u, arma, deFuera) {
  const { E, wasm } = X;
  if (await E.Registro.count({ empresa: e.id, cuando: { $gte: ahora().slice(0, 10) }, texto: { $regex: '^Pedido recibido' } }) >= LIMITE_DIA) throw new Fallo(429, 'Has llegado al límite de pedidos de hoy.');
  const [Producto, Cliente] = await Promise.all([E.Producto.filter({ empresa: e.id }, null, TOPE, 0), E.Cliente.filter({ empresa: e.id, ...deFuera }, null, TOPE, 0)]);
  const { r: [x, p] } = await trabaja(wasm, e, { Producto, Cliente }, () => { const y = arma(u); return [y, prepara(u, y)]; });
  let uri = null, url = null;
  if (p.archivo) { if (!e.ia) mal('Para leer fotos y PDF hace falta activar la IA. De momento, escribe o pega el pedido.'); uri = await X.sube(p.archivo, p.tipo); url = await X.firma(uri); }
  const r = await lee({ ...p, otra: e.ia ? conLlm(X.llm, url) : null }), c = x.cliente ? x.cliente.id : null;
  return conCandado(E, e.id, async (e2) => {
    const [Cl, Pe, De] = await Promise.all([c ? E.Cliente.filter({ empresa: e.id, num: c }, null, 1, 0) : [], E.Pedido.filter({ empresa: e.id, cliente_id: c, creado: { $gt: hace(1) } }, '-num', 300, 0), c ? E.Pedido.filter({ empresa: e.id, cliente_id: c, estado: 'aprobado' }, '-num', HISTORIA, 0, LISTA) : []]);
    if (c && !Cl.length) mal('Ese cliente no existe.');
    const { r: id, o } = await trabaja(wasm, e2, { Cliente: Cl, Pedido: [...Pe, ...De] }, () => guarda(u, x, r, uri, p.tipo), true);
    await guardaTodo(E, e2, o); return { id };
  });
}

async function deEmpresa(X, e, que, d) {
  const { E, wasm, user } = X, u = { empresa_id: MIO, correo: user.email, empresa: e.nombre, entrada: e.entrada };
  if (que === 'GET yo') return { ...(await trabaja(wasm, e, {}, () => R['GET yo'](u))).r, ia: !!e.ia, dueno: false, propia: X.esDueno, productos: await E.Producto.count({ empresa: e.id }) };
  if (que === 'GET registro') return (await E.Registro.filter({ empresa: e.id }, '-num', 200, 0)).map((x) => ({ pedido_id: x.pedido_id ?? null, quien: x.quien, texto: x.texto, cuando: x.cuando }));
  if (que === 'GET archivo') { const [p] = await E.Pedido.filter({ empresa: e.id, num: +d.id || 0 }, null, 1, 0); if (!p || !p.archivo) throw new Fallo(404, 'No hay archivo.'); return { url: await X.firma(p.archivo) }; }
  if (que === 'POST pedidos') return nuevoPedido(X, e, u, (y) => aMano(y, d), { num: +d.cliente_id || 0 });
  if (!Object.hasOwn(R, que)) throw new Fallo(404, 'Eso no existe.');
  // «exportar» sin nada que descargar o un dato mal puesto salta como error antes de guardar nada
  if (que.startsWith('GET ')) return (await trabaja(wasm, e, await trae(E, e, que, d), () => R[que](u, d))).r;
  return conCandado(E, e.id, async (e2) => {
    const { r, o } = await trabaja(wasm, e2, await trae(E, e2, que, d), () => R[que](u, d), true);
    if (que === 'POST clientes/borrar') { // sus pedidos se quedan sin cliente y sus facturas se borran, también lo que no se había cargado
      for (let q; !q || q.has_more;) q = await E.Pedido.updateMany({ empresa: e.id, cliente_id: +d.id }, { $set: { cliente_id: null } });
      await E.Factura.deleteMany({ empresa: e.id, cliente_id: +d.id });
    }
    await guardaTodo(E, e2, o); return r;
  });
}

// Solo para el dueño de Samaritano. Ve las empresas y cuántos pedidos llevan, no lo que hay dentro
const DUENO = {
  'GET yo': async ({ user, E }) => ({ correo: user.email, dueno: true, propia: await E.Acceso.count({ correo: user.email.toLowerCase() }) > 0, unidades: [] }),
  'GET empresas': async ({ E }) => {
    const [es, as] = await Promise.all([E.Empresa.filter({}, 'nombre', TOPE, 0), E.Acceso.filter({}, 'correo', TOPE, 0)]), mes = ahora().slice(0, 7);
    return Promise.all(es.map(async (e) => { const [pedidos, m] = await Promise.all([E.Pedido.count({ empresa: e.id }), E.Pedido.count({ empresa: e.id, creado: { $gte: mes } })]); return { id: e.id, nombre: e.nombre, activa: e.activa !== false, ia: !!e.ia, creada: e.creada, usuarios: as.filter((a) => a.empresa === e.id).map((a) => a.correo).join(', '), pedidos, mes: m }; }));
  },
  'POST empresas': async ({ E }, d) => {
    const n = d.empresa_id ? null : txt(d.nombre, 120, 1, 'Falta el nombre de la empresa.'), c = correo(d.correo);
    if (await E.Acceso.count({ correo: c })) mal('Ese correo ya tiene cuenta.');
    const id = d.empresa_id ? String(d.empresa_id) : (await E.Empresa.create({ nombre: n, entrada: azar(24), activa: true, ia: false, creada: ahora(), sale: '08:00', contadores: {}, candado: '', candado_hasta: 0, pendiente: '' })).id;
    if (d.empresa_id && !await E.Empresa.count({ id })) mal('Esa empresa no existe.');
    await E.Acceso.create({ correo: c, empresa: id }); return { correo: c };
  },
  'POST empresas/quitar': async ({ E }, d) => { await E.Acceso.deleteMany({ correo: correo(d.correo) }); return {}; },
  'POST empresas/activa': async ({ E }, d) => { await E.Empresa.update(String(d.id), { activa: !!d.activa }); return {}; },
  'POST empresas/ia': async ({ E }, d) => { await E.Empresa.update(String(d.id), { ia: !!d.ia }); return {}; }
};

const responde = async (f) => {
  let c = 200, r;
  try { r = await f(); } catch (e) { if (e instanceof Fallo) { c = e.codigo; r = { error: e.message }; } else { console.error(e); c = 500; r = { error: 'Algo ha fallado. Prueba otra vez.' }; } }
  return Response.json(r, { status: c, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
};
async function cuerpo(q) {
  const t = await q.text(); if (t.length > 15e6) throw new Fallo(413, 'El archivo pesa demasiado.');
  try { const d = JSON.parse(t || '{}'); if (d && typeof d === 'object' && !Array.isArray(d)) return d; } catch { /* sigue abajo */ }
  return mal('No entiendo lo que me has enviado.');
}
// X: { E: entidades, wasm, user, esDueno, como, llm, sube, firma }
export const atiende = (X, q, ruta) => responde(async () => {
  const que = q.method + ' ' + ruta, d = q.method === 'POST' ? await cuerpo(q) : Object.fromEntries(new URL(q.url).searchParams), { E, user } = X;
  if (q.method === 'POST' && !/^application\/json\b/.test(q.headers.get('content-type') || '')) throw new Fallo(415, 'Formato no admitido.');
  if (X.esDueno && X.como !== 'empresa') { if (!Object.hasOwn(DUENO, que)) throw new Fallo(404, 'Eso no existe.'); return DUENO[que](X, d); }
  const [a] = await E.Acceso.filter({ correo: String(user.email || '').trim().toLowerCase() }, null, 1, 0), e = a && await E.Empresa.get(a.empresa).catch(() => null);
  if (!e || e.activa === false) { if (que === 'GET yo') return { correo: user.email, sin: true, unidades: [] }; throw new Fallo(403, 'Tu correo no tiene ninguna empresa activa.'); }
  return deEmpresa(X, e, que, d);
});
// Entrada automática: otro programa manda aquí los pedidos de WhatsApp o del correo
export const entrada = (X, q, dir) => responde(async () => {
  const [e] = /^[\w-]{20,60}$/.test(dir || '') ? await X.E.Empresa.filter({ entrada: dir }, null, 1, 0) : []; if (!e || e.activa === false) throw new Fallo(404, 'Dirección de entrada desconocida.');
  const d = await cuerpo(q); return nuevoPedido(X, e, { empresa_id: MIO, correo: 'Entrada automática' }, (u) => remite(u, d));
});
