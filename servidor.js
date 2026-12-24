// Samaritano: servidor de la aplicación. Se arranca con «npm start». Los ajustes van en variables de entorno (ver LEEME.md)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { promisify } = require('util');
const { uno, todos, haz, junto, copia } = require('./lib/datos.js');
const { hayIA } = require('./lib/leer.js');
const { R, Fallo, mal, ahora, azar, txt, correo, prepara, lee, guarda, remite, aMano } = require('./lib/rutas.js');

const PUERTO = process.env.PORT || 3000, SEGURO = process.env.NODE_ENV === 'production';
const DIAS_SESION = 14;
const scrypt = promisify(crypto.scrypt), huella = (t) => crypto.createHash('sha256').update(t).digest('hex');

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

const nuevoPedido = async (u, x) => { const p = prepara(u, x), r = await lee(p); return guarda(u, x, r, p.archivo, p.tipo); };

/* ---------- Lo que se puede pedir al servidor ---------- */
// Lo propio de este servidor. Lo demás está en lib/rutas.js
Object.assign(R, {
  'POST salir': (u, d, q, s) => { haz('DELETE FROM sesiones WHERE hash = ?', testigo(q)); s.setHeader('Set-Cookie', 'sesion=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return {}; },
  'POST clave': async (u, d, q, s) => {
    const n = typeof d.nueva === 'string' ? d.nueva : ''; if (n.length < 10 || n.length > 200) mal('La contraseña nueva necesita al menos 10 caracteres.');
    frena('c' + u.id, 10);
    if (!await coincide(String(d.actual || ''), uno('SELECT clave FROM usuarios WHERE id = ?', u.id).clave)) { apuntaFallo('c' + u.id); mal('La contraseña actual no es esa.'); }
    if (n === d.actual) mal('Pon una contraseña distinta de la actual.');
    const c = await cifra(n); haz('UPDATE usuarios SET clave = ?, cambiar = 0 WHERE id = ?', c, u.id);
    haz('DELETE FROM sesiones WHERE usuario_id = ?', u.id); abreSesion(s, u.id); return {};
  },
  'POST pedidos': async (u, d) => ({ id: await nuevoPedido(u, aMano(u, d)) })
});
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
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8' };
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
    const d = await cuerpo(q, 15e6), u = { empresa_id: e.id, correo: 'Entrada automática' };
    return { id: await nuevoPedido(u, remite(u, d)) };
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
