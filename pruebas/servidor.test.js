// Pruebas del servidor. La IA está simulada: no gasta nada ni sale a internet. Se lanzan con «npm test»
'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const DUENO = { correo: 'dueno@ejemplo.es', clave: 'clave-de-pruebas' }, FOTO = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(20)]).toString('base64');
// Con BASE44=1 se prueba la versión de Base44, con la plataforma imitada
const B44 = !!process.env.BASE44, SOLO = { skip: B44 && 'solo en el servidor propio' };
let ia, modo = 'bien', pedidas = [], ps = [];

function levanta(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sam-')), limpio = { ...process.env, NODE_ENV: '' }; delete limpio.ANTHROPIC_API_KEY;
  const p = spawn(process.execPath, ['--no-warnings', path.join(__dirname, B44 ? 'simula-base44.js' : '../servidor.js')], { env: { ...limpio, PORT: 0, DATOS: dir, DUENO_CORREO: DUENO.correo, DUENO_CLAVE: DUENO.clave, ...env } }); ps.push(p);
  return new Promise((ok, mal) => { p.stdout.on('data', (d) => { const m = /puerto (\d+)/.exec(d); if (m) ok({ base: 'http://localhost:' + m[1], dir }); }); p.stderr.on('data', (d) => { if (!/^IA/.test(d)) console.error(String(d)); }); p.on('exit', (c) => mal(new Error('salió ' + c))); });
}
function navegador(base) {
  let galleta = '';
  const f = async (que, d, cab = {}) => {
    const r = await fetch(base + (que[0] === '/' ? que : '/api/' + que), { method: d === undefined ? 'GET' : 'POST', headers: { cookie: galleta, ...(d === undefined ? {} : { 'content-type': 'application/json' }), ...cab }, body: d === undefined ? undefined : typeof d === 'string' ? d : JSON.stringify(d) });
    const c = r.headers.get('set-cookie'); if (c) { f.cruda = c; galleta = c.split(';')[0]; }
    return { c: r.status, d: /json/.test(r.headers.get('content-type')) ? await r.json() : await r.text(), h: r.headers };
  }; return f;
}
async function empresa(base, nombre, correo) {
  const j = navegador(base); assert.equal((await j('entrar', DUENO)).c, 200);
  const r = await j('empresas', { nombre, correo }); assert.equal(r.c, 200, JSON.stringify(r.d));
  const n = navegador(base); assert.equal((await n('entrar', { correo, clave: r.d.clave })).c, 200); if (B44) return n;
  assert.equal((await n('pedidos')).c, 403, 'obliga a cambiar la contraseña');
  assert.equal((await n('clave', { actual: r.d.clave, nueva: 'una-clave-larga' })).c, 200);
  return n;
}
const CATALOGO = 'Código;Descripción;Unidad;Uds. por caja;Precio\nV1;Tinto Crianza Rioja;caja;6;1.035,50\nV2;Blanco Verdejo;cajas;6;27,6\nV3;"Vermut; rojo ""1 L""";botella;;7,4\n;sin código;;;\nV4;=Agua mineral;caja;12;3';

let S, I;
test.before(async () => {
  ia = http.createServer(async (q, s) => {
    let t = ''; for await (const c of q) t += c; const d = JSON.parse(t); d.beta = q.headers['anthropic-beta']; pedidas.push(d);
    if (modo === 'rota') { s.writeHead(400, { 'content-type': 'application/json' }); s.end('{"type":"error","error":{"type":"invalid_request_error","message":"x"}}'); return; }
    const foto = JSON.stringify(d.output_config.format.schema).includes('ilegible');
    const r = foto ? { texto: '3 cajas de crianza\n[no se lee]', ilegible: modo === 'borrosa' } : { lineas: [
      { original: '3 cajas de crianza', como_lo_llama: 'crianza', codigo: 'V1', otras_opciones: [], cantidad: 3, unidad: 'caja', duda: null },
      { original: 'blanco del bueno', como_lo_llama: 'Blanco del bueno', codigo: 'INVENTADO', otras_opciones: ['V2', 'NO-EXISTE'], cantidad: null, unidad: null, duda: null }] };
    s.writeHead(200, { 'content-type': 'application/json' });
    s.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: d.model, content: modo === 'esquema' ? [] : [{ type: 'text', text: JSON.stringify(r) }], stop_reason: modo === 'esquema' ? 'schema_enforcement_failed' : 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }));
  }); await new Promise((ok) => ia.listen(0, ok));
  [S, I] = await Promise.all([levanta({}), levanta({ ANTHROPIC_API_KEY: 'prueba', ANTHROPIC_BASE_URL: 'http://localhost:' + ia.address().port })]);
});
test.after(() => { ps.forEach((p) => p.kill()); ia.close(); ia.closeAllConnections(); });

test('sin IA: catálogo, pedido, dudas, aprobar y descargar', async () => {
  const n = await empresa(S.base, 'Vinos Uno', 'uno@ejemplo.es');
  assert.match((await n('pedidos', { texto: '3 cajas de crianza' })).d.error, /catálogo/);
  let r = await n('productos/importar', { texto: CATALOGO }); assert.deepEqual(r.d, { bien: 4, saltadas: 1 });
  r = (await n('productos')).d; assert.equal(r[0].precio, 1035.5); assert.equal(r[1].unidad, 'caja'); assert.equal(r[2].nombre, 'Vermut; rojo "1 L"');
  const c = (await n('clientes/guardar', { nombre: 'Bar Peñón', codigo: '77', telefono: '+34 600 11 22 33' })).d.id;
  assert.match((await n('clientes/guardar', { nombre: 'bar penon' })).d.error, /Ya tienes/);
  const id = (await n('pedidos', { cliente_id: c, texto: 'Hola, 3 cajas de tinto crianza y 2 cajas de verdejo y 1 caja de patatas' })).d.id;
  let p = (await n('pedido?id=' + id)).d; assert.equal(p.lector, 'reglas'); assert.ok(p.lineas.some((l) => l.codigo === 'V1' && l.cantidad === 3 && l.unidad === 'caja'), JSON.stringify(p.lineas));
  const mal = p.lineas.find((l) => !l.codigo); assert.ok(mal); assert.match((await n('pedido/aprobar', { id })).d.error, /dudas/);
  for (const l of p.lineas) if (l.duda && l !== mal) p = (await n('pedido/linea', { id, linea: l.id, codigo: l.codigo, cantidad: l.cantidad, unidad: l.unidad })).d;
  assert.match((await n('pedido/linea', { id, codigo: 'V4', cantidad: '-2', unidad: 'caja' })).d.error, /cantidad/); assert.match((await n('pedido/linea', { id, codigo: 'NADA', cantidad: 1, unidad: 'caja' })).d.error, /producto/);
  await n('pedido/quitar', { id, linea: mal.id }); p = (await n('pedido/linea', { id, codigo: 'V4', cantidad: '1,5', unidad: 'caja' })).d; assert.equal(p.lineas.at(-1).cantidad, 1.5);
  assert.equal((await n('pedido/aprobar', { id })).d.estado, 'aprobado'); assert.match((await n('pedido/linea', { id, codigo: 'V4', cantidad: 1, unidad: 'caja' })).d.error, /cerrado/);
  r = (await n('exportar', {})).d; assert.match(r.csv, /;77;Bar Peñón;V1;Tinto Crianza Rioja;3;caja;1035,5/); assert.match(r.csv, /;'=Agua mineral;1,5;/);
  assert.match((await n('exportar', {})).d.error, /sin descargar/); assert.equal((await n('exportar', { id })).c, 200);
  assert.match((await n('pedidos', { texto: 'x', archivo: FOTO })).d.error, /activar la IA/);
});

test('con IA: códigos inventados fuera, aprende, foto y fallos', SOLO, async () => {
  const n = await empresa(I.base, 'Vinos IA', 'ia@ejemplo.es'); await n('productos/importar', { texto: CATALOGO }); const c = (await n('clientes/guardar', { nombre: 'Lola' })).d.id;
  const T = { cliente_id: c, texto: '3 cajas de crianza y blanco del bueno' };
  let id = (await n('pedidos', T)).d.id, p = (await n('pedido?id=' + id)).d; assert.equal(p.lector, 'ia'); assert.equal(p.lineas[0].duda, '');
  const b = p.lineas[1]; assert.equal(b.codigo, null); assert.deepEqual(b.opciones, ['V2']); assert.match(b.duda, /No lo encuentro.*cuántas.*unidad/);
  const e = pedidas[0]; assert.equal(e.model, 'claude-opus-5-6'); assert.equal(e.fallbacks, 'default'); assert.match(e.beta, /server-side-fallback/); assert.match(e.system[0].text, /V3 \| Vermut/);
  await n('pedido/linea', { id, linea: b.id, codigo: 'V2', cantidad: 1, unidad: 'caja' });
  id = (await n('pedidos', T)).d.id; p = (await n('pedido?id=' + id)).d; assert.match(p.aviso, /repetido/); assert.equal(p.lineas[1].codigo, 'V2', 'ha aprendido'); assert.match(p.lineas[1].duda, /^No dice cuántas/); assert.match(pedidas.at(-1).messages[0].content, /«blanco del bueno» es V2/);
  id = (await n('pedidos', { texto: '', archivo: FOTO })).d.id; p = (await n('pedido?id=' + id)).d; assert.match(p.texto, /3 cajas/); assert.match(p.aviso, /no se leen/); const a = await n('archivo?id=' + id); assert.equal(a.h.get('content-type'), 'image/png');
  assert.match((await n('pedidos', { archivo: Buffer.from('<svg onload=x>').toString('base64') })).d.error, /JPG/);
  modo = 'borrosa'; assert.match((await n('pedidos', { archivo: FOTO })).d.error, /No se lee/);
  for (modo of ['rota', 'esquema']) { id = (await n('pedidos', { texto: '4 cajas de verdejo ' + modo })).d.id; p = (await n('pedido?id=' + id)).d; assert.equal(p.lector, 'reglas'); assert.match(p.aviso, /reglas sencillas/); assert.match((await n('pedidos', { archivo: FOTO })).d.error, /No he podido leer/); }
  modo = 'bien';
});

test('cada empresa solo ve lo suyo', async () => {
  const [a, b] = [await empresa(S.base, 'A', 'a@ejemplo.es'), await empresa(S.base, 'B', 'b@ejemplo.es')];
  await a('productos/importar', { texto: CATALOGO }); await b('productos/importar', { texto: 'X1;Folios A4\nX2;Grapas' });
  const c = (await a('clientes/guardar', { nombre: 'De A' })).d.id, id = (await a('pedidos', { cliente_id: c, texto: '3 cajas de verdejo' })).d.id, l = (await a('pedido?id=' + id)).d.lineas[0].id;
  assert.equal((await b('productos')).d.length, 2); assert.equal((await b('clientes')).d.length, 0); assert.equal((await b('pedidos')).d.length, 0);
  assert.equal((await b('pedido?id=' + id)).c, 404); assert.equal((await b('archivo?id=' + id)).c, 404);
  for (const q of ['aprobar', 'descartar', 'reabrir', 'borrar']) assert.equal((await b('pedido/' + q, { id })).c, 404, q);
  assert.equal((await b('pedido/linea', { id, linea: l, codigo: 'X1', cantidad: 1, unidad: 'caja' })).c, 404); assert.equal((await b('pedido/quitar', { id, linea: l })).c, 404); assert.equal((await b('exportar', { id })).c, 404);
  assert.match((await b('clientes/guardar', { id: c, nombre: 'Robado' })).d.error, /no existe/); assert.match((await b('clientes/borrar', { id: c })).d.error, /no existe/); assert.match((await b('pedidos', { cliente_id: c, texto: '2 folios' })).d.error, /no existe/);
  assert.equal((await b('empresas')).c, 404, 'no es dueño'); assert.equal((await b('empresas', { nombre: 'x', correo: 'x@x.es' })).c, 404);
  assert.equal((await a('pedido?id=' + id)).d.lineas.length, 1);
  assert.equal((await a('constructor')).c, 404); assert.equal((await a('__proto__')).c, 404);
});

test('entrada automática: reconoce al cliente por el teléfono o el correo', async () => {
  const n = await empresa(S.base, 'Entrada', 'e@ejemplo.es'); await n('productos/importar', { texto: CATALOGO }); await n('clientes/guardar', { nombre: 'Por teléfono', telefono: '600 11 22 33' }); await n('clientes/guardar', { nombre: 'Por correo', correo: 'Pedidos@Bar.es' });
  const dir = '/entrada/' + (await n('yo')).d.entrada, x = navegador(S.base);
  await x(dir, { de: '+34600112233', texto: '2 cajas de verdejo' }); await x(dir, { de: 'pedidos@bar.es', texto: '5 cajas de verdejo' }); await x(dir, { de: '699999999', texto: 'Hola, ¿abrís mañana?' });
  const p = (await n('pedidos')).d; assert.deepEqual(p.map((y) => y.cliente), [null, 'Por correo', 'Por teléfono']); assert.deepEqual(p.map((y) => y.canal), ['WhatsApp', 'correo', 'WhatsApp']);
  assert.equal((await x('/entrada/falsa', { de: '1', texto: 'x' })).c, 404); await n('entrada/nueva', {}); assert.equal((await x(dir, { de: '1', texto: 'x' })).c, 404, 'la vieja ya no vale');
});

test('seguridad: sesiones, otras webs, archivos y muchos intentos', SOLO, async () => {
  const n = navegador(S.base); assert.equal((await n('pedidos')).c, 401); assert.equal((await n('entrar', { correo: DUENO.correo, clave: 'mala' })).c, 401);
  await n('entrar', DUENO); assert.match(n.cruda, /HttpOnly; SameSite=Lax/); assert.equal((await n('empresas')).c, 200); assert.equal((await n('pedidos')).c, 404, 'el dueño no ve pedidos');
  assert.equal((await n('empresas', { nombre: 'x', correo: 'z@z.es' }, { origin: 'https://otra.es' })).c, 403); assert.equal((await n('empresas', '{}', { 'content-type': 'text/plain' })).c, 415); assert.equal((await n('empresas', '{mal')).c, 400);
  for (const r of ['/../servidor.js', '/%2e%2e/servidor.js', '/datos/samaritano.db', '/package.json']) assert.equal((await n(r)).c, 404, r);
  assert.match((await n('/')).h.get('content-security-policy'), /script-src 'self'/);
  const e = (await n('empresas', { nombre: 'Parada', correo: 'parada@ejemplo.es' })).d, m = navegador(S.base); await m('entrar', e); const id = (await n('empresas')).d.find((y) => y.nombre === 'Parada').id; await n('empresas/activa', { id, activa: false }); assert.equal((await m('yo')).c, 401); assert.equal((await m('entrar', e)).c, 401);
  await n('salir', {}); assert.equal((await n('empresas')).c, 401);
  let u; for (let i = 0; i < 11; i++) u = await n('entrar', { correo: 'nadie@ejemplo.es', clave: 'x' }); assert.equal(u.c, 429);
  assert.equal(fs.readdirSync(path.join(S.dir, 'copias')).length, 1, 'copia diaria');
});

const N0 = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(d), HACE = (n) => N0(new Date(Date.now() - n * 864e5));
const CAT2 = 'codigo;nombre;unidad;por caja;precio;coste;stock;minimo;reponer;proveedor\nA;Aceite;caja;12;60;50;10;4;20;Olivos SL\nB;Bonito;botella;6;5;4,8;30;;;\nC;Canela;;;3;;;;;';
const linea = (n, id, codigo, cantidad, unidad) => n('pedido/linea', { id, codigo, cantidad, unidad });
async function pedido(n, c, ls) { // sale de repetir o de texto; aquí se crea con una línea y se cambian
  const id = (await n('pedidos', { cliente_id: c, texto: '1 caja de aceite ' + Math.random() })).d.id; let p = (await n('pedido?id=' + id)).d;
  for (const l of p.lineas) await n('pedido/quitar', { id, linea: l.id }); for (const l of ls) p = (await linea(n, id, ...l)).d; return p;
}

test('precios: tarifa, descuento, oferta, cajas y botellas, margen', async () => {
  const n = await empresa(S.base, 'Precios', 'precios@ejemplo.es'); assert.equal((await n('productos/importar', { texto: CAT2 })).d.bien, 3);
  const c = (await n('clientes/guardar', { nombre: 'Uno', descuento: '10' })).d.id, otro = (await n('clientes/guardar', { nombre: 'Otro', codigo: '55' })).d.id;
  let p = await pedido(n, c, [['A', 2, 'caja'], ['A', 6, 'botella'], ['B', 2, 'caja'], ['C', 1, 'caja']]);
  assert.deepEqual(p.lineas.map((l) => l.importe), [108, 27, 54, null]); assert.equal(p.total, null, 'sin unidad no se inventa el precio'); assert.match(p.lineas[2].avisos[0], /pierdes dinero/); assert.match(p.lineas[0].avisos[0], /Margen bajo: 7,4 %/);
  await n('precios/guardar', { cliente_id: c, codigo: 'A', precio: '52,5' }); p = (await n('pedido?id=' + p.id)).d; assert.equal(p.lineas[0].importe, 105); assert.match(p.lineas[0].tarifa, /este cliente/);
  const a = (await n('productos')).d.find((x) => x.codigo === 'A'); await n('productos/guardar', { ...a, oferta: 51, oferta_hasta: HACE(1) }); assert.equal((await n('pedido?id=' + p.id)).d.lineas[0].importe, 105, 'oferta caducada');
  await n('productos/guardar', { ...a, oferta: 51, oferta_hasta: HACE(0) }); p = (await n('pedido?id=' + p.id)).d; assert.equal(p.lineas[0].importe, 102); assert.match(p.lineas[0].tarifa, /oferta/);
  assert.deepEqual((await n('precios/importar', { texto: 'cliente;codigo;precio\n55;B;4\nuno;B;3\nNadie;B;1\nuno;ZZ;1' })).d, { bien: 2, saltadas: 2 }); assert.equal((await n('clientes')).d.find((x) => x.id === otro).precios[0].precio, 4);
  await n('productos/importar', { texto: 'codigo;nombre;precio\nA;Aceite virgen;1.240' }); const a2 = (await n('productos')).d[0]; assert.deepEqual([a2.precio, a2.stock, a2.unidad, a2.proveedor, a2.nombre], [1240, 10, 'caja', 'Olivos SL', 'Aceite virgen'], 'lo vacío no borra');
  await n('clientes/importar', { texto: 'nombre;zona\nUno;Norte' }); const k = (await n('clientes')).d.find((x) => x.id === c); assert.deepEqual([k.zona, k.descuento], ['Norte', 10]);
  assert.match((await n('clientes/guardar', { nombre: 'X', descuento: 120 })).d.error, /100/);
});

test('almacén: existencias, hoja, rutas y reponer', async () => {
  const n = await empresa(S.base, 'Almacen', 'alm@ejemplo.es'); await n('productos/importar', { texto: CAT2 });
  const c = (await n('clientes/guardar', { nombre: 'Bar Dos', zona: 'Centro', parada: 2, direccion: 'Calle Mayor 1', nota: 'Llamar antes' })).d.id, c2 = (await n('clientes/guardar', { nombre: 'Bar Uno', zona: 'Centro', parada: 1 })).d.id;
  let p = await pedido(n, c, [['A', 7, 'caja'], ['A', 48, 'botella']]); assert.equal(p.lineas[0].avisos.some((a) => /quedan/.test(a)), false); assert.match(p.lineas[1].avisos.join(), /No llega: quedan 10 cajas/);
  assert.match((await n('pedido/entrega', { id: p.id, entrega: '2027-02-30' })).d.error, /fecha/); await n('pedido/entrega', { id: p.id, entrega: '2027-03-01' });
  const stock = async () => (await n('productos')).d.map((x) => x.stock); await n('pedido/aprobar', { id: p.id }); assert.deepEqual(await stock(), [-1, 30, null]);
  await n('pedido/reabrir', { id: p.id }); assert.deepEqual(await stock(), [10, 30, null], 'al reabrir vuelve'); await n('pedido/reabrir', { id: p.id }); assert.deepEqual(await stock(), [10, 30, null], 'dos veces no suma de más'); await n('pedido/aprobar', { id: p.id });
  const q = await pedido(n, c2, [['A', 1, 'caja'], ['B', 1, 'botella'], ['B', 1, 'botella']]); await n('pedido/entrega', { id: q.id, entrega: '2027-03-01' }); await n('pedido/aprobar', { id: q.id });
  const a = (await n('almacen?dia=2027-03-01')).d; assert.deepEqual(a.hoja.map((h) => [h.codigo, h.unidad, h.total]), [['A', 'caja', 8], ['A', 'botella', 48], ['B', 'botella', 2]]); assert.deepEqual(a.hoja[0].para, [['Bar Dos', 7], ['Bar Uno', 1]]);
  assert.deepEqual(a.rutas[0].paradas.map((x) => x.nombre), ['Bar Uno', 'Bar Dos']); assert.match(a.rutas[0].mensaje, /2\. Bar Dos\n {3}Calle Mayor 1\n {3}Nota: Llamar antes/); assert.deepEqual(a.rutas[0].paradas[0].lineas, ['1 caja de Aceite', '2 botellas de Bonito']); assert.equal((await n('almacen?dia=2027-03-02')).d.hoja.length, 0);
  assert.equal(a.reponer[0].proveedor, 'Olivos SL'); assert.equal(a.reponer[0].productos[0].pedir, 22); await n('almacen/recibido', { codigo: 'A', cantidad: 22 }); assert.equal((await stock())[0], 20); assert.equal((await n('almacen')).d.reponer.length, 0);
  const csv = (await n('exportar', { id: q.id })).d.csv; assert.match(csv, /;A;Aceite;1;caja;60;60;2027-03-01/); assert.match(csv, /;B;Bonito;1;botella;5;5;/);
});

test('cobros: vencidas, recordatorio, importar y separación entre empresas', async () => {
  const n = await empresa(S.base, 'Cobros', 'cob@ejemplo.es'), x = await empresa(S.base, 'Ajena', 'aje@ejemplo.es'); await n('productos/importar', { texto: CAT2 });
  const c = (await n('clientes/guardar', { nombre: 'Deudor', codigo: '9' })).d.id; await n('facturas/guardar', { cliente_id: c, numero: 'F1', importe: '1.240,50', vence: HACE(10) });
  assert.match((await n('facturas/guardar', { cliente_id: c, numero: 'F1', importe: 1, vence: HACE(1) })).d.error, /Ya tienes/); assert.match((await x('facturas/guardar', { cliente_id: c, numero: 'F1', importe: 1, vence: HACE(1) })).d.error, /no existe/);
  const [y, m, d] = HACE(-5).split('-'); assert.deepEqual((await n('facturas/importar', { texto: `numero;cliente;importe;vencimiento\nF2;9;100;${d}/${m}/${y}\nF3;Nadie;1;01/01/2026\nF4;deudor;1;32/01/2026` })).d, { bien: 1, saltadas: 2 });
  let k = (await n('cobros')).d; assert.equal(k.debe, 1340.5); assert.equal(k.vencido, 1240.5); assert.match(k.clientes[0].mensaje, /F1, 1\.240,50 €/); assert.doesNotMatch(k.clientes[0].mensaje, /F2/);
  const id = k.clientes[0].facturas[0].id, p = (await n('pedidos', { cliente_id: c, texto: '1 caja de aceite' })).d.id; assert.equal((await n('pedido?id=' + p)).d.vencido, 1240.5);
  assert.match((await x('facturas/cobrada', { id })).d.error, /no existe/); await x('facturas/borrar', { id }); assert.equal((await x('cobros')).d.debe, 0); assert.match((await x('precios/guardar', { cliente_id: c, codigo: 'A', precio: 1 })).d.error, /no existe/); assert.match((await x('clientes/repetir', { id: c })).d.error, /no existe/); assert.equal((await x('pedido/entrega', { id: p, entrega: HACE(0) })).c, 404);
  await n('facturas/cobrada', { id }); k = (await n('cobros')).d; assert.equal(k.vencido, 0); assert.equal(k.cobradas[0].numero, 'F1'); await n('facturas/cobrada', { id, no: true }); assert.equal((await n('cobros')).d.vencido, 1240.5);
});

test('respuesta, lo de siempre, quién no pide y resumen', async () => {
  const n = await empresa(S.base, 'Resumen', 'res@ejemplo.es'); await n('productos/importar', { texto: CAT2 }); const c = (await n('clientes/guardar', { nombre: 'Fiel' })).d.id, ids = [];
  assert.match((await n('clientes/repetir', { id: c })).d.error, /ningún/);
  for (let i = 0; i < 3; i++) { const p = await pedido(n, c, [['A', 2, 'caja'], ['B', 4, 'botella']]); assert.match(p.respuesta, /- 2 cajas de Aceite\n- 4 botellas de Bonito[^]*Total: 140,00 € sin IVA/); await n('pedido/aprobar', { id: p.id }); ids.push(p.id); }
  let p = await pedido(n, c, [['A', 1, 'caja']]); assert.deepEqual(p.habituales, [{ codigo: 'B', unidad: 'botella', cantidad: 4, veces: 3 }]);
  const r = (await n('clientes/repetir', { id: c })).d.id; p = (await n('pedido?id=' + r)).d; assert.deepEqual(p.lineas.map((l) => [l.codigo, l.cantidad]), [['A', 2], ['B', 4]]); assert.equal(p.estado, 'nuevo');
  p = (await n('pedido?id=' + (await n('pedidos', { cliente_id: c, texto: '2 cajas de aceite y 3 cajas de marcianos' })).d.id)).d; assert.match(p.respuesta, /no lo encuentro:\n- «.*marcianos/); assert.doesNotMatch(p.respuesta, /Total/);
  let s = (await n('resumen')).d; assert.equal(s.pedidos, 3); assert.equal(s.ventas, 420); assert.equal(s.margen, 14.9); assert.deepEqual(s.productos[0], ['Aceite', 360]);
  assert.equal((await n('clientes/sin-pedir')).d.length, 0);
  // Se mueven las fechas en la base de datos para simular que ha pasado el tiempo
  if (B44) for (const [i, h] of [40, 33, 26].entries()) await n('/prueba', { cambia: { empresa: 'Resumen', num: ids[i], pone: { creado: new Date(Date.now() - h * 864e5).toISOString(), aprobado: '2025-05-10' } } });
  else { const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(path.join(S.dir, 'samaritano.db')); [40, 33, 26].forEach((h, i) => db.prepare('UPDATE pedidos SET creado = ?, aprobado = ? WHERE id = ?').run(new Date(Date.now() - h * 864e5).toISOString(), '2025-05-10', ids[i])); db.close(); }
  s = (await n('clientes/sin-pedir')).d; assert.deepEqual([s[0].nombre, s[0].cada, s[0].van], ['Fiel', 7, 26]);
  assert.equal((await n('resumen?mes=2025-05')).d.ventas, 420); s = (await n('resumen?mes=2025-06')).d; assert.deepEqual(s.bajan, [['Fiel', 420, 0]]); assert.equal(s.antes.ventas, 420);
});

test('una base de datos de la versión anterior se completa sola', SOLO, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sam-v1-')), { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(path.join(dir, 'samaritano.db'));
  db.exec("CREATE TABLE empresas (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, entrada TEXT UNIQUE, activa INTEGER NOT NULL DEFAULT 1, creada TEXT NOT NULL); INSERT INTO empresas VALUES (1, 'Vieja', 'x', 1, '2026'); CREATE TABLE productos (id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL, codigo TEXT NOT NULL, nombre TEXT NOT NULL, unidad TEXT, por_caja REAL, precio REAL, UNIQUE (empresa_id, codigo)); INSERT INTO productos VALUES (1, 1, 'Z', 'Zumo', 'caja', 6, 9)"); db.close();
  const v = await levanta({ DATOS: dir }), d = navegador(v.base); await d('entrar', DUENO); const k = (await d('empresas', { empresa_id: 1, correo: 'v@v.es' })).d, n = navegador(v.base); await n('entrar', k); await n('clave', { actual: k.clave, nueva: 'una-clave-larga' });
  const p = (await n('productos')).d; assert.equal(p[0].precio, 9); assert.equal(p[0].stock, null);
});

test('mensajes: se recuerda a quién se ha escrito y no se mezclan empresas', async () => {
  const n = await empresa(S.base, 'Mensajes', 'men@ejemplo.es'), x = await empresa(S.base, 'Otra', 'otra@ejemplo.es'); await n('productos/importar', { texto: CAT2 });
  const c = (await n('clientes/guardar', { nombre: 'Bar', telefono: '600000001' })).d.id; await n('facturas/guardar', { cliente_id: c, numero: 'F1', importe: 10, vence: HACE(3) });
  assert.equal((await n('cobros')).d.clientes[0].recordado, null); await n('mensajes/abierto', { que: 'cobro', id: c }); assert.equal((await n('cobros')).d.clientes[0].recordado, HACE(0));
  const p = await pedido(n, c, [['A', 1, 'caja']]); await n('mensajes/abierto', { que: 'pedido', id: p.id }); assert.equal((await n('pedido?id=' + p.id)).d.respondido, HACE(0));
  assert.match((await x('mensajes/abierto', { que: 'cobro', id: c })).d.error, /no existe/); assert.equal((await x('mensajes/abierto', { que: 'pedido', id: p.id })).c, 404); assert.match((await n('mensajes/abierto', { que: 'cobro' })).d.error, /Falta/);
  await n('pedido/entrega', { id: p.id, entrega: '2027-03-01' }); await n('pedido/aprobar', { id: p.id }); assert.match((await n('almacen?dia=2027-03-01')).d.rutas[0].paradas[0].aviso, /reparto del 01\/03\/2027:\n- 1 caja de Aceite/);
});

test('reparto: ruta con horas, carga y enlace al mapa; cada empresa con lo suyo', async () => {
  const n = await empresa(S.base, 'Ruta', 'ruta@ejemplo.es'); await n('productos/importar', { texto: CAT2 });
  assert.match((await n('clientes/guardar', { nombre: 'Mal', ubicacion: 'Calle Mayor' })).d.error, /ubicación/); assert.match((await n('clientes/guardar', { nombre: 'Mal', desde: '12:00', hasta: '09:00' })).d.error, /cierre/);
  const ids = []; for (const c of [{ nombre: 'A lejos', ubicacion: '39.60, -0.38', parada: 1 }, { nombre: 'B cerca', ubicacion: '39.48, -0.38', parada: 3 }, { nombre: 'C media', ubicacion: 'https://www.google.com/maps/@39.54,-0.38,15z', parada: 2, desde: '08:00', hasta: '12:00' }, { nombre: 'D sin sitio' }]) ids.push((await n('clientes/guardar', { zona: 'Norte', ...c })).d.id);
  for (const c of ids) { const p = await pedido(n, c, [['A', 2, 'caja']]); await n('pedido/entrega', { id: p.id, entrega: '2027-03-01' }); await n('pedido/aprobar', { id: p.id }); }
  let r = (await n('almacen?dia=2027-03-01')).d.rutas[0]; assert.equal(r.calculada, false); assert.equal(r.bultos, 8);
  await n('almacen/reparto', { ubicacion: '39.47, -0.38', sale: '08:00', caben: 6 }); const a = (await n('almacen?dia=2027-03-01')).d; r = a.rutas[0];
  assert.equal(r.calculada, true); assert.equal(r.paradas.at(-1).nombre, 'D sin sitio'); assert.equal(r.sin, 1); assert.match(r.paradas[0].llega, /^08:\d\d$/); assert.match(r.maps[0], /^https:\/\/www\.google\.com\/maps\/dir\//); assert.match(r.mensaje, /Sobre las 08:/); assert.match(r.paradas.find((p) => p.nombre === 'C media').recibe, /08:00 a 12:00/); assert.equal(a.caben, 6);
  assert.deepEqual((await n('almacen?mio=1&dia=2027-03-01')).d.rutas[0].paradas.map((p) => p.nombre[0]), ['A', 'C', 'B', 'D']);
  await n('clientes/importar', { texto: 'nombre;ubicacion;desde;hasta\nE nuevo;39.5, -0.4;9:00;11:00' }); const e = (await n('clientes')).d.find((c) => c.nombre === 'E nuevo'); assert.deepEqual([e.lat, e.lon, e.desde, e.hasta], [39.5, -0.4, '09:00', '11:00']);
});
test('almacén: da sitio, dice dónde guardar y cambia dos productos', async () => {
  const n = await empresa(S.base, 'Sitios', 'sitios@ejemplo.es'), x = await empresa(S.base, 'Vecina', 'vecina@ejemplo.es'); await n('productos/importar', { texto: CAT2 }); await x('productos/importar', { texto: CAT2 });
  assert.equal((await n('almacen/sitios')).d.pasillos, null); assert.match((await n('almacen/medidas', { pasillos: 40, huecos: 2 })).d.error, /26 pasillos/); assert.deepEqual((await n('almacen/recibido', { codigo: 'A', cantidad: 1 })).d, {});
  await n('almacen/medidas', { pasillos: 2, huecos: 10 }); const c = (await n('clientes/guardar', { nombre: 'Bar' })).d.id, p = await pedido(n, c, [['A', 1, 'caja']]); await n('pedido/aprobar', { id: p.id });
  const r = (await n('almacen/recibido', { codigo: 'A', cantidad: 5 })).d; assert.deepEqual([r.hueco, r.nuevo], ['A-01', true]); assert.equal((await n('almacen/recibido', { codigo: 'A', cantidad: 5 })).d.nuevo, false);
  await n('almacen/colocar', {}); let s = (await n('almacen/sitios')).d; assert.ok(s.productos.every((y) => y.hueco)); const b = s.productos.find((y) => y.codigo !== 'A');
  await n('almacen/ubicar', { codigo: 'A', hueco: b.hueco }); s = (await n('almacen/sitios')).d; assert.equal(s.productos.find((y) => y.codigo === b.codigo).hueco, 'A-01');
  await n('productos/importar', { texto: CAT2, sustituir: true }); assert.equal((await n('almacen/sitios')).d.productos.find((y) => y.codigo === 'A').hueco, b.hueco); assert.match((await n('almacen/ubicar', { codigo: 'A', hueco: 'Z-99' })).d.error, /hueco/);
  await n('almacen/medidas', { pasillos: 1, huecos: 1 }); assert.equal((await n('almacen/sitios')).d.productos.filter((y) => y.hueco).length, 1); assert.equal((await x('almacen/sitios')).d.pasillos, null);
});

test('entregas y caducidades', async () => {
  const n = await empresa(S.base, 'Entregas', 'entregas@ejemplo.es'), x = await empresa(S.base, 'Ajena', 'ajena@ejemplo.es'); await n('productos/importar', { texto: CAT2 });
  const c = (await n('clientes/guardar', { nombre: 'Bar' })).d.id, ids = []; for (let i = 0; i < 2; i++) { const p = await pedido(n, c, [['A', 1, 'caja']]); ids.push(p.id); await n('pedido/entrega', { id: p.id, entrega: '2027-03-01' }); }
  assert.match((await n('entrega', { pedidos: ids, entregado: true })).d.error, /no está aprobado/); for (const id of ids) await n('pedido/aprobar', { id });
  const par = async () => (await n('almacen?dia=2027-03-01')).d.rutas[0].paradas[0]; assert.deepEqual((await par()).pedidos, ids);
  await n('entrega', { pedidos: [ids[0]], entregado: true }); assert.equal((await par()).entregado, ''); await n('entrega', { pedidos: ids, entregado: true, incidencia: 'Falta una caja' }); let p = await par(); assert.ok(p.entregado); assert.equal(p.incidencia, 'Falta una caja');
  assert.equal((await x('entrega', { pedidos: ids, entregado: true })).c, 404); await n('entrega', { pedidos: ids }); p = await par(); assert.deepEqual([p.entregado, p.incidencia], ['', '']);
  await n('entrega', { pedidos: [ids[0]], entregado: true }); await n('pedido/reabrir', { id: ids[0] }); await n('pedido/aprobar', { id: ids[0] }); assert.equal((await par()).entregado, '');
  await n('productos/guardar', { codigo: 'A', nombre: 'Aceite', unidad: 'caja', stock: '0' });
  await n('almacen/recibido', { codigo: 'A', cantidad: 5, caduca: HACE(-10), lote: 'L1' }); await n('almacen/recibido', { codigo: 'A', cantidad: 5, caduca: HACE(-20), lote: 'L2' }); await n('almacen/recibido', { codigo: 'A', cantidad: 1, caduca: HACE(-90) });
  let k = (await n('almacen')).d.caducan; assert.deepEqual(k.map((y) => [y.lote, y.queda, y.dias]), [['L1', 5, 10], ['L2', 5, 20]]);
  await n('productos/guardar', { codigo: 'A', nombre: 'Aceite', unidad: 'caja', stock: '4' }); k = (await n('almacen')).d.caducan; assert.deepEqual(k.map((y) => [y.lote, y.queda]), [['L2', 3]]); // lo que antes caduca ya ha salido
  await x('lotes/borrar', { id: k[0].id }); assert.equal((await n('almacen')).d.caducan.length, 1); await n('lotes/borrar', { id: k[0].id }); assert.equal((await n('almacen')).d.caducan.length, 0); assert.equal((await n('productos')).d.find((y) => y.codigo === 'A').stock, 1); assert.match((await n('almacen/recibido', { codigo: 'A', cantidad: 1, caduca: 'ayer' })).d.error, /caducidad/);
});

test('Base44: cortes a medias, muchos a la vez, correos sin empresa y dueño con empresa', { skip: !B44 && 'solo en Base44' }, async () => {
  const n = await empresa(S.base, 'Cortes', 'cortes@ejemplo.es'); await n('productos/importar', { texto: CAT2 }); const c = (await n('clientes/guardar', { nombre: 'Bar' })).d.id;
  // Se corta al guardar: lo termina sin repetir nada
  await n('/prueba', { corta: 'Registro' }); const p = await pedido(n, c, [['A', 2, 'caja'], ['B', 1, 'botella']]); await n('/prueba', { corta: 'Registro' }); assert.equal((await n('pedido/aprobar', { id: p.id })).d.estado, 'aprobado');
  assert.deepEqual((await n('productos')).d.map((x) => x.stock), [8, 29, null]); assert.equal((await n('registro')).d.filter((x) => x.texto === 'Pedido aprobado').length, 1);
  // Doce a la vez: ninguno se pierde ni repite número
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => n('pedidos', { cliente_id: c, texto: '1 caja de aceite n' + i }))); assert.deepEqual([...new Set(r.map((x) => x.c))], [200]); assert.equal(new Set(r.map((x) => x.d.id)).size, 12); assert.equal((await n('pedidos')).d.length, 13);
  const q = await Promise.all(Array.from({ length: 6 }, () => n('almacen/recibido', { codigo: 'A', cantidad: 1 }))); assert.ok(q.every((x) => x.c === 200)); assert.equal((await n('productos')).d[0].stock, 14);
  assert.equal((await n('/prueba', {})).d.pendientes, 0, 'no queda ningún candado');
  await n('facturas/guardar', { cliente_id: c, numero: 'F1', importe: 3, vence: HACE(1) }); await n('clientes/borrar', { id: c }); assert.equal((await n('cobros')).d.debe, 0); assert.ok((await n('pedidos')).d.every((x) => x.cliente === null));
  const nadie = navegador(S.base); await nadie('entrar', { correo: 'nadie@ejemplo.es' }); assert.deepEqual((await nadie('yo')).d, { correo: 'nadie@ejemplo.es', sin: true, unidades: [] }); assert.equal((await nadie('pedidos')).c, 403);
  const d = navegador(S.base); await d('entrar', DUENO); assert.equal((await d('yo')).d.propia, false); assert.equal((await d('pedidos')).c, 404); assert.equal((await d('yo', undefined, { 'x-como': 'empresa' })).d.sin, true);
  await d('empresas', { nombre: 'La mía', correo: DUENO.correo }); assert.equal((await d('yo')).d.propia, true); assert.equal((await d('yo', undefined, { 'x-como': 'empresa' })).d.empresa, 'La mía');
  const e = (await d('empresas')).d.find((x) => x.nombre === 'Cortes'); assert.equal(e.pedidos, 13); assert.equal(e.usuarios, 'cortes@ejemplo.es');
  assert.match((await d('empresas', { nombre: 'x', correo: 'cortes@ejemplo.es' })).d.error, /ya tiene/); await d('empresas/activa', { id: e.id, activa: false }); assert.equal((await n('pedidos')).c, 403); await d('empresas/activa', { id: e.id, activa: true }); assert.equal((await n('pedidos')).c, 200);
  await d('empresas/quitar', { correo: 'cortes@ejemplo.es' }); assert.equal((await n('pedidos')).c, 403); assert.equal((await n('empresas/ia', { id: e.id, ia: true })).c, 403); assert.equal((await n('pedidos', 'mal')).c, 400);
});
