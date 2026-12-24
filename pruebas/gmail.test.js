// El código para Gmail, con un Gmail imitado: no lee ningún correo ni sale a internet
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const CODIGO = fs.readFileSync(path.join(__dirname, '../public/gmail.txt'), 'utf8').replace('AQUI_LA_DIRECCION', 'https://x.example/entrada/abc');

function gmail(responde) {
  const g = { enviados: [], props: {}, etiquetas: {}, hilos: [], avisos: [] };
  const P = { getProperty: (k) => g.props[k] ?? null, setProperty: (k, v) => { g.props[k] = v; }, getProperties: () => ({ ...g.props }), deleteProperty: (k) => { delete g.props[k]; } };
  const c = vm.createContext({ console: { log() {} },
    PropertiesService: { getScriptProperties: () => P }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'Tienda@x.example' }) }, Utilities: { base64Encode: (b) => Buffer.from(b).toString('base64') },
    GmailApp: { getUserLabelByName: (n) => g.etiquetas[n] || null, createLabel: (n) => (g.etiquetas[n] = { n }), getAliases: () => [], search: () => g.hilos },
    ScriptApp: { getProjectTriggers: () => [...g.avisos], deleteTrigger: (t) => { g.avisos.splice(g.avisos.indexOf(t), 1); }, newTrigger: (f) => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => g.avisos.push({ getHandlerFunction: () => f }) }) }) }) },
    UrlFetchApp: { fetch: (u, o) => { const d = JSON.parse(o.payload), n = responde(d); if (!n) throw new Error('sin red'); if (n === 200) g.enviados.push(d); return { getResponseCode: () => n, getContentText: () => '' }; } } });
  vm.runInContext(CODIGO, c); let id = 0;
  g.llega = (de, texto, archivos = [], cuando = 1000) => { const m = { getId: () => 'i' + n, getFrom: () => de, getDate: () => new Date(Date.now() + cuando), isDraft: () => false, getPlainBody: () => texto, getAttachments: () => archivos }, n = ++id; const h = { con: [], getMessages: () => [m], addLabel: (l) => h.con.push(l.n) }; g.hilos.push(h); return h; };
  g.instalar = c.instalar; g.mirar = c.mirar; g.parar = c.parar; g.limpio = c.limpio; return g;
}
const archivo = (t) => ({ getContentType: () => t, getSize: () => 9, getBytes: () => [1, 2, 3] });

test('Gmail: manda cada pedido una vez y no toca lo que no debe', () => {
  const g = gmail(() => 200);
  g.llega('Viejo <viejo@x.example>', 'de antes', [], -60000); g.instalar(); g.instalar(); assert.equal(g.avisos.length, 1, 'instalar dos veces no duplica');
  g.llega('"Bar, S.L." <Bar@x.example>', '3 cajas de crianza'); g.llega('Tienda <tienda@x.example>', 'mi respuesta');
  g.mirar(); g.mirar(); assert.deepEqual(g.enviados, [{ de: 'bar@x.example', texto: '3 cajas de crianza' }]);
  g.parar(); g.llega('otro@x.example', '1 caja'); g.mirar(); assert.equal(g.enviados.length, 1); assert.equal(g.avisos.length, 0);
});
test('Gmail: si no hay conexión lo repite, y un correo que falla no frena a los demás', () => {
  let n = 0; const g = gmail((d) => (d.texto === 'malo' ? 500 : n)); g.instalar(); g.llega('a@x.example', 'malo'); g.llega('b@x.example', 'bueno');
  g.mirar(); assert.equal(g.enviados.length, 0); n = 200; g.mirar(); g.mirar(); assert.deepEqual(g.enviados.map((d) => d.texto), ['bueno']);
});
test('Gmail: archivos', () => {
  let ia = true; const g = gmail((d) => (d.archivo && !ia ? 400 : 200)); g.instalar();
  const a = g.llega('a@x.example', 'va en el PDF', [archivo('application/pdf'), archivo('image/png')]); g.mirar();
  assert.deepEqual(g.enviados.map((d) => [d.texto, d.archivo]), [['va en el PDF', 'AQID'], ['', 'AQID']]); assert.deepEqual(a.con, []);
  const x = g.llega('b@x.example', 'adjunto Excel', [archivo('application/vnd.ms-excel')]); g.mirar(); assert.equal(g.enviados.length, 3); assert.deepEqual(x.con, ['Pedidos/Mirar a mano']);
  ia = false; const f = g.llega('c@x.example', 'foto', [archivo('image/jpeg')]); g.mirar(); assert.deepEqual(g.enviados[3], { de: 'c@x.example', texto: 'foto' }); assert.deepEqual(f.con, ['Pedidos/Mirar a mano']);
});
test('Gmail: quita lo citado al contestar sin comerse el pedido', () => {
  const { limpio } = gmail(() => 200);
  assert.equal(limpio('2 de verdejo\nEl 4 que sea blanco\nEl mar, 3 ene 2027 a las 10:00, Tienda (<t@x.example>) escribió:\n> 9 cajas'), '2 de verdejo\nEl 4 que sea blanco');
  assert.equal(limpio('2 de verdejo\r\n\r\nEl mar, 3 ene 2027 a las 10:00, Tienda\r\n(<t@x.example>) escribió:\r\n> 9 cajas'), '2 de verdejo');
  assert.equal(limpio('El blanco\n3 cajas'), 'El blanco\n3 cajas');
});
