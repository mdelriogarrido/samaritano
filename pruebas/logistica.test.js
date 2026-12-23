'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../lib/logistica.js');
let s = 7; const azar = () => (s = s * 16807 % 2147483647) / 2147483647;
const base = { lat: 39.47, lon: -0.38 }, P = (n, hora) => Array.from({ length: n }, (_, i) => { const d = hora && azar() < 0.4 ? 480 + Math.floor(azar() * 5) * 60 : null; return { id: i, lat: 39.47 + (azar() - .5) * .3, lon: -.38 + (azar() - .5) * .3, desde: d, hasta: d && d + 90, bultos: Math.ceil(azar() * 20) }; });
const coste = (o) => { const r = L.recorre(base, o, 480); return r.tarde * 1000 + r.vuelve - 480 + r.km / 2; };

test('sitios: coordenadas y enlaces de Google Maps', () => {
  for (const t of ['39.4699, -0.3763', '39,4699, -0,3763', '(39.4699,-0.3763)', 'https://www.google.com/maps/place/X/@39.1,-0.1,17z/data=!3m1!8m2!3d39.4699!4d-0.3763', 'https://maps.google.com/?q=39.4699,-0.3763', 'https://www.google.es/maps/@39.4699,-0.3763,15z']) assert.deepEqual(L.punto(t), { lat: 39.4699, lon: -0.3763 }, t);
  for (const t of ['', 'Calle Mayor, 3', 'https://maps.app.goo.gl/abc', '95.1, 2.2', '12, 3']) assert.equal(L.punto(t), null, t);
});
test('ruta: con pocas paradas da la mejor de todas', () => {
  const todas = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => todas([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
  for (let i = 0; i < 12; i++) { const p = P(6, i % 2); assert.ok(Math.abs(coste(L.ordena(base, p, 480)) - Math.min(...todas(p).map(coste))) < 1e-6); }
});
test('ruta: con muchas paradas mejora, no pierde a nadie y va rápido', () => {
  for (const n of [9, 15, 30, 60]) { const p = P(n, true), t = Date.now(), o = L.ordena(base, p, 480), ms = Date.now() - t; assert.equal(new Set(o.map((x) => x.id)).size, n); assert.ok(coste(o) <= coste(p)); assert.ok(ms < 1500, n + ' paradas: ' + ms + ' ms'); }
});
test('ruta: respeta la hora aunque dé más vuelta, y dice cuándo salir', () => {
  const a = { id: 'cerca', lat: 39.48, lon: -.38, bultos: 2, desde: null, hasta: null }, b = { id: 'lejos', lat: 39.62, lon: -.38, bultos: 2, desde: 480, hasta: 505 };
  assert.deepEqual(L.ruta(base, [a, b], 480).paradas.map((p) => p.id), ['lejos', 'cerca']);
  const r = L.ruta(base, [{ ...b, hasta: 490 }], 480); assert.ok(r.tarde > 0 && r.antes < 480 && !L.recorre(base, [{ ...b, hasta: 490 }], r.antes).tarde);
  const s = L.ruta(base, [a, { id: 'x', lat: null }], 480); assert.equal(s.sin, 1); assert.equal(s.paradas.at(-1).id, 'x'); assert.equal(L.ruta(null, [a], 480).calculada, false);
  const e = L.ruta(base, [{ ...a, desde: 540 }], 480); assert.ok(e.luego > 480); assert.equal(L.recorre(base, [{ ...a, desde: 540 }], e.luego).vuelve, e.vuelve);
  const d = { direccion: 'Calle Mayor 1, Gandía', lat: null }; assert.match(L.mapas(null, [d, a])[0], /driving&destination=39\.48,-0\.38&waypoints=Calle%20Mayor/); assert.match(L.comoLlegar(d), /destination=Calle%20Mayor%201%2C%20Gand/); assert.deepEqual(L.mapas(base, [{ lat: null }]), []); assert.equal(L.ruta(null, [d], 480).maps.length, 1);
  assert.equal(L.mapas(base, P(9)).length, 1); assert.equal(L.mapas(base, P(12)).length, 2);
});
test('almacén: lo que más sale va cerca y no se repite sitio', () => {
  const ps = Array.from({ length: 20 }, (_, i) => ({ codigo: 'P' + i, nombre: 'p' + i, veces: i < 4 ? 50 : i < 10 ? 5 : 0, hueco: '' }));
  const v = L.almacen(ps, 3, 8), usados = Object.values(v.sitios); assert.equal(usados.length, 20); assert.equal(new Set(usados).size, 20);
  const z = Object.fromEntries(v.huecos.map((h) => [h.hueco, h])); v.productos.filter((p) => p.clase === 'A').forEach((p) => assert.equal(z[v.sitios[p.codigo]].zona, 'A'));
  // Al revés: lo que más sale, al fondo. Los cambios propuestos lo arreglan
  const hs = v.huecos.map((h) => h.hueco).reverse(); let m = ps.map((p, i) => ({ ...p, hueco: hs[i] })), r = L.almacen(m, 3, 8); assert.ok(r.cambios.length && r.menos > 20); let vueltas = 0;
  while (r.cambios.length && vueltas++ < 20) { const c = r.cambios[0]; m = m.map((p) => p.codigo === c.codigo ? { ...p, hueco: c.a } : c.por && p.codigo === c.por.codigo ? { ...p, hueco: c.de } : p); r = L.almacen(m, 3, 8); assert.equal(new Set(m.map((p) => p.hueco)).size, 20); }
  assert.equal(r.cambios.length, 0); assert.equal(Object.keys(L.almacen(ps, 1, 5).sitios).length, 5);
});
