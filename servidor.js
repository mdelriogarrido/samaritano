// Samaritano: servidor de la aplicación. Se arranca con «npm start». Los ajustes van en variables de entorno (ver LEEME.md)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { promisify } = require('util');
const { uno, todos, haz, junto, copia } = require('./lib/datos.js');
const { leer, llano, UNIDADES, PLURAL, hayIA } = require('./lib/leer.js');

const N = require('./lib/negocio.js'), { cuanto } = N;
const L = require('./lib/logistica.js');

const PUERTO = process.env.PORT || 3000, SEGURO = process.env.NODE_ENV === 'production';
const LIMITE_DIA = +process.env.LIMITE_DIA || 300;   // pedidos que puede leer cada empresa al día, para que el gasto de IA no se dispare
const DIAS_SESION = 14, ahora = () => new Date().toISOString();
const scrypt = promisify(crypto.scrypt), azar = (n) => crypto.randomBytes(n).toString('base64url'), huella = (t) => crypto.createHash('sha256').update(t).digest('hex');

class Fallo extends Error { constructor(codigo, texto) { super(texto); this.codigo = codigo; } }
const mal = (t) => { throw new Fallo(400, t); };

/* ---------- Contraseñas y sesiones ---------- */
async function cifra(clave, sal = azar(16)) { return sal + ':' + (await scrypt(clave, sal, 64)).toString('base64url'); }
async function coincide(clave, guardada) {
  const a = Buffer.from(await cifra(clave, guardada.split(':')[0])), b = Buffer.from(guardada);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const FALSA = cifra(azar(12)); // para tardar lo mismo aunque el correo no exista
const fallos = new Map();
function frena(k, max) { const f = fallos.get(k); if (f && f.hasta > Date.now() && f.n >= max) throw new Fallo(429, 'Demasiados intentos. Espera 15 minutos.'); }
function apuntaFallo(k) { const f = fallos.get(k); if (f && f.hasta > Date.now()) f.n++; else fallos.set(k, { n: 1, hasta: Date.now() + 9e5 }); }
function ip(q) { const x = process.env.TRAS_PROXY && q.headers['x-forwarded-for']; return x ? x.split(',').pop().trim() : q.socket.remoteAddress; }
function abreSesion(s, id) {
  const t = azar(32); haz('INSERT INTO sesiones VALUES (?, ?, ?)', huella(t), id, Date.now() + DIAS_SESION * 864e5);
  s.setHeader('Set-Cookie', `sesion=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DIAS_SESION * 86400}${SEGURO ? '; Secure' : ''}`);
}
function testigo(q) { const m = /(?:^|;\s*)sesion=([\w-]+)/.exec(q.headers.cookie || ''); return m && huella(m[1]); }
function quien(q) {
  const h = testigo(q);
  return h && uno('SELECT u.id, u.correo, u.empresa_id, u.dueno, u.cambiar, e.nombre AS empresa, e.entrada FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id LEFT JOIN empresas e ON e.id = u.empresa_id WHERE s.hash = ? AND s.caduca > ? AND (u.dueno = 1 OR e.activa = 1)', h, Date.now());
}

/* ---------- Ayudas ---------- */
const txt = (v, max, min = 0, que = 'Falta un dato.') => { v = typeof v === 'string' ? v.trim() : ''; if (v.length < min) mal(que); return v.slice(0, max); };
const correo = (v) => { v = txt(v, 200).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) mal('Ese correo no parece correcto.'); return v; };
function numero(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
  v = String(v ?? '').replace(/[€%\s]/g, ''); if (!v) return null;
  if (/,\d*$/.test(v) || /^[1-9]\d{0,2}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); // 1.240,50 y 1.240, a la española
  const n = +v; return Number.isFinite(n) && n >= 0 ? n : null;
}
function dia(v) { // 31/01/2026, 31-1-26 o 2026-01-31
  v = String(v ?? '').trim(); let m = /^(\d{4})-(\d\d?)-(\d\d?)/.exec(v); if (!m) { const x = /^(\d\d?)[/.-](\d\d?)[/.-](\d{4}|\d\d)$/.exec(v); m = x && [0, x[3].length === 2 ? '20' + x[3] : x[3], x[2], x[1]]; } if (!m) return null;
  const d = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0'), f = new Date(d + 'T12:00:00Z'); return !isNaN(f) && f.toISOString().slice(0, 10) === d ? d : null;
}
function anota(u, texto, pedido = null) { haz('INSERT INTO registro (empresa_id, pedido_id, quien, texto, cuando) VALUES (?, ?, ?, ?, ?)', u.empresa_id, pedido, u.correo, texto, ahora()); }
function suPedido(u, id) { const p = uno('SELECT id, cliente_id, canal, de, texto, estado, lector, aviso, tipo, creado, exportado, entrega, respondido FROM pedidos WHERE id = ? AND empresa_id = ?', +id || 0, u.empresa_id); if (!p) throw new Fallo(404, 'Ese pedido no existe.'); return p; }
function abierto(u, id) { const p = suPedido(u, id); if (p.estado !== 'nuevo') mal('Este pedido ya está cerrado. Vuelve a abrirlo para cambiarlo.'); return p; }
function suCliente(u, id) { if (!id) return null; const c = uno('SELECT * FROM clientes WHERE id = ? AND empresa_id = ?', +id, u.empresa_id); if (!c) mal('Ese cliente no existe.'); return c; }
function completo(u, id) {
  const p = suPedido(u, id); p.lineas = todos('SELECT id, original, dice, codigo, opciones, cantidad, unidad, duda, importe, coste FROM lineas WHERE pedido_id = ? ORDER BY id', p.id);
  p.lineas.forEach((l) => { l.opciones = JSON.parse(l.opciones); });
  const c = p.cliente_id && uno('SELECT * FROM clientes WHERE id = ?', p.cliente_id) || null;
  // Los precios se calculan mientras está abierto. Al aprobar quedan fijos
  if (p.estado === 'nuevo') N.valora(u.empresa_id, p.lineas, c); else p.lineas.forEach((l) => { l.avisos = []; l.tarifa = ''; });
  p.total = N.total(p.lineas); p.vencido = c ? N.vencido(c) : 0;
  p.habituales = c && p.estado === 'nuevo' ? N.habituales(c).filter((h) => !p.lineas.some((l) => l.codigo === h.codigo)) : [];
  p.respuesta = N.respuesta(p, c, new Map(todos('SELECT codigo, nombre FROM productos WHERE empresa_id = ?', u.empresa_id).map((x) => [x.codigo, x.nombre])));
  return p;
}
// Encuentra un cliente por su código o por su nombre
function buscador(u) { const m = new Map(); todos('SELECT id, codigo, nombre FROM clientes WHERE empresa_id = ?', u.empresa_id).forEach((c) => { m.set(llano(c.nombre), c.id); if (c.codigo) m.set('#' + llano(c.codigo), c.id); }); return (v) => { v = llano(v || ''); return v && (m.get('#' + v) || m.get(v)); }; }
// Separa un archivo de Excel guardado como CSV, o pegado con tabuladores
function tabla(t) {
  t = t.replace(/^\ufeff/, ''); const primera = t.split('\n')[0], sep = primera.includes('\t') ? '\t' : primera.includes(';') ? ';' : ',';
  const filas = []; let f = [], c = '', d = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (d) { if (x === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (x === '"') d = false; else c += x; }
    else if (x === '"' && !c.trim()) { d = true; c = ''; } else if (x === sep) { f.push(c.trim()); c = ''; } else if (x === '\n') { f.push(c.trim()); filas.push(f); f = []; c = ''; } else if (x !== '\r') c += x;
  }
  f.push(c.trim()); filas.push(f); return filas.filter((y) => y.some(Boolean));
}
// Busca en la primera fila qué columna es cada cosa. Sin títulos, vale el orden
function columnas(filas, nombres, fijas = 5) {
  const cab = filas[0].map(llano), r = {}; let hay = 0;
  for (const k in nombres) { r[k] = cab.findIndex((c) => nombres[k].test(c)); if (r[k] >= 0) hay++; }
  if (hay >= 2 || (hay && filas[0].length === 1)) { filas.shift(); return r; }
  Object.keys(nombres).forEach((k, i) => { r[k] = i < fijas ? i : -1; }); return r;
}
function unidad(v) { v = llano(v || ''); return UNIDADES.find((u) => v === u || v === llano(PLURAL[u])) || ({ ud: 'unidad', uds: 'unidad', un: 'unidad', kg: 'kilo', kgs: 'kilo', cj: 'caja', cjs: 'caja', bot: 'botella', m: 'metro', paq: 'paquete' })[v] || null; }

// Con «conserva», lo que venga vacío no borra lo que ya había
// Un sitio en el mapa y las horas a las que se puede ir. Vacío es que no se sabe
function sitio(v) { v = txt(v, 1000); const p = L.punto(v); if (v && !p) mal('No entiendo la ubicación. En Google Maps, pulsa con el botón derecho en el sitio y copia los dos números que salen arriba.'); return p || { lat: null, lon: null }; }
function horario(a, b) { a = txt(a, 5); b = txt(b, 5); if ((a && L.minutos(a) === null) || (b && L.minutos(b) === null)) mal('La hora no es correcta.'); if (a && b && L.minutos(b) <= L.minutos(a)) mal('La hora de cierre va después de la de apertura.'); return [a && L.hora(L.minutos(a)), b && L.hora(L.minutos(b))]; }
function guardaProducto(e, p, conserva) {
  const cs = ['unidad', 'por_caja', 'precio', 'coste', 'stock', 'minimo', 'reponer', 'proveedor', 'oferta', 'oferta_hasta'], hay = uno('SELECT * FROM productos WHERE empresa_id = ? AND codigo = ?', e, p.codigo), v = cs.map((c) => { const x = p[c] ?? (conserva && hay ? hay[c] : null); return c === 'proveedor' ? x || '' : x; });
  if (hay) haz('UPDATE productos SET nombre = ?, ' + cs.map((c) => c + ' = ?').join(', ') + ' WHERE id = ?', p.nombre, ...v, hay.id);
  else haz('INSERT INTO productos (empresa_id, codigo, nombre, ' + cs.join(', ') + ') VALUES (?, ?, ?' + ', ?'.repeat(cs.length) + ')', e, p.codigo, p.nombre, ...v);
}

function tipoDe(b) {
  if (b.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}
async function nuevoPedido(u, { cliente, texto, archivo, canal, de = '' }) {
  const hoy = uno('SELECT count(*) AS n FROM registro WHERE empresa_id = ? AND cuando >= ? AND texto LIKE ?', u.empresa_id, ahora().slice(0, 10), 'Pedido recibido%').n;
  if (hoy >= LIMITE_DIA) throw new Fallo(429, 'Has llegado al límite de pedidos de hoy.');
  const productos = todos('SELECT codigo, nombre, unidad, por_caja FROM productos WHERE empresa_id = ? ORDER BY codigo', u.empresa_id);
  if (!productos.length) mal('Primero sube tu catálogo.');
  let datos = null, tipo = null;
  if (archivo) {
    datos = Buffer.from(archivo, 'base64'); tipo = tipoDe(datos);
    if (!tipo) mal('Vale una foto (JPG, PNG o WebP) o un PDF.');
    if (datos.length > (tipo === 'application/pdf' ? 10e6 : 5e6)) mal('El archivo pesa demasiado.');
  }
  if (!datos && !texto) mal('Escribe o pega el pedido.');
  const alias = cliente ? todos('SELECT dice, codigo FROM alias WHERE cliente_id = ?', cliente.id) : [];
  let r;
  try { r = await leer({ texto, archivo: datos, tipo, productos, alias }); } catch (e) { if (e.claro) mal(e.message); throw e; }
  if (!r.lineas.length && de === '') mal('No he encontrado ningún producto en ese pedido.');
  // Cantidades fuera de lo normal, según lo que este cliente ya ha pedido
  if (cliente) r.lineas.forEach((l) => {
    if (!l.codigo || l.duda || !l.cantidad) return;
    const h = uno("SELECT count(*) AS n, avg(l.cantidad) AS m FROM lineas l JOIN pedidos p ON p.id = l.pedido_id WHERE p.cliente_id = ? AND p.estado = 'aprobado' AND l.codigo = ? AND l.unidad = ?", cliente.id, l.codigo, l.unidad);
    if (h.n >= 2 && l.cantidad >= h.m * 3) l.duda = 'Suele pedir ' + Math.round(h.m) + ' y esta vez pone ' + l.cantidad + '. ¿Está bien?';
  });
  // El mismo pedido dos veces en menos de un día
  const igual = uno("SELECT id FROM pedidos WHERE empresa_id = ? AND cliente_id IS ? AND texto = ? AND creado > ? AND estado != 'descartado'", u.empresa_id, cliente ? cliente.id : null, r.texto, new Date(Date.now() - 864e5).toISOString());
  if (igual) r.aviso = ('Parece repetido: es igual que el pedido ' + igual.id + '. ' + r.aviso).trim();
  return junto(() => {
    const id = Number(haz('INSERT INTO pedidos (empresa_id, cliente_id, canal, de, texto, lector, aviso, archivo, tipo, creado, entrega) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', u.empresa_id, cliente ? cliente.id : null, canal, de, r.texto, r.lector, r.aviso, datos, tipo, ahora(), N.siguienteLaborable()).lastInsertRowid);
    r.lineas.forEach((l) => haz('INSERT INTO lineas (pedido_id, original, dice, codigo, opciones, cantidad, unidad, duda) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, l.original, l.dice, l.codigo, JSON.stringify(l.opciones), l.cantidad, l.unidad, l.duda));
    anota(u, 'Pedido recibido por ' + canal, id); return id;
  });
}

/* ---------- Lo que se puede pedir al servidor ---------- */
const R = {
  'GET yo': (u) => ({ correo: u.correo, empresa: u.empresa, dueno: !!u.dueno, cambiar: !!u.cambiar, ia: hayIA(), entrada: u.entrada, hoy: N.hoy(), unidades: UNIDADES.map((x) => [x, PLURAL[x]]), productos: u.empresa_id ? uno('SELECT count(*) AS n FROM productos WHERE empresa_id = ?', u.empresa_id).n : 0 }),
  'POST salir': (u, d, q, s) => { haz('DELETE FROM sesiones WHERE hash = ?', testigo(q)); s.setHeader('Set-Cookie', 'sesion=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return {}; },
  'POST clave': async (u, d, q, s) => {
    const n = typeof d.nueva === 'string' ? d.nueva : ''; if (n.length < 10 || n.length > 200) mal('La contraseña nueva necesita al menos 10 caracteres.');
    frena('c' + u.id, 10);
    if (!await coincide(String(d.actual || ''), uno('SELECT clave FROM usuarios WHERE id = ?', u.id).clave)) { apuntaFallo('c' + u.id); mal('La contraseña actual no es esa.'); }
    if (n === d.actual) mal('Pon una contraseña distinta de la actual.');
    const c = await cifra(n); haz('UPDATE usuarios SET clave = ?, cambiar = 0 WHERE id = ?', c, u.id);
    haz('DELETE FROM sesiones WHERE usuario_id = ?', u.id); abreSesion(s, u.id); return {};
  },

  'GET productos': (u) => todos('SELECT codigo, nombre, unidad, por_caja, precio, coste, stock, minimo, reponer, proveedor, oferta, oferta_hasta FROM productos WHERE empresa_id = ? ORDER BY codigo', u.empresa_id),
  'POST productos/importar': (u, d) => {
    const fs2 = tabla(txt(d.texto, 3e6, 3, 'El archivo está vacío.')); if (fs2.length > 20001) mal('Como mucho, 20.000 productos.');
    const c = columnas(fs2, { codigo: /^(codigo|cod|referencia|ref|sku|articulo)\b/, nombre: /^(nombre|descripcion|producto|denominacion)\b/, unidad: /^(unidad|ud|uds|medida|unidad de venta)$/, por_caja: /(por caja|uds caja|unidades caja)/, precio: /^(precio(?! (de )?(coste|compra|oferta))|pvp|tarifa)\b/, coste: /^(coste|precio (de )?(coste|compra))\b/, stock: /^(stock|existencias)$/, minimo: /^(stock )?minimo\b/, reponer: /^reponer\b/, proveedor: /^proveedor\b/ });
    if (c.codigo < 0 || c.nombre < 0) mal('Necesito al menos dos columnas: código y nombre.');
    let bien = 0; const saltadas = [];
    junto(() => {
      const donde = d.sustituir ? todos("SELECT codigo, hueco FROM productos WHERE empresa_id = ? AND hueco <> ''", u.empresa_id) : [];
      if (d.sustituir) haz('DELETE FROM productos WHERE empresa_id = ?', u.empresa_id);
      fs2.forEach((f, i) => {
        const cod = (f[c.codigo] || '').slice(0, 60), nom = (f[c.nombre] || '').slice(0, 200); if (!cod || !nom) { saltadas.push(i + 1); return; }
        guardaProducto(u.empresa_id, { codigo: cod, nombre: nom, unidad: unidad(f[c.unidad]), por_caja: numero(f[c.por_caja]), precio: numero(f[c.precio]), coste: numero(f[c.coste]), stock: numero(f[c.stock]), minimo: numero(f[c.minimo]), reponer: numero(f[c.reponer]), proveedor: (f[c.proveedor] || '').slice(0, 120) || null, oferta: null, oferta_hasta: null }, true); bien++;
      });
      donde.forEach((x) => haz('UPDATE productos SET hueco = ? WHERE empresa_id = ? AND codigo = ?', x.hueco, u.empresa_id, x.codigo)); // el sitio en el almacén no se pierde
      if (!bien) mal('No he encontrado productos. Pon el código y el nombre en columnas separadas.');
      anota(u, 'Catálogo: ' + bien + ' productos subidos');
    });
    return { bien, saltadas: saltadas.length };
  },
  'POST productos/guardar': (u, d) => {
    const cod = txt(d.codigo, 60, 1, 'Falta el código.'), nom = txt(d.nombre, 200, 1, 'Falta el nombre.');
    if (d.oferta_hasta && !dia(d.oferta_hasta)) mal('La fecha de la oferta no es correcta.');
    // Una cuenta de existencias en negativo se conserva si no la tocas
    const antes = uno('SELECT stock FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, cod), st = /^-/.test(String(d.stock ?? '')) && antes ? antes.stock : numero(d.stock);
    guardaProducto(u.empresa_id, { codigo: cod, nombre: nom, unidad: unidad(d.unidad), por_caja: numero(d.por_caja), precio: numero(d.precio), coste: numero(d.coste), stock: st, minimo: numero(d.minimo), reponer: numero(d.reponer), proveedor: txt(d.proveedor, 120), oferta: numero(d.oferta), oferta_hasta: dia(d.oferta_hasta) }); return {};
  },
  'POST productos/borrar': (u, d) => { haz('DELETE FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, txt(d.codigo, 60, 1)); return {}; },

  'GET clientes': (u) => { const a = todos('SELECT a.id, a.cliente_id, a.dice, a.codigo FROM alias a JOIN clientes c ON c.id = a.cliente_id WHERE c.empresa_id = ? ORDER BY a.dice', u.empresa_id); const pr = todos('SELECT p.cliente_id, p.codigo, p.precio FROM precios p JOIN clientes c ON c.id = p.cliente_id WHERE c.empresa_id = ? ORDER BY p.codigo', u.empresa_id); return todos('SELECT id, codigo, nombre, telefono, correo, nota, descuento, zona, direccion, parada, lat, lon, desde, hasta, (SELECT max(creado) FROM pedidos p WHERE p.cliente_id = clientes.id) AS ultimo FROM clientes WHERE empresa_id = ? ORDER BY nombre COLLATE NOCASE', u.empresa_id).map((c) => ({ ...c, alias: a.filter((x) => x.cliente_id === c.id), precios: pr.filter((x) => x.cliente_id === c.id) })); },
  'POST clientes/guardar': (u, d) => {
    const v = [txt(d.nombre, 120, 1, 'Falta el nombre.'), txt(d.codigo, 60), txt(d.telefono, 30), txt(d.correo, 200).toLowerCase(), txt(d.nota, 500), numero(d.descuento) || 0, txt(d.zona, 60), txt(d.direccion, 200), numero(d.parada)], g = sitio(d.ubicacion); v.push(g.lat, g.lon, ...horario(d.desde, d.hasta)); if (v[5] > 100) mal('El descuento no puede pasar del 100 %.');
    const otro = todos('SELECT id, nombre FROM clientes WHERE empresa_id = ?', u.empresa_id).find((c) => llano(c.nombre) === llano(v[0]) && c.id !== +d.id); if (otro) mal('Ya tienes un cliente con ese nombre.');
    if (d.id) { suCliente(u, d.id); haz('UPDATE clientes SET nombre = ?, codigo = ?, telefono = ?, correo = ?, nota = ?, descuento = ?, zona = ?, direccion = ?, parada = ?, lat = ?, lon = ?, desde = ?, hasta = ? WHERE id = ?', ...v, +d.id); return { id: +d.id }; }
    return { id: Number(haz('INSERT INTO clientes (nombre, codigo, telefono, correo, nota, descuento, zona, direccion, parada, lat, lon, desde, hasta, empresa_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ...v, u.empresa_id).lastInsertRowid) };
  },
  'POST clientes/importar': (u, d) => {
    const f = tabla(txt(d.texto, 1e6, 3, 'El archivo está vacío.')).slice(0, 20001), c = columnas(f, { codigo: /^(codigo|cod)\b/, nombre: /^(nombre|cliente|razon social)\b/, telefono: /^(telefono|movil|tel)\b/, correo: /^(correo|email|e mail)\b/, descuento: /^(descuento|dto)\b/, zona: /^(zona|ruta)\b/, direccion: /^(direccion|domicilio)\b/, parada: /^(parada|orden)\b/, ubicacion: /^(ubicacion|coordenadas|mapa)\b/, desde: /^(desde|abre)\b/, hasta: /^(hasta|cierra)\b/ }, 4);
    if (c.nombre < 0) mal('Necesito una columna con el nombre.'); let bien = 0;
    junto(() => f.forEach((x) => { const n = (x[c.nombre] || '').slice(0, 120); if (!n) return; const k = uno('SELECT * FROM clientes WHERE empresa_id = ? AND nombre = ?', u.empresa_id, n) || {}, o = (q, m) => (x[c[q]] || '').slice(0, m) || k[q] || '', w = [o('codigo', 60), o('telefono', 30), o('correo', 200).toLowerCase(), Math.min(100, numero(x[c.descuento]) ?? k.descuento ?? 0), o('zona', 60), o('direccion', 200), numero(x[c.parada]) ?? k.parada ?? null], g = L.punto(x[c.ubicacion]) || k, hs = ['desde', 'hasta'].map((q) => { const m = L.minutos((x[c[q]] || '').trim()); return m === null ? k[q] || '' : L.hora(m); }); w.push(g.lat ?? null, g.lon ?? null, ...hs);
      if (k.id) haz('UPDATE clientes SET codigo = ?, telefono = ?, correo = ?, descuento = ?, zona = ?, direccion = ?, parada = ?, lat = ?, lon = ?, desde = ?, hasta = ? WHERE id = ?', ...w, k.id); else haz('INSERT INTO clientes (codigo, telefono, correo, descuento, zona, direccion, parada, lat, lon, desde, hasta, empresa_id, nombre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ...w, u.empresa_id, n); bien++; }));
    return { bien };
  },
  'POST clientes/borrar': (u, d) => { const c = suCliente(u, d.id) || mal('Falta el cliente.'); haz('DELETE FROM clientes WHERE id = ?', c.id); anota(u, 'Cliente borrado: ' + c.nombre); return {}; },
  'GET clientes/sin-pedir': (u) => N.sinPedir(u.empresa_id),
  'POST clientes/repetir': (u, d) => { // Un pedido nuevo igual que el último
    const c = suCliente(u, d.id) || mal('Falta el cliente.'), p = uno("SELECT id FROM pedidos WHERE cliente_id = ? AND estado = 'aprobado' ORDER BY id DESC LIMIT 1", c.id) || mal('Aún no tiene ningún pedido aprobado.');
    return junto(() => {
      const id = Number(haz("INSERT INTO pedidos (empresa_id, cliente_id, canal, texto, lector, creado, entrega) VALUES (?, ?, 'mano', ?, 'copia', ?, ?)", u.empresa_id, c.id, 'Copia del pedido ' + p.id, ahora(), N.siguienteLaborable()).lastInsertRowid);
      haz("INSERT INTO lineas (pedido_id, original, codigo, cantidad, unidad) SELECT ?, 'Como en el pedido ' || ?, codigo, cantidad, unidad FROM lineas WHERE pedido_id = ? ORDER BY id", id, p.id, p.id); anota(u, 'Pedido copiado del ' + p.id, id); return { id };
    });
  },
  'POST precios/guardar': (u, d) => {
    const c = suCliente(u, d.cliente_id) || mal('Falta el cliente.'), p = uno('SELECT codigo, nombre FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, String(d.codigo || '')) || mal('Elige un producto.'), v = numero(d.precio); if (v === null) mal('Escribe un precio correcto.');
    haz('INSERT INTO precios VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET precio = excluded.precio', c.id, p.codigo, v); anota(u, 'Precio de ' + c.nombre + ': ' + p.nombre + ' a ' + N.euros(v)); return {};
  },
  'POST precios/borrar': (u, d) => { const c = suCliente(u, d.id) || mal('Falta el cliente.'); haz('DELETE FROM precios WHERE cliente_id = ? AND codigo = ?', c.id, String(d.codigo || '')); return {}; },
  'POST precios/importar': (u, d) => {
    const f = tabla(txt(d.texto, 3e6, 3, 'El archivo está vacío.')).slice(0, 50001), c = columnas(f, { cliente: /^cliente\b/, codigo: /^(codigo|cod|producto|referencia|ref)\b/, precio: /^(precio|tarifa)\b/ }), busca = buscador(u); let bien = 0, saltadas = 0;
    junto(() => f.forEach((x) => { const k = busca(x[c.cliente]), v = numero(x[c.precio]), p = uno('SELECT codigo FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, x[c.codigo] || ''); if (!k || v === null || !p) { saltadas++; return; } haz('INSERT INTO precios VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET precio = excluded.precio', k, p.codigo, v); bien++; })); return { bien, saltadas };
  },

  // Se apunta el día en que se abrió el mensaje, para no escribir dos veces a la misma persona
  'POST mensajes/abierto': (u, d) => {
    if (d.que === 'pedido') { const p = suPedido(u, d.id); haz('UPDATE pedidos SET respondido = ? WHERE id = ?', N.hoy(), p.id); }
    else { const c = suCliente(u, d.id) || mal('Falta el cliente.'); haz(d.que === 'cobro' ? 'UPDATE clientes SET recordado = ? WHERE id = ?' : 'UPDATE clientes SET avisado = ? WHERE id = ?', N.hoy(), c.id); }
    return { dia: N.hoy() };
  },
  'GET cobros': (u) => N.cobros(u.empresa_id),
  'POST facturas/guardar': (u, d) => {
    const c = suCliente(u, d.cliente_id) || mal('Elige el cliente.'), n = txt(d.numero, 60, 1, 'Falta el número de factura.'), i = numero(d.importe) || mal('Escribe un importe correcto.'), v = dia(d.vence) || mal('Falta la fecha de vencimiento.');
    if (uno('SELECT 1 FROM facturas WHERE empresa_id = ? AND numero = ?', u.empresa_id, n)) mal('Ya tienes una factura con ese número.');
    haz('INSERT INTO facturas (empresa_id, cliente_id, numero, importe, vence) VALUES (?, ?, ?, ?, ?)', u.empresa_id, c.id, n, N.redondo(i), v); return {};
  },
  'POST facturas/importar': (u, d) => {
    const f = tabla(txt(d.texto, 3e6, 3, 'El archivo está vacío.')).slice(0, 20001), c = columnas(f, { numero: /^(numero|num|n|factura)\b/, cliente: /^cliente\b/, importe: /^(importe|total|pendiente)\b/, vence: /^(vence|vencimiento|fecha)\b/ }), busca = buscador(u); let bien = 0, saltadas = 0;
    junto(() => f.forEach((x) => { const k = busca(x[c.cliente]), i = numero(x[c.importe]), v = dia(x[c.vence]), n = (x[c.numero] || '').slice(0, 60); if (!k || !i || !v || !n) { saltadas++; return; } haz('INSERT INTO facturas (empresa_id, cliente_id, numero, importe, vence) VALUES (?, ?, ?, ?, ?) ON CONFLICT (empresa_id, numero) DO UPDATE SET cliente_id = excluded.cliente_id, importe = excluded.importe, vence = excluded.vence', u.empresa_id, k, n, N.redondo(i), v); bien++; })); return { bien, saltadas };
  },
  'POST facturas/cobrada': (u, d) => { const f = uno('SELECT * FROM facturas WHERE id = ? AND empresa_id = ?', +d.id || 0, u.empresa_id) || mal('Esa factura no existe.'); haz('UPDATE facturas SET cobrada = ? WHERE id = ?', d.no ? null : N.hoy(), f.id); anota(u, 'Factura ' + f.numero + (d.no ? ' vuelve a estar pendiente' : ' cobrada')); return {}; },
  'POST facturas/borrar': (u, d) => { haz('DELETE FROM facturas WHERE id = ? AND empresa_id = ?', +d.id || 0, u.empresa_id); return {}; },
  'GET almacen': (u, d) => N.almacen(u.empresa_id, dia(d.dia) || N.siguienteLaborable(), d.mio === '1'),
  'POST almacen/reparto': (u, d) => { const g = sitio(d.ubicacion), h = horario(d.sale, '')[0] || '08:00'; haz('UPDATE empresas SET lat = ?, lon = ?, sale = ?, caben = ? WHERE id = ?', g.lat, g.lon, h, numero(d.caben) || null, u.empresa_id); return {}; },
  'GET almacen/sitios': (u) => N.sitios(u.empresa_id),
  'POST almacen/medidas': (u, d) => {
    const p = Math.round(numero(d.pasillos) || 0), h = Math.round(numero(d.huecos) || 0); if (p < 1 || p > 26 || h < 1 || h > 60) mal('Puedes poner de 1 a 26 pasillos y de 1 a 60 huecos en cada uno.');
    const hay = new Set(L.huecos(p, h).map((x) => x.hueco));
    junto(() => { haz('UPDATE empresas SET pasillos = ?, huecos = ? WHERE id = ?', p, h, u.empresa_id); todos("SELECT codigo, hueco FROM productos WHERE empresa_id = ? AND hueco <> ''", u.empresa_id).filter((x) => !hay.has(x.hueco)).forEach((x) => N.ubica(u.empresa_id, x.codigo, '')); }); return {};
  },
  'POST almacen/ubicar': (u, d) => {
    const c = txt(d.codigo, 60, 1, 'Falta el producto.'), h = txt(d.hueco, 6), e = uno('SELECT pasillos, huecos FROM empresas WHERE id = ?', u.empresa_id); if (!uno('SELECT 1 AS si FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, c)) mal('Ese producto no existe.');
    if (h && !L.huecos(e.pasillos || 0, e.huecos || 0).some((x) => x.hueco === h)) mal('Ese hueco no existe.');
    junto(() => N.ubica(u.empresa_id, c, h)); return {};
  },
  // Da sitio de una vez a todo lo que no lo tiene
  'POST almacen/colocar': (u) => { const s = Object.entries(N.sitios(u.empresa_id).sitios || {}); junto(() => s.forEach(([c, h]) => N.ubica(u.empresa_id, c, h))); return { bien: s.length }; },
  'POST almacen/recibido': (u, d) => { const n = numero(d.cantidad) || mal('Escribe una cantidad correcta.'), ca = d.caduca ? dia(d.caduca) || mal('La fecha de caducidad no es correcta.') : '', r = haz('UPDATE productos SET stock = round(coalesce(stock, 0) + ?, 4) WHERE empresa_id = ? AND codigo = ?', n, u.empresa_id, String(d.codigo || '')); if (!r.changes) mal('Ese producto no existe.'); anota(u, 'Género recibido: ' + String(n).replace('.', ',') + ' de ' + d.codigo);
    if (ca) haz('INSERT INTO lotes (empresa_id, codigo, lote, caduca, cantidad) VALUES (?, ?, ?, ?, ?)', u.empresa_id, d.codigo, txt(d.lote, 60), ca, n);
    // Dice dónde guardarlo. Si es la primera vez, le da sitio
    const x = N.sitios(u.empresa_id); if (!x.pasillos) return {}; const p = x.productos.find((y) => y.codigo === d.codigo), h = p.hueco || x.sitios[p.codigo] || ''; if (h && !p.hueco) N.ubica(u.empresa_id, p.codigo, h); return { nombre: p.nombre, hueco: h, nuevo: !p.hueco, lleno: !h }; },
  // Retirar un lote: se descuenta de las existencias. De paso se olvidan los lotes de ese producto que ya se gastaron
  'POST lotes/borrar': (u, d) => {
    const quedan = N.caducan(u.empresa_id), x = quedan.find((y) => y.id === +d.id); if (!x) return {};
    junto(() => {
      todos('SELECT id FROM lotes WHERE empresa_id = ? AND codigo = ?', u.empresa_id, x.codigo).filter((l) => l.id === x.id || !quedan.some((y) => y.id === l.id)).forEach((l) => haz('DELETE FROM lotes WHERE id = ?', l.id));
      haz('UPDATE productos SET stock = round(stock - ?, 4) WHERE empresa_id = ? AND codigo = ?', x.queda, u.empresa_id, x.codigo); anota(u, 'Retirado por caducidad: ' + x.cuanto + ' de ' + x.codigo);
    }); return {};
  },
  // Lo que pasa en cada parada: entregado, entregado con incidencia, no entregado o deshacer
  'POST entrega': (u, d) => {
    const ids = Array.isArray(d.pedidos) ? d.pedidos.slice(0, 50) : [], nota = txt(d.incidencia, 300), si = d.entregado ? ahora() : null; if (!ids.length) mal('Falta el pedido.');
    junto(() => ids.forEach((id) => { const p = suPedido(u, id); if (p.estado !== 'aprobado') mal('Ese pedido no está aprobado.'); haz('UPDATE pedidos SET entregado = ?, incidencia = ? WHERE id = ?', si, nota, p.id); anota(u, nota ? (si ? 'Entregado con incidencia: ' : 'No entregado: ') + nota : si ? 'Entregado' : 'Entrega deshecha', p.id); })); return {};
  },
  'GET resumen': (u, d) => N.resumen(u.empresa_id, /^20\d\d-(0[1-9]|1[0-2])$/.test(d.mes) ? d.mes : N.hoy().slice(0, 7)),
  'POST alias/borrar': (u, d) => { haz('DELETE FROM alias WHERE id = ? AND cliente_id IN (SELECT id FROM clientes WHERE empresa_id = ?)', +d.id || 0, u.empresa_id); return {}; },

  'GET pedidos': (u) => todos("SELECT p.id, p.canal, p.de, p.estado, p.creado, p.exportado, p.entrega, c.nombre AS cliente, (SELECT count(*) FROM lineas l WHERE l.pedido_id = p.id AND (l.duda != '' OR l.codigo IS NULL)) AS dudas FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id WHERE p.empresa_id = ? ORDER BY p.estado = 'nuevo' DESC, p.id DESC LIMIT 300", u.empresa_id),
  'GET pedido': (u, d) => completo(u, d.id),
  'POST pedidos': async (u, d) => ({ id: await nuevoPedido(u, { cliente: suCliente(u, d.cliente_id), texto: txt(d.texto, 20000), archivo: typeof d.archivo === 'string' ? d.archivo : null, canal: d.archivo ? 'archivo' : 'mano' }) }),
  'POST pedido/cliente': (u, d) => { const p = abierto(u, d.id), c = suCliente(u, d.cliente_id); haz('UPDATE pedidos SET cliente_id = ? WHERE id = ?', c ? c.id : null, p.id); anota(u, 'Cliente: ' + (c ? c.nombre : 'sin asignar'), p.id); return completo(u, p.id); },
  'POST pedido/entrega': (u, d) => { const p = abierto(u, d.id), v = dia(d.entrega) || mal('Esa fecha no es correcta.'); haz('UPDATE pedidos SET entrega = ? WHERE id = ?', v, p.id); return completo(u, p.id); },
  'POST pedido/linea': (u, d) => {
    const p = abierto(u, d.id), pr = uno('SELECT codigo, nombre FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, String(d.codigo || '')), n = numero(d.cantidad), un = unidad(d.unidad);
    if (!pr) mal('Elige un producto.'); if (!n || n >= 100000) mal('Escribe una cantidad correcta.'); if (!un) mal('Elige la unidad.');
    junto(() => {
      if (d.linea) {
        const l = uno('SELECT * FROM lineas WHERE id = ? AND pedido_id = ?', +d.linea, p.id); if (!l) mal('Esa línea ya no está.');
        haz("UPDATE lineas SET codigo = ?, cantidad = ?, unidad = ?, duda = '' WHERE id = ?", pr.codigo, n, un, l.id);
        // Aprende cómo llama este cliente al producto, si había duda o lo has cambiado
        if (p.cliente_id && l.dice && (l.codigo !== pr.codigo || l.opciones !== '[]')) { haz('INSERT INTO alias (cliente_id, dice, codigo) VALUES (?, ?, ?) ON CONFLICT (cliente_id, dice) DO UPDATE SET codigo = excluded.codigo', p.cliente_id, l.dice, pr.codigo); anota(u, 'Aprendido: «' + l.dice + '» es ' + pr.nombre, p.id); }
        anota(u, 'Línea revisada: ' + cuanto(n, un) + ' de ' + pr.nombre, p.id);
      } else { haz("INSERT INTO lineas (pedido_id, original, codigo, cantidad, unidad) VALUES (?, 'Añadido a mano', ?, ?, ?)", p.id, pr.codigo, n, un); anota(u, 'Añadido: ' + cuanto(n, un) + ' de ' + pr.nombre, p.id); }
    });
    return completo(u, p.id);
  },
  'POST pedido/quitar': (u, d) => { const p = abierto(u, d.id), l = uno('SELECT original FROM lineas WHERE id = ? AND pedido_id = ?', +d.linea || 0, p.id); if (l) { haz('DELETE FROM lineas WHERE id = ?', +d.linea); anota(u, 'Línea quitada: ' + l.original, p.id); } return completo(u, p.id); },
  'POST pedido/aprobar': (u, d) => {
    const p = completo(u, abierto(u, d.id).id); if (!p.cliente_id) mal('Di primero de qué cliente es.'); if (!p.lineas.length) mal('El pedido no tiene líneas.');
    if (p.lineas.some((l) => l.duda || !l.codigo || !l.cantidad || !l.unidad)) mal('Quedan dudas por resolver.');
    const falta = p.lineas.find((l) => !uno('SELECT 1 FROM productos WHERE empresa_id = ? AND codigo = ?', u.empresa_id, l.codigo)); if (falta) mal('El producto ' + falta.codigo + ' ya no está en el catálogo.');
    junto(() => {
      p.lineas.forEach((l) => { haz('UPDATE lineas SET importe = ?, coste = ? WHERE id = ?', l.importe, l.coste, l.id); N.saca(u.empresa_id, l); });
      haz("UPDATE pedidos SET estado = 'aprobado', aprobado = ?, entrega = coalesce(entrega, ?) WHERE id = ?", N.hoy(), N.siguienteLaborable(), p.id); anota(u, 'Pedido aprobado', p.id);
    });
    return completo(u, p.id);
  },
  'POST pedido/descartar': (u, d) => { const p = abierto(u, d.id); haz("UPDATE pedidos SET estado = 'descartado' WHERE id = ?", p.id); anota(u, 'Pedido descartado', p.id); return completo(u, p.id); },
  'POST pedido/reabrir': (u, d) => { const p = suPedido(u, d.id); junto(() => { N.devuelve(u.empresa_id, p.id); haz("UPDATE pedidos SET estado = 'nuevo', exportado = NULL, aprobado = NULL, entregado = NULL, incidencia = '' WHERE id = ?", p.id); }); anota(u, p.exportado ? 'Pedido reabierto (ya se había descargado)' : 'Pedido reabierto', p.id); return completo(u, p.id); },
  'POST pedido/borrar': (u, d) => { const p = suPedido(u, d.id); haz('DELETE FROM pedidos WHERE id = ?', p.id); anota(u, 'Pedido ' + p.id + ' borrado'); return {}; },
  // Descarga los aprobados que aún no se han descargado, o uno suelto
  'POST exportar': (u, d) => junto(() => {
    const ps = d.id ? [suPedido(u, d.id)].filter((p) => p.estado === 'aprobado') : todos("SELECT id, creado FROM pedidos WHERE empresa_id = ? AND estado = 'aprobado' AND exportado IS NULL ORDER BY id", u.empresa_id);
    if (!ps.length) mal('No hay pedidos aprobados sin descargar.');
    const celda = (v) => { v = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, coma = (n) => n === null || n === undefined ? '' : String(n).replace('.', ',');
    const f = [['pedido', 'fecha', 'codigo_cliente', 'cliente', 'codigo', 'descripcion', 'cantidad', 'unidad', 'precio', 'importe', 'entrega']];
    ps.forEach((p) => todos('SELECT c.codigo AS cc, c.nombre AS cn, l.codigo, pr.nombre, l.cantidad, l.unidad, l.importe, p.entrega FROM lineas l JOIN pedidos p ON p.id = l.pedido_id LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN productos pr ON pr.codigo = l.codigo AND pr.empresa_id = p.empresa_id WHERE p.id = ? ORDER BY l.id', p.id)
      .forEach((l) => f.push([p.id, p.creado.slice(0, 10), l.cc, l.cn, l.codigo, l.nombre, coma(l.cantidad), l.unidad, coma(l.importe === null ? null : N.redondo(l.importe / l.cantidad, 4)), coma(l.importe), l.entrega])));
    ps.forEach((p) => { haz('UPDATE pedidos SET exportado = ? WHERE id = ?', ahora(), p.id); anota(u, 'Pedido descargado', p.id); });
    return { nombre: 'pedidos_' + ahora().slice(0, 10) + (d.id ? '_' + ps[0].id : '') + '.csv', csv: '\ufeff' + f.map((x) => x.map(celda).join(';')).join('\r\n'), pedidos: ps.length };
  }),
  'GET registro': (u) => todos('SELECT pedido_id, quien, texto, cuando FROM registro WHERE empresa_id = ? ORDER BY id DESC LIMIT 200', u.empresa_id),
  'POST entrada/nueva': (u) => { const e = azar(24); haz('UPDATE empresas SET entrada = ? WHERE id = ?', e, u.empresa_id); anota(u, 'Dirección de entrada cambiada'); return { entrada: e }; }
};
// Solo para el dueño de Samaritano: dar de alta empresas
const DUENO = {
  'GET empresas': () => todos("SELECT e.id, e.nombre, e.activa, e.creada, (SELECT group_concat(correo, ', ') FROM usuarios WHERE empresa_id = e.id) AS usuarios, (SELECT count(*) FROM pedidos WHERE empresa_id = e.id) AS pedidos, (SELECT count(*) FROM pedidos WHERE empresa_id = e.id AND creado >= ?) AS mes FROM empresas e ORDER BY e.nombre", ahora().slice(0, 7)),
  'POST empresas': async (u, d) => {
    const n = d.empresa_id ? null : txt(d.nombre, 120, 1, 'Falta el nombre de la empresa.'), c = correo(d.correo), clave = azar(9), cif = await cifra(clave);
    if (uno('SELECT 1 FROM usuarios WHERE correo = ?', c)) mal('Ese correo ya tiene cuenta.');
    if (d.empresa_id && !uno('SELECT 1 FROM empresas WHERE id = ?', +d.empresa_id)) mal('Esa empresa no existe.');
    junto(() => { const e = d.empresa_id ? +d.empresa_id : haz('INSERT INTO empresas (nombre, entrada, creada) VALUES (?, ?, ?)', n, azar(24), ahora()).lastInsertRowid; haz('INSERT INTO usuarios (empresa_id, correo, clave) VALUES (?, ?, ?)', e, c, cif); });
    return { correo: c, clave };
  },
  'POST empresas/clave': async (u, d) => { const c = correo(d.correo), x = uno('SELECT id FROM usuarios WHERE correo = ? AND dueno = 0', c) || mal('Ese correo no tiene cuenta.'), clave = azar(9); const cif = await cifra(clave); haz('UPDATE usuarios SET clave = ?, cambiar = 1 WHERE id = ?', cif, x.id); haz('DELETE FROM sesiones WHERE usuario_id = ?', x.id); return { correo: c, clave }; },
  'POST empresas/activa': (u, d) => { haz('UPDATE empresas SET activa = ? WHERE id = ?', d.activa ? 1 : 0, +d.id || 0); return {}; }
};
const LIBRES = ['GET yo', 'POST salir', 'POST clave'];

/* ---------- Servidor ---------- */
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const PUBLICOS = new Map(fs.readdirSync(path.join(__dirname, 'public')).map((n) => ['/' + n, n])); PUBLICOS.set('/', 'index.html');
async function cuerpo(q, max) {
  const t = []; let n = 0;
  for await (const c of q) { n += c.length; if (n > max) throw new Fallo(413, 'El archivo pesa demasiado.'); t.push(c); }
  try { const d = JSON.parse(Buffer.concat(t).toString('utf8') || '{}'); if (d && typeof d === 'object' && !Array.isArray(d)) return d; } catch { /* sigue abajo */ }
  return mal('No entiendo lo que me has enviado.');
}
async function atiende(q, s) {
  const url = new URL(q.url, 'http://x'), ruta = url.pathname;
  if (ruta === '/salud') { uno('SELECT 1'); return { ok: true }; }
  if (!ruta.startsWith('/api/') && !ruta.startsWith('/entrada/')) {
    if (q.method !== 'GET' && q.method !== 'HEAD') throw new Fallo(405, 'No permitido.');
    const f = PUBLICOS.get(ruta); if (!f) throw new Fallo(404, 'Esa página no existe.');
    s.writeHead(200, { 'Content-Type': TIPOS[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': /woff2|png|ico/.test(f) ? 'public, max-age=604800' : 'no-cache' });
    fs.createReadStream(path.join(__dirname, 'public', f)).pipe(s); return undefined;
  }
  // Entrada automática: otro programa manda aquí los pedidos de WhatsApp o del correo
  if (ruta.startsWith('/entrada/')) {
    if (q.method !== 'POST') throw new Fallo(405, 'No permitido.');
    const e = uno('SELECT id FROM empresas WHERE entrada = ? AND activa = 1', ruta.slice(9)); if (!e) throw new Fallo(404, 'Dirección de entrada desconocida.');
    const d = await cuerpo(q, 15e6), de = txt(d.de, 200, 1, 'Falta «de»: el teléfono o correo de quien pide.'), cifras = de.replace(/\D/g, '').slice(-9), cs = todos('SELECT * FROM clientes WHERE empresa_id = ?', e.id);
    const c = cs.find((x) => (x.correo && x.correo === de.toLowerCase()) || (!de.includes('@') && cifras.length === 9 && x.telefono.replace(/\D/g, '').slice(-9) === cifras)) || null;
    return { id: await nuevoPedido({ empresa_id: e.id, correo: 'Entrada automática' }, { cliente: c, texto: txt(d.texto, 20000), archivo: typeof d.archivo === 'string' ? d.archivo : null, canal: de.includes('@') ? 'correo' : 'WhatsApp', de }) };
  }
  // Solo se aceptan órdenes que salen de nuestra propia página
  if (q.method === 'POST') {
    if (!/^application\/json\b/.test(q.headers['content-type'] || '')) throw new Fallo(415, 'Formato no admitido.');
    if (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host) throw new Fallo(403, 'Petición de otra web.');
  }
  const clave = q.method + ' ' + ruta.slice(5);
  if (clave === 'POST entrar') {
    const d = await cuerpo(q, 5000), c = String(d.correo || '').trim().toLowerCase().slice(0, 200), k = ip(q) + '|' + c;
    frena(k, 10); frena(c, 50);
    const u = uno('SELECT u.id, u.clave FROM usuarios u LEFT JOIN empresas e ON e.id = u.empresa_id WHERE u.correo = ? AND (u.dueno = 1 OR e.activa = 1)', c);
    if (!await coincide(String(d.clave || '').slice(0, 200), u ? u.clave : await FALSA) || !u) { apuntaFallo(k); apuntaFallo(c); throw new Fallo(401, 'El correo o la contraseña no son correctos.'); }
    fallos.delete(k); abreSesion(s, u.id); return {};
  }
  const u = quien(q); if (!u) throw new Fallo(401, 'Inicia sesión.');
  if (u.cambiar && !LIBRES.includes(clave)) throw new Fallo(403, 'Cambia primero la contraseña.');
  if (clave === 'GET archivo') {
    const a = uno('SELECT archivo, tipo FROM pedidos WHERE id = ? AND empresa_id = ?', +url.searchParams.get('id') || 0, u.empresa_id || 0); if (!a || !a.archivo) throw new Fallo(404, 'No hay archivo.');
    s.writeHead(200, { 'Content-Type': a.tipo, 'Content-Disposition': 'inline; filename="pedido.' + a.tipo.split('/')[1] + '"', 'Cache-Control': 'private, no-store' }); s.end(Buffer.from(a.archivo)); return undefined;
  }
  const f = LIBRES.includes(clave) ? R[clave] : u.dueno ? Object.hasOwn(DUENO, clave) && DUENO[clave] : Object.hasOwn(R, clave) && R[clave];
  if (!f) throw new Fallo(404, 'Eso no existe.');
  return f(u, q.method === 'POST' ? await cuerpo(q, 15e6) : Object.fromEntries(url.searchParams), q, s);
}
const servidor = http.createServer(async (q, s) => {
  s.setHeader('X-Content-Type-Options', 'nosniff'); s.setHeader('Referrer-Policy', 'same-origin'); s.setHeader('X-Frame-Options', 'DENY'); s.setHeader('X-Robots-Tag', 'noindex');
  s.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  if (SEGURO) s.setHeader('Strict-Transport-Security', 'max-age=31536000');
  let c = 200, r;
  try { r = await atiende(q, s); if (r === undefined) return; } catch (e) {
    if (e instanceof Fallo) { c = e.codigo; r = { error: e.message }; } else { console.error(e); c = 500; r = { error: 'Algo ha fallado. Prueba otra vez.' }; }
    if (c === 413) s.setHeader('Connection', 'close');
  }
  if (s.headersSent) { s.end(); return; }
  s.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); s.end(JSON.stringify(r));
});
servidor.requestTimeout = 120000;

async function arranca() {
  if (!uno('SELECT 1 FROM usuarios WHERE dueno = 1')) {
    const c = (process.env.DUENO_CORREO || '').trim().toLowerCase(), p = process.env.DUENO_CLAVE || '';
    if (!c || p.length < 10) { console.error('Faltan DUENO_CORREO y DUENO_CLAVE (al menos 10 caracteres) para crear tu cuenta.'); process.exit(1); }
    haz('INSERT INTO usuarios (correo, clave, dueno, cambiar) VALUES (?, ?, 1, 0)', c, await cifra(p));
  }
  const limpia = () => { try { haz('DELETE FROM sesiones WHERE caduca < ?', Date.now()); fallos.forEach((f, k) => { if (f.hasta < Date.now()) fallos.delete(k); }); copia(); } catch (e) { console.error('Copia:', e.message); } };
  limpia(); setInterval(limpia, 36e5).unref();
  servidor.listen(PUERTO, () => console.log('Samaritano en el puerto ' + servidor.address().port + (hayIA() ? ', con IA' : ', sin IA: solo lee texto')));
}
process.on('SIGTERM', () => { servidor.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });
arranca();
