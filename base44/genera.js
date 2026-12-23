// Prepara la versión de Base44: node base44/genera.js <carpeta de la app de Base44>
// Copia lo de base44/src y base44/entities, junta lib/*.js en un solo archivo y deja la pantalla en public/app
'use strict';
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), destino = path.resolve(process.argv[2] || path.join(__dirname, 'salida')), lee = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
const pon = (f, t) => { const x = path.join(destino, f); fs.mkdirSync(path.dirname(x), { recursive: true }); fs.writeFileSync(x, t); };
const LIB = 'src/lib/samaritano/';
fs.cpSync(path.join(__dirname, 'src'), path.join(destino, 'src'), { recursive: true }); fs.cpSync(path.join(__dirname, 'entities'), path.join(destino, 'base44/entities'), { recursive: true });
fs.rmSync(path.join(destino, LIB, 'datos.js')); // va dentro de nucleo.js

/* ---------- La lógica, en un solo archivo ---------- */
const MOD = { './datos.js': lee('base44/src/lib/samaritano/datos.js') }; ['lector', 'leer', 'logistica', 'negocio', 'rutas'].forEach((n) => { MOD['./' + n + '.js'] = lee('lib/' + n + '.js'); });
pon(LIB + 'nucleo.js', `/* eslint-disable */
// Archivo generado con base44/genera.js. No lo cambies aquí: cambia lib/*.js en el repositorio
import { Buffer } from 'node:buffer';
const process = { env: { MAX_PRODUCTOS: '5000' } };
const hechos = {}, trae = (n) => { if (!hechos[n]) { const m = { exports: {} }; MOD[n].call(m.exports, m, m.exports, trae); hechos[n] = m.exports; } return hechos[n]; };
const MOD = {
${Object.entries(MOD).map(([n, t]) => JSON.stringify(n) + ': function (module, exports, require) {\n' + t + '\n}').join(',\n')}
};
export default { ...trae('./rutas.js'), D: trae('./datos.js'), N: trae('./negocio.js') };
`);

/* ---------- SQLite: sql.js, preparado para el servidor de Base44. Versión sin WebAssembly: al publicar, Base44 no carga archivos .wasm ---------- */
const sq = path.dirname(require.resolve('sql.js/dist/sql-asm-memory-growth.js')); let s = fs.readFileSync(path.join(sq, 'sql-asm-memory-growth.js'), 'utf8'); s = s.slice(0, s.indexOf('// This bit below is copied almost exactly'));
[['ca="object"==typeof process&&"object"==typeof process.versions&&"string"==typeof process.versions.node&&"renderer"!=process.type;', 'ca=false;'], ['ba="undefined"!=typeof WorkerGlobalScope', 'ba=true'], ['aa="object"==typeof window', 'aa=false'], ['module = undefined;', ''], ['self.location.href', '""']].forEach(([a, b]) => { if (!s.includes(a)) throw new Error('sql.js ha cambiado: ' + a); s = s.replace(a, () => b); });
pon(LIB + 'sqlite.js', '/* eslint-disable */\n// sql.js (licencia MIT): SQLite en memoria\n' + s + '\nexport default initSqlJs;\n');

/* ---------- La pantalla ---------- */
fs.readdirSync(path.join(raiz, 'public')).filter((n) => !/^(index\.html|app\.webmanifest)$/.test(n)).forEach((n) => { fs.mkdirSync(path.join(destino, 'public/app'), { recursive: true }); fs.copyFileSync(path.join(raiz, 'public', n), path.join(destino, 'public/app', n)); });
fs.readdirSync(path.join(destino, 'public/app')).filter((n) => n.endsWith('.css')).forEach((n) => pon('public/app/' + n, fs.readFileSync(path.join(destino, 'public/app', n), 'utf8').replace(/url\((['"]?)\/(?=[a-z])/g, 'url($1/app/')));
pon('public/app/index.html', lee('public/index.html').replace('<html lang="es">', '<html lang="es" data-base44>').replace(/(href|src)="\/(?=[a-z])/g, '$1="/app/').replace('class="logo" href="/"', 'class="logo" href="/app/"'));
pon('public/app/app.webmanifest', lee('public/app.webmanifest').replace(/"\/"/g, '"/app/"').replace(/"\/icono/g, '"/app/icono'));
console.log('Listo en ' + destino);
