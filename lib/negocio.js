// Cuentas del negocio: precios, existencias, avisos, respuesta al cliente, almacén, rutas, cobros y resumen.
// Todo son reglas fijas. Aquí no interviene la IA.
'use strict';
const { uno, todos, haz } = require('./datos.js');
const { PLURAL } = require('./leer.js');
const L = require('./logistica.js');
const MARGEN_BAJO = 10; // por debajo de este tanto por ciento, avisa

const fMadrid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' });
const hoy = (d = new Date()) => fMadrid.format(d); // «2026-01-31»
const suma = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
function siguienteLaborable() { let d = suma(hoy(), 1); while ([0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay())) d = suma(d, 1); return d; }
const redondo = (n, d = 2) => { const k = 10 ** d; return Math.round((n + Number.EPSILON) * k) / k; };
const num = (n) => String(redondo(n, 3)).replace('.', ',');
const euros = (n) => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
const cuanto = (n, u) => num(n) + ' ' + (n === 1 ? u : PLURAL[u] || u);
const fecha = (d) => d.split('-').reverse().join('/');

/* ---------- Unidades y precios ---------- */
const AL_PESO = ['kilo', 'metro', 'rollo', 'saco'];
// Pasa una cantidad a la unidad en la que el catálogo lleva el precio y las existencias. Si no se puede saber, null
function enSuUnidad(p, n, u) {
  if (!n || !u || !p.unidad) return null;
  if (u === p.unidad) return n;
  if (!p.por_caja) return null;
  if (p.unidad === 'caja' && !AL_PESO.includes(u)) return n / p.por_caja;
  if (u === 'caja') return n * p.por_caja;
  return null;
}
// El más bajo entre el precio de este cliente y la oferta que esté en vigor
function precio(p, cliente) {
  const e = cliente && uno('SELECT precio FROM precios WHERE cliente_id = ? AND codigo = ?', cliente.id, p.codigo);
  let v = e ? e.precio : p.precio === null ? null : redondo(p.precio * (1 - (cliente ? cliente.descuento : 0) / 100), 4);
  let por = e ? 'precio de este cliente' : v !== null && cliente && cliente.descuento ? 'con su ' + num(cliente.descuento) + ' %' : '';
  if (p.oferta !== null && (!p.oferta_hasta || p.oferta_hasta >= hoy()) && (v === null || p.oferta < v)) { v = p.oferta; por = 'en oferta'; }
  return { v, por };
}
// Pone a cada línea su precio y sus avisos. Los avisos informan, no impiden aprobar
function valora(empresa, lineas, cliente) {
  const pedido = new Map();
  lineas.forEach((l) => {
    l.avisos = []; l.importe = null; l.coste = null; l.tarifa = '';
    const p = l.codigo && uno('SELECT * FROM productos WHERE empresa_id = ? AND codigo = ?', empresa, l.codigo); if (!p) return;
    const n = enSuUnidad(p, l.cantidad, l.unidad), pr = precio(p, cliente);
    if (n !== null && pr.v !== null) { l.importe = redondo(n * pr.v); l.tarifa = pr.por; }
    if (n !== null && p.coste !== null) l.coste = redondo(n * p.coste);
    if (l.importe && l.coste !== null) { const m = (l.importe - l.coste) / l.importe * 100; if (m < MARGEN_BAJO) l.avisos.push(m < 0 ? 'A este precio pierdes dinero.' : 'Margen bajo: ' + num(redondo(m, 1)) + ' %.'); }
    l.enSuya = n;
    if (n !== null && p.stock !== null) {
      const ya = pedido.get(p.codigo) || 0; pedido.set(p.codigo, ya + n);
      if (ya + n > p.stock) l.avisos.push(p.stock - ya > 0 ? 'No llega: quedan ' + cuanto(p.stock, p.unidad) + '.' : 'No queda género.');
    }
  });
  return lineas;
}
const total = (ls) => ls.length && ls.every((l) => l.importe !== null) ? redondo(ls.reduce((s, l) => s + l.importe, 0)) : null;

/* ---------- Textos para enviar ---------- */
function respuesta(p, cliente, nombres) {
  const nom = (c) => nombres.get(c) || c, bien = p.lineas.filter((l) => l.codigo && !l.duda && l.cantidad), dudas = p.lineas.filter((l) => l.codigo && (l.duda || !l.cantidad)), sin = p.lineas.filter((l) => !l.codigo);
  const b = ['Hola, gracias por el pedido.'];
  if (bien.length) b.push('Te apunto:\n' + bien.map((l) => '- ' + cuanto(l.cantidad, l.unidad) + ' de ' + nom(l.codigo)).join('\n'));
  if (dudas.length) b.push('¿Me lo confirmas?\n' + dudas.map((l) => '- «' + l.original + '»: ' + (l.opciones.length ? '¿' + [l.codigo].concat(l.opciones).slice(0, 3).map(nom).join(' o ') + '?' : !l.cantidad ? '¿cuántas quieres?' : '¿' + cuanto(l.cantidad, l.unidad || 'unidad') + ' de ' + nom(l.codigo) + '?')).join('\n'));
  if (sin.length) b.push('Esto no lo encuentro:\n' + sin.map((l) => '- «' + l.original + '»').join('\n'));
  if (bien.length === p.lineas.length) { const t = total(p.lineas); if (p.entrega) b.push('Entrega: ' + fecha(p.entrega) + '.'); if (t !== null) b.push('Total: ' + euros(t) + ' sin IVA.'); }
  return b.concat('Un saludo.').join('\n\n');
}

/* ---------- Clientes: lo de siempre y quién no ha pedido ---------- */
function habituales(cliente) {
  const n = uno("SELECT count(*) AS n FROM pedidos WHERE cliente_id = ? AND estado = 'aprobado'", cliente.id).n; if (n < 2) return [];
  return todos("SELECT l.codigo, l.unidad, count(DISTINCT p.id) AS veces, avg(l.cantidad) AS media FROM lineas l JOIN pedidos p ON p.id = l.pedido_id JOIN productos pr ON pr.codigo = l.codigo AND pr.empresa_id = p.empresa_id WHERE p.cliente_id = ? AND p.estado = 'aprobado' GROUP BY l.codigo, l.unidad HAVING veces >= 2 AND veces * 2 >= ? ORDER BY veces DESC LIMIT 8", cliente.id, n)
    .map((h) => ({ codigo: h.codigo, unidad: h.unidad, cantidad: Math.max(1, Math.round(h.media)), veces: h.veces }));
}
function sinPedir(empresa) {
  const dias = new Map();
  todos("SELECT p.cliente_id AS id, p.creado, c.nombre, c.telefono, c.correo, c.avisado FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.empresa_id = ? AND p.estado = 'aprobado' ORDER BY p.creado", empresa)
    .forEach((p) => { if (!dias.has(p.id)) dias.set(p.id, { ...p, d: new Set() }); dias.get(p.id).d.add(hoy(new Date(p.creado))); });
  const r = [];
  dias.forEach((c) => {
    const d = [...c.d]; if (d.length < 3) return;
    const cada = entre(d[0], d.at(-1)) / (d.length - 1), van = entre(d.at(-1), hoy());
    if (van >= 3 && van > cada * 1.5) r.push({ id: c.id, avisado: c.avisado, nombre: c.nombre, telefono: c.telefono, correo: c.correo, cada: Math.max(1, Math.round(cada)), van, mensaje: 'Hola, ¿qué tal? Esta vez no me ha llegado tu pedido. ¿Te preparo lo de siempre?' });
  });
  return r.sort((a, b) => b.van / b.cada - a.van / a.cada);
}

/* ---------- Cobros ---------- */
function cobros(empresa) {
  const h = hoy(), fs = todos('SELECT f.id, f.numero, f.importe, f.vence, f.cobrada, f.cliente_id, c.nombre, c.telefono, c.correo, c.recordado FROM facturas f JOIN clientes c ON c.id = f.cliente_id WHERE f.empresa_id = ? ORDER BY f.cobrada IS NOT NULL, f.vence, f.id LIMIT 2000', empresa), m = new Map();
  fs.filter((f) => !f.cobrada).forEach((f) => { if (!m.has(f.cliente_id)) m.set(f.cliente_id, { id: f.cliente_id, recordado: f.recordado, nombre: f.nombre, telefono: f.telefono, correo: f.correo, debe: 0, vencido: 0, facturas: [] }); const c = m.get(f.cliente_id); f.dias = entre(f.vence, h); c.debe += f.importe; if (f.dias > 0) c.vencido += f.importe; c.facturas.push(f); });
  const cs = [...m.values()].map((c) => {
    const v = c.facturas.filter((f) => f.dias > 0);
    return { ...c, debe: redondo(c.debe), vencido: redondo(c.vencido), mensaje: v.length ? 'Hola, te escribo por ' + (v.length === 1 ? 'una factura que ya ha vencido' : v.length + ' facturas que ya han vencido') + ':\n' + v.map((f) => '- ' + f.numero + ', ' + euros(f.importe) + ', vencía el ' + fecha(f.vence)).join('\n') + '\n\nEn total son ' + euros(redondo(c.vencido)) + '. ¿Puedes mirarlo? Si ya está pagado, no hagas caso a este mensaje. Gracias.' : '' };
  }).sort((a, b) => b.vencido - a.vencido || b.debe - a.debe);
  return { debe: redondo(cs.reduce((s, c) => s + c.debe, 0)), vencido: redondo(cs.reduce((s, c) => s + c.vencido, 0)), clientes: cs, cobradas: fs.filter((f) => f.cobrada).sort((a, b) => b.cobrada.localeCompare(a.cobrada)).slice(0, 20) };
}
const vencido = (cliente) => redondo(uno('SELECT coalesce(sum(importe), 0) AS n FROM facturas WHERE cliente_id = ? AND cobrada IS NULL AND vence < ?', cliente.id, hoy()).n);

/* ---------- Almacén ---------- */
// Bultos que ocupa una línea en la furgoneta: las unidades sueltas llenan cajas, lo que va al peso cuenta como uno
const bultos = (n, u, porCaja) => ['kilo', 'metro'].includes(u) ? 1 : Math.ceil(u === 'caja' || !porCaja || AL_PESO.includes(u) ? n : n / porCaja);
const cinco = (m) => L.hora(Math.round(m / 5) * 5); // las horas de llegada son aproximadas
function almacen(empresa, dia, mio) {
  const e = uno('SELECT lat, lon, sale, caben, pasillos FROM empresas WHERE id = ?', empresa), base = e.lat === null ? null : { lat: e.lat, lon: e.lon }, sale = L.minutos(e.sale) ?? 480;
  const ls = todos("SELECT l.codigo, l.cantidad, l.unidad, pr.nombre, pr.por_caja, pr.hueco, p.id AS pedido, p.entregado, p.incidencia, c.id AS cliente_id, c.nombre AS cliente, c.zona, c.direccion, c.telefono, c.nota, c.parada, c.lat, c.lon, c.desde, c.hasta FROM lineas l JOIN pedidos p ON p.id = l.pedido_id JOIN clientes c ON c.id = p.cliente_id LEFT JOIN productos pr ON pr.codigo = l.codigo AND pr.empresa_id = p.empresa_id WHERE p.empresa_id = ? AND p.estado = 'aprobado' AND p.entrega = ? ORDER BY l.id", empresa, dia);
  const hoja = new Map(), zonas = new Map();
  ls.forEach((l) => {
    const k = l.codigo + '|' + l.unidad; if (!hoja.has(k)) hoja.set(k, { codigo: l.codigo, nombre: l.nombre || l.codigo, unidad: l.unidad, hueco: l.hueco || '', total: 0, para: new Map() });
    const h = hoja.get(k); h.total = redondo(h.total + l.cantidad, 3); h.para.set(l.cliente, redondo((h.para.get(l.cliente) || 0) + l.cantidad, 3));
    if (!zonas.has(l.zona)) zonas.set(l.zona, new Map());
    const z = zonas.get(l.zona); if (!z.has(l.cliente_id)) z.set(l.cliente_id, { nombre: l.cliente, direccion: l.direccion, telefono: l.telefono, nota: l.nota, parada: l.parada, lat: l.lat, lon: l.lon, desde: L.minutos(l.desde), hasta: L.minutos(l.hasta), pedidos: new Map(), suma: new Map() });
    z.get(l.cliente_id).pedidos.set(l.pedido, { entregado: l.entregado, incidencia: l.incidencia });
    const s = z.get(l.cliente_id).suma, de = s.get(k) || { n: 0, u: l.unidad, nombre: l.nombre || l.codigo, por: l.por_caja }; de.n = redondo(de.n + l.cantidad, 3); s.set(k, de);
  });
  const rutas = [...zonas].sort((a, b) => !a[0] - !b[0] || a[0].localeCompare(b[0], 'es')).map(([zona, m]) => {
    const suyas = [...m.values()].map(({ suma: s, ...p }) => ({ ...p, bultos: [...s.values()].reduce((n, x) => n + bultos(x.n, x.u, x.por), 0), lineas: [...s.values()].map((x) => cuanto(x.n, x.u) + ' de ' + x.nombre) })).sort((a, b) => (a.parada ?? 1e9) - (b.parada ?? 1e9) || a.nombre.localeCompare(b.nombre, 'es'));
    const r = L.ruta(base, suyas, sale, mio), conOrden = suyas.some((p) => p.parada !== null);
    const paradas = r.paradas.map((p) => ({ nombre: p.nombre, direccion: p.direccion, telefono: p.telefono, nota: p.nota, lineas: p.lineas, bultos: p.bultos, recibe: p.desde === null && p.hasta === null ? '' : p.hasta === null ? 'Recibe desde las ' + L.hora(p.desde) : p.desde === null ? 'Recibe hasta las ' + L.hora(p.hasta) : 'Recibe de ' + L.hora(p.desde) + ' a ' + L.hora(p.hasta),
      llega: p.llega === undefined ? '' : cinco(p.llega + p.espera), espera: Math.round(p.espera || 0), tarde: Math.ceil(p.tarde || 0), ir: L.comoLlegar(p), pedidos: [...p.pedidos.keys()], ...entrega([...p.pedidos.values()]), sinSitio: r.calculada && p.llega === undefined,
      aviso: 'Hola, tu pedido va en el reparto del ' + fecha(dia) + (p.llega === undefined ? '' : ', sobre las ' + cinco(p.llega + p.espera)) + ':\n' + p.lineas.map((l) => '- ' + l).join('\n') + '\n\nUn saludo.' }));
    return { zona, paradas, calculada: r.calculada, sin: r.sin, bultos: paradas.reduce((n, p) => n + p.bultos, 0), km: r.calculada ? Math.round(r.km) : null, sale: L.hora(sale), vuelve: r.calculada ? cinco(r.vuelve) : '', antes: r.antes ? L.hora(r.antes) : '', luego: r.luego ? L.hora(r.luego) : '', menos: r.calculada && conOrden && !mio ? Math.round(r.menos) : 0, conOrden, maps: r.maps, plano: r.calculada ? L.plano(base, r.paradas) : '',
      mensaje: 'Ruta' + (zona ? ' ' + zona : '') + ', ' + fecha(dia) + (r.calculada ? '\nSalida: ' + L.hora(sale) : '') + '\n\n' + paradas.map((p, i) => (i + 1) + '. ' + p.nombre + [p.direccion, p.llega && 'Sobre las ' + p.llega, p.recibe, p.telefono && 'Tel. ' + p.telefono, p.nota && 'Nota: ' + p.nota].filter(Boolean).map((x) => '\n   ' + x).join('') + '\n' + p.lineas.map((l) => '   - ' + l).join('\n')).join('\n\n') + (r.maps.length ? '\n\nMapa:\n' + r.maps.join('\n') : '') };
  });
  const dias = todos("SELECT entrega AS dia, count(*) AS n FROM pedidos WHERE empresa_id = ? AND estado = 'aprobado' AND entrega >= ? GROUP BY entrega ORDER BY entrega LIMIT 14", empresa, suma(hoy(), -1));
  const faltan = todos('SELECT codigo, nombre, unidad, stock, minimo, reponer, proveedor FROM productos WHERE empresa_id = ? AND stock IS NOT NULL AND (stock < 0 OR (minimo IS NOT NULL AND stock <= minimo)) ORDER BY proveedor, nombre', empresa), prov = new Map();
  faltan.forEach((p) => { p.pedir = Math.max(1, Math.ceil(Math.max(p.reponer || 0, (p.minimo || 0) * 2) - p.stock)); if (!prov.has(p.proveedor)) prov.set(p.proveedor, []); prov.get(p.proveedor).push(p); });
  // Con los huecos puestos, la hoja sale en el orden en que se recorren los pasillos
  const ca = caducan(empresa); hoja.forEach((h) => { const x = ca.find((y) => y.codigo === h.codigo && !y.pasada); h.caduca = x ? x.caduca : ''; });
  return { caducan: ca.filter((x) => x.dias <= AVISO_CADUCA), dia, dias, mio: !!mio, base: base ? base.lat + ', ' + base.lon : '', sale: L.hora(sale), caben: e.caben, pasillos: e.pasillos, hoja: [...hoja.values()].sort((a, b) => L.lejos(a.hueco) - L.lejos(b.hueco) || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })).map((h) => ({ ...h, para: [...h.para] })), rutas,
    reponer: [...prov].map(([proveedor, ps]) => ({ proveedor, productos: ps, mensaje: 'Hola, necesito:\n' + ps.map((p) => '- ' + (p.unidad ? cuanto(p.pedir, p.unidad) : p.pedir) + ' de ' + p.nombre).join('\n') + '\n\nGracias.' })) };
}

// Una parada está entregada cuando lo están todos sus pedidos
function entrega(ps) { return { entregado: ps.every((p) => p.entregado) ? ps.map((p) => p.entregado).sort().at(-1) : '', incidencia: [...new Set(ps.map((p) => p.incidencia).filter(Boolean))].join('. ') }; }
// Lotes que quedan, con lo que caduca antes primero. Se supone que sale antes lo que antes caduca:
// las existencias de ahora se reparten entre los lotes empezando por el que caduca más tarde
const AVISO_CADUCA = 30;
function caducan(empresa) {
  const m = new Map(); todos('SELECT l.id, l.codigo, l.lote, l.caduca, l.cantidad, p.nombre, p.unidad, p.stock FROM lotes l JOIN productos p ON p.empresa_id = l.empresa_id AND p.codigo = l.codigo WHERE l.empresa_id = ? ORDER BY l.caduca DESC, l.id DESC', empresa).forEach((l) => { if (!m.has(l.codigo)) m.set(l.codigo, []); m.get(l.codigo).push(l); });
  const r = []; m.forEach((ls) => { let queda = ls[0].stock ?? Infinity; ls.forEach((l) => { const n = redondo(Math.min(l.cantidad, Math.max(0, queda)), 3); queda -= n; if (n > 0) r.push({ id: l.id, codigo: l.codigo, nombre: l.nombre, lote: l.lote, caduca: l.caduca, dias: entre(hoy(), l.caduca), pasada: l.caduca < hoy(), queda: n, cuanto: l.unidad ? cuanto(n, l.unidad) : num(n) }); }); });
  return r.sort((a, b) => a.caduca.localeCompare(b.caduca) || a.id - b.id);
}

/* ---------- Sitio de cada producto, según lo que sale ---------- */
const DIAS_ROTACION = 90;
function sitios(empresa) {
  const e = uno('SELECT pasillos, huecos FROM empresas WHERE id = ?', empresa); if (!e.pasillos) return { pasillos: null, huecos: null };
  const ps = todos("SELECT codigo, nombre, stock, unidad, hueco, (SELECT count(DISTINCT p.id) FROM lineas l JOIN pedidos p ON p.id = l.pedido_id WHERE l.codigo = productos.codigo AND p.empresa_id = productos.empresa_id AND p.estado = 'aprobado' AND p.creado >= ?) AS veces FROM productos WHERE empresa_id = ? ORDER BY codigo", suma(hoy(), -DIAS_ROTACION), empresa);
  const a = L.almacen(ps, e.pasillos, e.huecos), dentro = new Map(Object.entries(a.en).map(([h, p]) => [h, p.codigo]));
  return { pasillos: e.pasillos, porPasillo: e.huecos, dias: DIAS_ROTACION, huecos: a.huecos.map((h) => ({ hueco: h.hueco, pasillo: h.pasillo, zona: h.zona, codigo: dentro.get(h.hueco) || null })), productos: a.productos, sitios: a.sitios, cambios: a.cambios, menos: a.menos };
}
// Pone un producto en un hueco. Si estaba ocupado, los dos se cambian el sitio
function ubica(empresa, codigo, hueco) {
  const p = uno('SELECT hueco FROM productos WHERE empresa_id = ? AND codigo = ?', empresa, codigo), otro = hueco && uno('SELECT codigo FROM productos WHERE empresa_id = ? AND hueco = ? AND codigo <> ?', empresa, hueco, codigo);
  if (otro) haz('UPDATE productos SET hueco = ? WHERE empresa_id = ? AND codigo = ?', p.hueco, empresa, otro.codigo);
  haz('UPDATE productos SET hueco = ? WHERE empresa_id = ? AND codigo = ?', hueco, empresa, codigo);
}
// Al aprobar se descuenta el género y se guarda cuánto, para poder devolver lo mismo si se reabre
function saca(empresa, l) { if (l.enSuya) { const r = haz('UPDATE productos SET stock = round(stock - ?, 4) WHERE empresa_id = ? AND codigo = ? AND stock IS NOT NULL', l.enSuya, empresa, l.codigo); if (r.changes) haz('UPDATE lineas SET movido = ? WHERE id = ?', l.enSuya, l.id); } }
function devuelve(empresa, pedido) { todos('SELECT id, codigo, movido FROM lineas WHERE pedido_id = ? AND movido IS NOT NULL', pedido).forEach((l) => { haz('UPDATE productos SET stock = round(stock + ?, 4) WHERE empresa_id = ? AND codigo = ? AND stock IS NOT NULL', l.movido, empresa, l.codigo); haz('UPDATE lineas SET movido = NULL WHERE id = ?', l.id); }); }

/* ---------- Resumen del mes ---------- */
function resumen(empresa, mes) {
  const antes = suma(mes + '-01', -1).slice(0, 7), T = {};
  [mes, antes].forEach((m) => {
    const ls = todos("SELECT p.id, c.nombre AS cliente, l.codigo, pr.nombre, l.importe, l.coste FROM pedidos p JOIN lineas l ON l.pedido_id = p.id LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN productos pr ON pr.codigo = l.codigo AND pr.empresa_id = p.empresa_id WHERE p.empresa_id = ? AND p.estado = 'aprobado' AND substr(p.aprobado, 1, 7) = ?", empresa, m);
    const por = (k) => { const x = new Map(); ls.forEach((l) => { if (l.importe !== null) x.set(k(l), (x.get(k(l)) || 0) + l.importe); }); return [...x].map(([n, v]) => [n, redondo(v)]).sort((a, b) => b[1] - a[1]); }, cc = ls.filter((l) => l.importe !== null && l.coste !== null), v = cc.reduce((s, l) => s + l.importe, 0);
    T[m] = { pedidos: new Set(ls.map((l) => l.id)).size, ventas: redondo(ls.reduce((s, l) => s + (l.importe || 0), 0)), sinPrecio: ls.filter((l) => l.importe === null).length, sinCoste: ls.filter((l) => l.importe !== null && l.coste === null).length, margen: v ? redondo((v - cc.reduce((s, l) => s + l.coste, 0)) / v * 100, 1) : null, productos: por((l) => l.nombre || l.codigo), clientes: por((l) => l.cliente || 'Cliente borrado') };
  });
  const a = new Map(T[mes].clientes), actual = mes === hoy().slice(0, 7);
  return { mes, actual, ...T[mes], antes: { pedidos: T[antes].pedidos, ventas: T[antes].ventas }, productos: T[mes].productos.slice(0, 8), clientes: T[mes].clientes.slice(0, 8),
    bajan: actual ? [] : T[antes].clientes.map(([n, v]) => [n, v, a.get(n) || 0]).filter((x) => x[1] > 0 && x[2] < x[1] * 0.7).sort((x, y) => (y[1] - y[2]) - (x[1] - x[2])).slice(0, 8) };
}
module.exports = { hoy, siguienteLaborable, cuanto, redondo, euros, valora, total, respuesta, habituales, sinPedir, cobros, vencido, almacen, caducan, sitios, ubica, saca, devuelve, resumen, precio };
