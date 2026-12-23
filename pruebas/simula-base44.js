// Imita lo que hace falta de Base44 (entidades, cuentas y archivos) para probar la versión de Base44 sin salir a internet.
// Las cuentas son de mentira: «entrar» apunta el correo en la galleta. En Base44 las lleva la plataforma
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url'), { execFileSync } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sam-b44-')); execFileSync(process.execPath, [path.join(__dirname, '../base44/genera.js'), dir]);
fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
const LIB = path.join(dir, 'src/lib/samaritano'), DUENO = process.env.DUENO_CORREO, espera = () => new Promise((ok) => { setTimeout(ok, Math.random() * 3); });
const datos = {}, archivos = new Map(); let n = 0, leidas = 0;

const cumple = (x, q) => Object.entries(q).every(([k, v]) => {
  const y = x[k] ?? null; if (v === null || typeof v !== 'object') return y === v; if (Array.isArray(v)) return v.includes(y);
  return Object.entries(v).every(([o, w]) => o === '$in' ? w.includes(y) : o === '$regex' ? new RegExp(w).test(y) : y !== null && typeof y === typeof w && { $gt: y > w, $gte: y >= w, $lt: y < w, $lte: y <= w }[o]);
});
function entidad(ent) {
  const esq = JSON.parse(fs.readFileSync(path.join(dir, 'base44/entities', ent + '.jsonc'))).properties, t = datos[ent] = new Map();
  // Lo que no está en el esquema, o está vacío dentro de una lista, no se guarda
  const limpia = (x, p, dentro) => { const r = {}; for (const k in x) { if (!p[k]) { if (k === 'id' && !dentro) continue; throw new Error(ent + '.' + k + ' no está en el esquema'); } const v = x[k]; if (v === null || v === undefined) { if (!dentro) r[k] = null; continue; } const ti = p[k].type; if (ti === 'array') r[k] = v.map((y) => limpia(y, p[k].items.properties, true)); else if (ti === 'object') r[k] = v; else { if (typeof v !== ti) throw new Error(ent + '.' + k + ' debería ser ' + ti + ': ' + JSON.stringify(v)); r[k] = v; } } return r; };
  const sal = (x) => structuredClone(x), crea = (x) => { const id = String(++n).padStart(24, '0'); t.set(id, { ...limpia(x, esq), id }); return sal(t.get(id)); }, cambia = (id, x) => { if (!t.has(id)) throw new Error('no está'); Object.assign(t.get(id), limpia(x, esq)); return sal(t.get(id)); };
  const f = { filter: async (q, orden, tope = 100, salta = 0, campos) => {
    await espera(); let r = [...t.values()].filter((x) => cumple(x, q)); if (orden) { const k = orden.replace('-', ''), s = orden[0] === '-' ? -1 : 1; r.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * s); }
    r = r.slice(salta, salta + (tope || 100)); leidas += r.length; return r.map((x) => sal(campos ? Object.fromEntries(['id', ...campos].filter((c) => c in x).map((c) => [c, x[c]])) : x));
  }, get: async (id) => { await espera(); if (!t.has(id)) throw new Error('404'); return sal(t.get(id)); }, count: async (q) => { await espera(); return [...t.values()].filter((x) => cumple(x, q)).length; }, create: async (x) => { await espera(); return crea(x); }, update: async (id, x) => { await espera(); return cambia(id, x); },
  bulkCreate: async (l) => { await espera(); if (corta === ent) { corta = ''; l.slice(0, 1).forEach(crea); throw new Error('corte de prueba'); } return l.map(crea); }, bulkUpdate: async (l) => { await espera(); if (l.length > 500) throw new Error('más de 500'); return l.map((x) => cambia(x.id, x)); },
  updateMany: async (q, u) => { await espera(); const s = [...t.values()].filter((x) => cumple(x, q)).slice(0, 500); s.forEach((x) => cambia(x.id, u.$set)); return { updated: s.length, has_more: s.length === 500 }; }, deleteMany: async (q) => { await espera(); let b = 0; t.forEach((x, id) => { if (cumple(x, q)) { t.delete(id); b++; } }); return { deleted: b }; } };
  return f;
}
let corta = '';
(async () => {
  const M = await import(pathToFileURL(path.join(LIB, 'motor.js'))), wasm = await WebAssembly.compile(fs.readFileSync(path.join(LIB, 'sqlite.wasm')));
  const E = {}; fs.readdirSync(path.join(dir, 'base44/entities')).forEach((f) => { const k = f.replace('.jsonc', ''); E[k] = entidad(k); });
  const base = { E, wasm, llm: async () => { throw new Error('sin IA en las pruebas'); }, sube: async (d, tipo) => { const u = 'privado/' + ++n; archivos.set(u, tipo); return u; }, firma: async (u) => 'https://ejemplo.invalid/' + u };
  const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
  const s = http.createServer(async (q, r) => {
    const t = []; for await (const c of q) t.push(c); const u = new URL(q.url, 'http://x'), g = /sesion=([^;]+)/.exec(q.headers.cookie || ''), correo = g ? decodeURIComponent(g[1]) : (q.headers.authorization || '').replace('Bearer ', '');
    const pet = new Request('http://x' + q.url, { method: q.method, headers: { 'content-type': q.headers['content-type'] || '' }, body: q.method === 'POST' ? Buffer.concat(t) : undefined }), da = async (x) => { r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(Buffer.from(await x.arrayBuffer())); };
    if (u.pathname === '/api/entrar') { r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'sesion=' + encodeURIComponent(JSON.parse(Buffer.concat(t)).correo) }); r.end('{}'); return; }
    if (u.pathname === '/prueba') { const x = JSON.parse(Buffer.concat(t)); if (x.corta) corta = x.corta; if (x.cambia) [...datos.Pedido.values()].filter((p) => p.num === x.cambia.num && datos.Empresa.get(p.empresa).nombre === x.cambia.empresa).forEach((p) => Object.assign(p, x.cambia.pone)); const l = leidas; leidas = 0; r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ leidas: l, pendientes: [...datos.Empresa.values()].filter((e) => e.pendiente || e.candado).length })); return; }
    if (/^\/(api\/)?entrada\/[\w-]{20,}$/.test(u.pathname) || u.pathname === '/entrada/falsa') { await da(await M.entrada(base, pet, u.pathname.split('/').pop())); return; }
    if (u.pathname.startsWith('/api/')) { if (!correo) { await da(Response.json({ error: 'Unauthorized' }, { status: 401 })); return; } await da(await M.atiende({ ...base, user: { email: correo }, esDueno: correo === DUENO, como: q.headers['x-como'] }, pet, u.pathname.replace('/api/sam/', '/api/').slice(5))); return; }
    const f = path.join(dir, 'public', u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname); if (f.startsWith(path.join(dir, 'public')) && fs.existsSync(f)) { r.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] }); r.end(fs.readFileSync(f)); } else { r.writeHead(404, { 'content-type': 'text/plain' }); r.end('no'); }
  });
  s.listen(process.env.PORT || 0, () => console.log('Samaritano en el puerto ' + s.address().port));
})();
