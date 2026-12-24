/* ==========================================================================
   DEMO DEL PROGRAMA (demo.html)
   --------------------------------------------------------------------------
   Una mañana de trabajo en una distribuidora inventada. Los pedidos los lee
   js/lector.js; los avisos, las respuestas y la hoja de almacén salen de los
   datos de ejemplo de aquí abajo. Nada se envía. Por dónde ibas se guarda solo en
   este navegador, y otro día la demo vuelve a empezar.
   ========================================================================== */
(function () {
  'use strict';
  var raiz = document.getElementById('panel');
  if (!raiz || !window.Lector || !window.CATALOGOS) return;
  var PRODUCTOS = CATALOGOS.vino.productos, EJ = CATALOGOS.vino.ejemplos, PLURAL = Lector.PLURAL;

  /* ==================== 1. Datos de ejemplo (inventados) ==================== */

  // Existencias, en cajas. Lo que no aparece aquí tiene de sobra
  var STOCK = { '4015': 1, '4101': 14, '4301': 9, '4401': 6, '4703': 18 };
  var DE_SOBRA = 60;
  // Qué ofrecer cuando no queda suficiente
  var ALTERNATIVA = { '4015': '4024', '4101': '4102', '4301': '4303' };

  function tabla(e) { return [e.columnas].concat(e.filas).map(function (f) { return f.join('\t'); }).join('\n'); }
  // nota y dice: el precio que recuerda el cliente. Va puesto a mano, el lector de la demo no lee precios
  // La foto ya viene pasada a texto: esta demo no mira imágenes
  // habitual: lo que suele pedir cada vez, en cajas
  var PEDIDOS = [
    { cliente: 'Bar La Esquina', canal: 'WhatsApp', hora: '08:42', texto: EJ[0].mensajes.join('\n'), historial: EJ[0].historial, habitual: { '4012': 3, '4101': 2, '4701': 2 } },
    { cliente: 'Cafetería Central', canal: 'WhatsApp', hora: '08:51', texto: 'Hola, buenas. Ponme 30 cajas de cerveza tercio y 2 cajas de tónica para mañana, por favor.', habitual: { '4701': 3, '4702': 2 } },
    { cliente: 'Taberna Los Arcos', canal: 'WhatsApp', hora: '09:10', texto: 'Buenas, 4 cajas de ribera roble y 2 cajas de verdejo', habitual: { '4021': 4, '4101': 2 } },
    { cliente: 'Hotel Mirador', canal: 'PDF', hora: '09:15', texto: tabla(EJ[2]), historial: EJ[2].historial, habitual: { '4012': 10, '4703': 15 } },
    { cliente: 'Vinoteca El Tapón', canal: 'Foto', hora: '09:32', texto: tabla(EJ[3]), habitual: { '4012': 6, '4015': 3 } },
    { cliente: 'Taberna Los Arcos', canal: 'Correo', hora: '09:40', texto: 'Hola, somos Los Arcos, os paso el pedido:\n4 cajas de ribera roble\n2 cajas de verdejo\nGracias', habitual: { '4021': 4, '4101': 2 }, repite: 2 },
    { cliente: 'Restaurante Casa Lola', canal: 'Correo', hora: 'Ayer, 19:05', texto: EJ[1].cuerpo, nota: 'P. D.: el vermut me lo dejasteis a 6,90 la botella, ¿verdad?', dice: { '4401': 6.9 }, historial: EJ[1].historial, habitual: { '4021': 2, '4101': 4 } }
  ];
  var CLIENTES = [
    { nombre: 'Bodeguita Sur', pauta: 'Cada semana', ultimo: 'Hace 13 días', falta: 'Lleva una semana sin pedir', suele: '4 cajas de Tinto Joven y 2 de Manzanilla' },
    { nombre: 'Asador El Roble', pauta: 'Cada 2 semanas', ultimo: 'Hace 24 días', falta: 'Tenía que haber pedido hace 10 días', suele: '6 cajas de Ribera Crianza y 1 de Vermut Rojo' },
    { nombre: 'Bar La Esquina', pauta: 'Cada semana', ultimo: 'Hoy', suele: '3 cajas de Crianza Rioja, 2 de Verdejo y 2 de Cerveza' },
    { nombre: 'Cafetería Central', pauta: 'Cada semana', ultimo: 'Hoy', suele: '3 cajas de Cerveza y 2 de Tónica' },
    { nombre: 'Taberna Los Arcos', pauta: 'Cada 2 semanas', ultimo: 'Hoy', suele: '4 cajas de Ribera Roble y 2 de Verdejo' },
    { nombre: 'Hotel Mirador', pauta: 'Cada mes', ultimo: 'Hoy', suele: '10 cajas de Crianza Rioja y 15 de Agua' },
    { nombre: 'Vinoteca El Tapón', pauta: 'Cada mes', ultimo: 'Hoy', suele: '6 cajas de Crianza Rioja y 3 de Reserva' },
    { nombre: 'Restaurante Casa Lola', pauta: 'Cada semana', ultimo: 'Ayer', suele: '4 cajas de Verdejo y 2 de Ribera Roble' }
  ];

  // Precio por botella, sin IVA (el tinto de mesa, por caja de 15 L)
  var PRECIOS = { '4010': 3.2, '4012': 5.9, '4015': 9.8, '4018': 18.5, '4021': 5.6, '4024': 8.9, '4101': 4.6, '4102': 4.1, '4105': 8.4, '4108': 3.9, '4201': 4.2,
    '4301': 5.8, '4303': 5.5, '4401': 7.4, '4402': 7.4, '4501': 6.2, '4502': 5.9, '4601': 24, '4701': 0.75, '4702': 0.6, '4703': 0.55 };
  // Lo que te cuesta a ti cada botella
  var COSTES = { '4012': 4.1, '4024': 6.8, '4101': 3.4, '4105': 6.9, '4301': 3.9, '4401': 6.1 };
  // Cómo se llama el original según por dónde entra
  var ORIGEN = { 'Foto': 'Lo que pone en la foto', 'Añadido a mano': 'Lo que has escrito' };
  // Qué ofrecer a cada cliente, por lo que compran otros parecidos
  var OFRECE = { 'Bar La Esquina': '4401', 'Cafetería Central': '4703', 'Taberna Los Arcos': '4501', 'Hotel Mirador': '4105', 'Vinoteca El Tapón': '4401', 'Restaurante Casa Lola': '4301' };
  // Descuento pactado con cada cliente, en %. El que no aparece paga la tarifa normal
  var DESCUENTO = { 'Hotel Mirador': 8, 'Vinoteca El Tapón': 5 };
  // Ofertas en marcha: % de descuento a partir de tantas cajas
  var OFERTAS = { '4301': { desde: 5, dto: 10 } };
  // Notas fijas de cada cliente: salen en sus pedidos y en el mensaje del repartidor. Se cambian en su ficha
  var NOTAS = { 'Hotel Mirador': 'Descarga por la puerta de atrás, antes de las 11.', 'Bar La Esquina': 'Los martes cierra.' };
  var HASTA = 20; // cajas hasta las que se repone lo que se acaba
  // Zonas de reparto y en cuál va cada cliente. En la pantalla de rutas se les puede cambiar el nombre
  var RUTAS = ['Este, mañana', 'Sur, el jueves', 'Norte, el lunes', 'Oeste, el martes'];
  var CABEN = 90; // cajas por furgoneta
  var RUTA_DE = { 'Cafetería Central': 0, 'Taberna Los Arcos': 0, 'Bar La Esquina': 1, 'Hotel Mirador': 1, 'Vinoteca El Tapón': 1, 'Restaurante Casa Lola': 2, 'Bodeguita Sur': 1, 'Asador El Roble': 3 };
  // De dónde sale la furgoneta, dónde está cada cliente y a qué horas recibe. Todo inventado
  var NAVE = { lat: 39.4512, lon: -0.4290 }, SALE = '08:00';
  var SITIO = { 'Cafetería Central': [39.4702, -0.3768, '', '10:00'], 'Taberna Los Arcos': [39.4781, -0.3702, '', ''], 'Bar La Esquina': [39.3300, -0.3120, '10:00', '13:00'], 'Hotel Mirador': [39.2750, -0.2780, '08:00', '11:00'],
    'Vinoteca El Tapón': [39.3850, -0.3330, '', ''], 'Restaurante Casa Lola': [39.6800, -0.4600, '09:00', '12:00'], 'Bodeguita Sur': [39.4405, -0.3890, '', ''], 'Asador El Roble': [39.6300, -0.5900, '', '13:00'] };
  // Almacén de ejemplo: tres pasillos de ocho huecos, en cuántos pedidos salió cada producto en 90 días y dónde está ahora
  var PASILLOS = 3, HUECOS = 8;
  var VECES = { '4012': 96, '4701': 88, '4101': 71, '4021': 64, '4703': 52, '4010': 30, '4301': 26, '4702': 24, '4401': 21, '4024': 14, '4102': 12, '4015': 9, '4501': 8, '4105': 7, '4303': 5, '4402': 4, '4201': 4, '4108': 3, '4502': 2, '4601': 1, '4018': 1 };
  var HUECO = { '4012': 'C-07', '4701': 'A-01', '4101': 'B-08', '4021': 'A-02', '4703': 'A-03', '4010': 'A-06', '4301': 'B-04', '4702': 'B-01', '4401': 'A-07', '4024': 'B-05', '4102': 'C-02', '4015': 'B-06', '4501': 'C-03', '4105': 'A-08', '4303': 'C-04', '4402': 'C-05', '4201': 'B-02', '4108': 'C-06', '4502': 'A-04', '4601': 'A-05' };
  // Lotes que caducan pronto: producto, lote, días que faltan y cajas que quedan
  var LOTES = [{ c: '4703', lote: 'L-118', dias: 9, n: 6 }, { c: '4701', lote: 'L-204', dias: 21, n: 12 }];
  var zonaVe = -1; // zona de reparto que se está viendo
  var guardado = null; // lo último que ha llegado y dónde va
  // Ventas del mes pasado y del anterior
  var MES = { 'Bodeguita Sur': [412, 905], 'Asador El Roble': [618, 1040], 'Bar La Esquina': [1180, 1095], 'Cafetería Central': [642, 655],
    'Taberna Los Arcos': [538, 520], 'Hotel Mirador': [3420, 3110], 'Vinoteca El Tapón': [1515, 1480], 'Restaurante Casa Lola': [1290, 1205] };
  var MES_PRODUCTOS = { '4012': 2140, '4101': 1385, '4105': 1120, '4301': 905, '4024': 860 };

  // Facturas sin cobrar. dias: los que lleva vencida (en negativo, los que faltan)
  var FACTURAS = [
    { cliente: 'Hotel Mirador', numero: 'F-1182', importe: 812.4, dias: 38 },
    { cliente: 'Hotel Mirador', numero: 'F-1240', importe: 427.6, dias: 8 },
    { cliente: 'Asador El Roble', numero: 'F-1229', importe: 386.5, dias: 12 },
    { cliente: 'Bodeguita Sur', numero: 'F-1251', importe: 214, dias: -5 },
    { cliente: 'Vinoteca El Tapón', numero: 'F-1263', importe: 658.2, dias: -12 }
  ];

  /* ==================== 2. Estado y ayudas ==================== */
  var vista = 'hoy', abierto = 0, cliente = 0, deudor = 'Hotel Mirador', preparado = {};
  var hechos = [];      // todo lo que has decidido, con una foto de cómo estaba antes: así se puede deshacer
  var aprendido = [];   // lo que le has enseñado: { cliente, dice, codigo }
  var reciente = false; // si se enseña el aviso de «Deshacer»
  var editando = null;  // la línea que estás cambiando, o 'mas' si añades un producto
  var ficha = '4012';   // el producto abierto
  var CLAVE = 'samaritano_demo', borrando = false;

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return raiz.querySelector(s); }
  function num(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function prod(c) { return PRODUCTOS.filter(function (p) { return p.codigo === c; })[0]; }
  function cant(n, u) { return num(n) + ' ' + (n === 1 ? u : PLURAL[u]); }
  function cajas(l) { return l.unidad === 'botella' ? l.cantidad / (l.producto.porCaja || 1) : l.cantidad; }
  function varios(n, uno, muchos) { return n + ' ' + (n === 1 ? uno : muchos); }
  function euros(v) { var t = v.toFixed(2).split('.'); return t[0].replace(/\B(?=(\d{3})+$)/g, '.') + ',' + t[1] + ' €'; }
  function margen(c, v) { return Math.round((v - COSTES[c]) / v * 100); }
  function dos(v) { return Math.round((v + 1e-9) * 100) / 100; }
  function enOferta(l) { var o = OFERTAS[l.producto.codigo]; return o && cajas(l) >= o.desde ? o : null; }
  // Lo que paga este cliente por botella: su tarifa, la oferta si le toca, o lo acordado a mano
  function tarifa(p, l) {
    var v = dos(PRECIOS[l.producto.codigo] * (1 - (DESCUENTO[p.cliente] || 0) / 100)), o = enOferta(l);
    return o ? dos(v * (1 - o.dto / 100)) : v;
  }
  function precio(p, l) {
    var v = l.acordado !== undefined && !enOferta(l) ? l.acordado : tarifa(p, l);
    return dos(l.unidad === 'caja' ? v * (l.producto.porCaja || 1) : v);
  }
  function total(p) { return p.lineas.reduce(function (n, l) { return l.producto ? n + dos(precio(p, l) * l.cantidad) : n; }, 0); }
  function redondo(v) { return euros(v).replace(',00', ''); }
  function suma(fs) { return fs.reduce(function (n, f) { return n + f.importe; }, 0); }
  function facturas(c) { return FACTURAS.filter(function (f) { return !f.cobrada && (!c || f.cliente === c); }); }
  function vencidas(c) { return facturas(c).filter(function (f) { return f.dias > 0; }).sort(function (a, b) { return b.dias - a.dias; }); }
  function debe(c) {
    var v = vencidas(c);
    return v.length === 1 ? 'Debe ' + euros(v[0].importe) + ' de una factura que venció hace ' + v[0].dias + ' días.' :
      'Debe ' + euros(suma(v)) + ' de ' + v.length + ' facturas. La más antigua venció hace ' + v[0].dias + ' días.';
  }
  function hayDeuda(p) { return p.estado === 'nuevo' && !p.okDeuda && vencidas(p.cliente).length > 0; }
  function icono(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }

  PEDIDOS.forEach(function (p) {
    p.lineas = Lector.leer(p.texto, PRODUCTOS, { historial: p.historial || {} }).lineas;
    p.estado = 'nuevo'; p.quitadas = []; p.ruta = RUTA_DE[p.cliente]; p.nombrados = {};
    p.lineas.forEach(function (l) { l.opciones.concat(l.producto || []).forEach(function (o) { p.nombrados[o.codigo] = 1; }); });
  });

  // Lo que queda de un producto, descontando los otros pedidos ya aprobados
  function quedan(codigo, menos) {
    var n = codigo in STOCK ? STOCK[codigo] : DE_SOBRA;
    PEDIDOS.forEach(function (p) {
      if (p.estado === 'aprobado' && p !== menos) p.lineas.forEach(function (l) { if (l.producto.codigo === codigo) n -= cajas(l); });
    });
    return Math.max(0, n);
  }
  // El precio que recuerda el cliente, si no es el suyo y aún no lo has decidido
  function precioViejo(p, l) { return l.producto && p.dice && l.acordado === undefined && !l.okPrecio ? p.dice[l.producto.codigo] : undefined; }
  // Lo que hay que mirar en una línea. Se resuelve de una en una
  function aviso(p, l) {
    if (l.estado !== 'seguro' && !l.resuelta) return { tipo: 'duda', texto: l.dudas.map(function (d) { return d.texto; }).join(' ') };
    if (!l.producto) return null;
    var h = p.habitual[l.producto.codigo];
    if (h && cajas(l) >= h * 3 && !l.okRaro) return { tipo: 'raro', texto: 'Suele pedir ' + cant(h, 'caja') + ' y esta vez pone ' + num(l.cantidad) + '. ¿Se le ha ido el dedo?', suele: h };
    var q = quedan(l.producto.codigo, p);
    if (cajas(l) > q && !l.okStock) return { tipo: 'stock', texto: (q ? (q === 1 ? 'Solo queda 1 caja' : 'Solo quedan ' + cant(q, 'caja')) : 'No queda ninguna caja') + ' y pide ' + cant(l.cantidad, l.unidad) + '.', hay: Math.floor(q), otra: prod(ALTERNATIVA[l.producto.codigo]) };
    var d = precioViejo(p, l);
    if (d) return { tipo: 'precio', texto: 'Dice que lo tenía a ' + euros(d) + '. Su tarifa es ' + euros(tarifa(p, l)) + ' la botella. A ese precio, tu margen baja del ' + margen(l.producto.codigo, tarifa(p, l)) + ' al ' + margen(l.producto.codigo, d) + ' %.', dice: d, es: tarifa(p, l) };
    return null;
  }
  // Lo que pide siempre y hoy no aparece. Es una sugerencia: no impide aprobar
  function olvidos(p) {
    if (p.estado !== 'nuevo' || p.okOlvido) return [];
    return Object.keys(p.habitual).filter(function (c) {
      return !p.nombrados[c] && !p.lineas.some(function (l) { return l.producto && l.producto.codigo === c; });
    });
  }
  function porMirar(p) { return p.estado === 'nuevo' ? p.lineas.filter(function (l) { return aviso(p, l); }).length + (p.repite !== undefined && !p.okRepite ? 1 : 0) + (hayDeuda(p) ? 1 : 0) : 0; }
  // Quién se ha saltado su día. Si hoy ha entrado un pedido suyo, ya no cuenta
  function falta(c) { return c.falta && !PEDIDOS.some(function (p) { return p.cliente === c.nombre; }); }
  // Por qué ha elegido este producto, dicho en claro
  function porque(p, l) {
    var t = l.motivo || (l.resuelta ? 'Lo has confirmado tú.' : l.original.indexOf(l.producto.codigo) >= 0 ? 'El pedido trae tu código.' :
      (l.avisos || []).length ? 'Está escrito de otra forma, pero es el que mejor encaja de tu catálogo.' : 'Es el que mejor encaja de tu catálogo con lo que pide.');
    var d = DESCUENTO[p.cliente], o = enOferta(l);
    return t + ' Precio: ' + (l.acordado !== undefined ? 'el que has respetado tú' : o ? 'con la oferta del ' + o.dto + ' %' : d ? 'su tarifa, un ' + d + ' % menos' : 'tarifa normal') + '.';
  }
  function sinCantidad(l) { return l.dudas.some(function (d) { return /^No dice cuántas/.test(d.texto); }); }
  function comoLoLlama(l) { var m = l.dudas.map(function (d) { return /^«([^»]+)»: ¿/.exec(d.texto); }).filter(Boolean)[0]; return m ? m[1] : null; }

  /* Deshacer: se guarda una copia de todo antes de cada decisión */
  function foto() {
    return { pedidos: PEDIDOS.map(function (p) { return Object.assign({}, p, { lineas: p.lineas.map(function (l) { return Object.assign({}, l); }), quitadas: p.quitadas.slice() }); }),
      cobradas: FACTURAS.map(function (f) { return !!f.cobrada; }), clientes: CLIENTES.slice(), aprendido: aprendido.slice(), abierto: abierto, deudor: deudor };
  }
  function vuelve(f) {
    PEDIDOS.length = 0; f.pedidos.forEach(function (p) { PEDIDOS.push(p); });
    FACTURAS.forEach(function (x, i) { x.cobrada = f.cobradas[i]; });
    aprendido = f.aprendido; abierto = f.abierto; deudor = f.deudor;
    CLIENTES = f.clientes; if (cliente >= CLIENTES.length) cliente = 0;
  }

  /* Guardar por dónde vas. Los productos se guardan por su código y al leer se vuelven a enlazar */
  function guarda() {
    if (borrando) return;
    var f = foto();
    f.dia = new Date().toDateString(); f.notas = NOTAS; f.hueco = HUECO; f.stock = STOCK; f.lotes = LOTES; f.preparado = preparado; f.rutas = RUTAS;
    f.hechos = hechos.map(function (h) { return { quien: h.quien, texto: h.texto, hora: h.hora }; });
    try { localStorage.setItem(CLAVE, JSON.stringify(f, function (k, v) { return PRODUCTOS.indexOf(v) >= 0 ? { $prod: v.codigo } : v; })); } catch (e) { /* sin almacenamiento, la demo funciona igual */ }
  }
  function recupera() {
    try {
      var f = JSON.parse(localStorage.getItem(CLAVE), function (k, v) { return v && v.$prod ? prod(v.$prod) : v; });
      if (!f) return;
      if (f.dia !== new Date().toDateString()) { localStorage.removeItem(CLAVE); return; }
      vuelve(f); hechos = f.hechos; NOTAS = f.notas; HUECO = f.hueco || HUECO; STOCK = f.stock || STOCK; LOTES = f.lotes || LOTES; preparado = f.preparado; RUTAS = f.rutas || RUTAS;
    } catch (e) { /* si no se puede leer, se empieza de cero */ }
  }
  function saludo() { var h = new Date().getHours(); return h < 6 || h > 20 ? 'Buenas noches' : h < 14 ? 'Buenos días' : 'Buenas tardes'; }
  function reloj() { var h = new Date(); return ('0' + h.getHours()).slice(-2) + ':' + ('0' + h.getMinutes()).slice(-2); }
  function apunta(antes, quien, texto) { hechos.push({ antes: antes, quien: quien, texto: texto, hora: reloj() }); reciente = true; }
  function deshacer() {
    var u = hechos[hechos.length - 1];
    return reciente && u ? '<p class="p-hecho"><span>' + esc(u.texto) + '</span><button type="button" class="enlace-p" data-deshaz>Deshacer</button></p>' : '';
  }
  function de(estado) { return PEDIDOS.filter(function (p) { return p.estado === estado; }); }

  /* ==================== 3. Respuesta para el cliente ==================== */
  function respuesta(p) {
    if (p.borrador !== undefined) return p.borrador;
    if (p.estado === 'espera' && vencidas(p.cliente).length) return 'Hola, ¡gracias por el pedido! Lo tengo preparado para salir.\n\nAntes, ¿puedes mirar esto? Me consta sin pagar:\n' + detalle(p.cliente) + '\n\nEn cuanto esté, te lo mando. Un saludo.';
    var van = [], dudas = [], no = p.quitadas.map(function (l) { return pedido(l); });
    function pedido(l) { return l.original.split(' · ')[0].replace(/[ ,]+si (?:ten[eé]is|hay|tienes)\b.*$/i, ''); }
    p.lineas.forEach(function (l) {
      var a = aviso(p, l);
      if (!a) van.push('- ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.nombre);
      else if (a.tipo === 'raro') dudas.push('¿Son ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.corto + '? Otras veces has pedido ' + num(a.suele) + '.');
      else if (a.tipo === 'stock') dudas.push('De ' + l.producto.corto + ' me ' + (a.hay === 1 ? 'queda' : 'quedan') + ' ' + cant(a.hay, 'caja') + '. ' + (a.otra ? '¿Te completo con ' + a.otra.corto + '?' : '¿Te sirve así?'));
      else if (a.tipo === 'precio') dudas.push(l.producto.corto + ' está ahora a ' + euros(a.es) + ' la botella, no a ' + euros(a.dice) + '. ¿Te va bien?');
      else if (!l.producto) no.push(pedido(l));
      else if (l.opciones.length > 1) dudas.push('«' + l.original + '»: ¿' + l.opciones.map(function (o) { return o.corto; }).join(' o ') + '?');
      else dudas.push('«' + l.original + '»: ¿son ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.corto + '?');
    });
    olvidos(p).forEach(function (c) { dudas.push('¿Te pongo también ' + cant(p.habitual[c], 'caja') + ' de ' + prod(c).corto + ', como otras veces?'); });
    return 'Hola, ¡gracias por el pedido!' + (van.length ? '\n\nTe apunto:\n' + van.join('\n') : '') +
      (dudas.length ? '\n\nMe confirmas:\n' + dudas.map(function (t) { return '- ' + t; }).join('\n') : '') +
      (no.length ? '\n\nEsto no lo tenemos:\n' + no.map(function (t) { return '- ' + t; }).join('\n') : '') + (dudas.length || !van.length ? '' : '\n\nTotal: ' + euros(total(p)) + ' sin IVA.') + '\n\nUn saludo.';
  }

  function detalle(c) { return vencidas(c).map(function (f) { return '- ' + f.numero + ', ' + euros(f.importe) + ', vencida hace ' + f.dias + ' días'; }).join('\n'); }
  // El tono cambia si la factura lleva más de un mes vencida
  function recordatorio(c) {
    var v = vencidas(c), una = v.length === 1;
    return v[0].dias > 30 ?
      'Hola. Te escribo por ' + (una ? 'una factura que sigue' : 'unas facturas que siguen') + ' sin pagar:\n' + detalle(c) + '\n\nEn total son ' + euros(suma(v)) + '. ¿Me dices qué día puedes hacer el pago? Si hay algún problema, lo hablamos.\n\nUn saludo.' :
      'Hola, ¿qué tal? Repasando las cuentas veo que ' + (una ? 'se ha quedado pendiente esta factura' : 'se han quedado pendientes estas facturas') + ':\n' + detalle(c) + '\n\n¿Puedes mirarlo cuando tengas un rato? Si ya está pagado, no me hagas caso.\n\nUn saludo.';
  }

  /* ==================== 4. Pantallas ==================== */
  var VISTAS = {
    hoy: ['Hoy', '<path d="M4 11 12 4l8 7v9H4Z"/><path d="M10 20v-6h4v6"/>'],
    pedidos: ['Pedidos', '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13v6h16v-6l-3-8H7Z"/>'],
    clientes: ['Clientes', '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 2.500-6 6-6s6 2 6 6M16 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.300.7 3.500 2.600 3.500 5.500"/>'],
    cobros: ['Cobros', '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6.500 12h.01M17.500 12h.01"/>'],
    almacen: ['Almacén', '<path d="M3 9 12 4l9 5v11H3Z"/><path d="M7 20v-8h10v8M7 16h10"/>']
  };

  // Pantallas que van dentro de otra
  var DENTRO = { sitios: 'almacen', recepcion: 'almacen', stock: 'almacen', mes: 'hoy', registro: 'hoy', repaso: 'hoy', rutas: 'almacen', producto: 'almacen', nuevo: 'pedidos' };
  function pestanas(lista) {
    return '<div class="p-pest">' + lista.map(function (x) { return '<button type="button" data-vista="' + x[0] + '"' + (x[0] === vista ? ' aria-current="page"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>';
  }
  var P_HOY = [['hoy', 'Hoy'], ['mes', 'El mes pasado'], ['registro', 'Registro']], P_ALM = [['almacen', 'Picking'], ['rutas', 'Expediciones'], ['recepcion', 'Recepción'], ['sitios', 'Ubicaciones'], ['stock', 'Stock']];

  function chapa(p) {
    if (p.estado === 'aprobado') return '<span class="estado estado--seguro">Aprobado</span>';
    if (p.estado === 'descartado') return '<span class="estado estado--gris">Descartado</span>';
    if (p.estado === 'espera') return '<span class="estado estado--gris">En espera</span>';
    var n = porMirar(p);
    return n ? '<span class="estado estado--revisar">' + n + ' por mirar</span>' : '<span class="estado estado--seguro">Listo</span>';
  }

  function vHoy() {
    var cosas = [];
    PEDIDOS.forEach(function (p, i) {
      if (p.estado !== 'nuevo') return;
      if (hayDeuda(p)) cosas.push([i, 'Facturas sin pagar', p.cliente + ' ha hecho un pedido y debe ' + euros(suma(vencidas(p.cliente))) + '.']);
      if (p.repite !== undefined && !p.okRepite) cosas.push([i, 'Pedido repetido', p.cliente + ' ha mandado lo mismo por WhatsApp y por correo.']);
      p.lineas.forEach(function (l) {
        var a = aviso(p, l);
        if (a && a.tipo === 'raro') cosas.push([i, 'Cantidad rara', p.cliente + ' pide ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.corto + '. Suele pedir ' + num(a.suele) + '.']);
        var d = precioViejo(p, l);
        if (d) cosas.push([i, 'Precio antiguo', p.cliente + ' pide ' + l.producto.corto + ' a ' + euros(d) + ' y ahora está a ' + euros(tarifa(p, l)) + '.']);
        if (a && a.tipo === 'stock') cosas.push([i, 'Falta género', p.cliente + ' pide ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.corto + ' y ' + (a.hay === 1 ? 'queda 1.' : 'quedan ' + a.hay + '.')]);
      });
    });
    var nuevos = de('nuevo').length, ok = de('aprobado').length, espera = de('espera').length;
    var faltan = CLIENTES.filter(function (c) { return falta(c) && !c.avisado; });
    return pestanas(P_HOY) + '<h1 tabindex="-1">' + saludo() + '</h1><p class="p-sub">' + (nuevos ? 'Han entrado ' + PEDIDOS.length + ' pedidos. Ya están leídos: te ' + (nuevos === 1 ? 'queda 1' : 'quedan ' + nuevos) + ' por revisar.' : 'No queda nada por revisar. Ya puedes sacar la hoja de almacén.') + (espera ? ' Hay ' + varios(espera, 'pedido', 'pedidos') + ' en espera de cobro.' : '') + '</p>' +
      (nuevos ? '<section class="p-empieza"><div><h2>Empieza por aquí</h2><p>Te pregunto las dudas de una en una. Tú contestas y yo dejo los pedidos listos.</p></div><button type="button" class="boton boton--claro" data-vista="repaso">' + (ok || hechos.length ? 'Seguir' : 'Empezar') + '</button></section>' : '') +
      '<dl class="p-cifras"><div><dt>Por revisar</dt><dd>' + nuevos + '</dd></div><div><dt>Aprobados</dt><dd>' + ok + '</dd></div><div><dt>Clientes sin pedir</dt><dd>' + faltan.length + '</dd></div><div><dt>Vencido sin cobrar</dt><dd>' + euros(suma(vencidas())) + '</dd></div></dl>' +
      '<div class="p-dos"><section class="p-caja"><h2>Antes de que sea un problema</h2>' +
        (cosas.length ? '<ul class="p-avisos">' + cosas.map(function (c) { return '<li><button type="button" data-abrir="' + c[0] + '"><b>' + c[1] + '</b><span>' + esc(c[2]) + '</span></button></li>'; }).join('') + '</ul>' : '<p class="p-nada">Todo mirado.</p>') + '</section>' +
      '<section class="p-caja"><h2>Hoy no han pedido</h2>' +
        (faltan.length ? '<ul class="p-avisos">' + faltan.map(function (c) { return '<li><button type="button" data-cliente="' + CLIENTES.indexOf(c) + '"><b>' + esc(c.nombre) + '</b><span>' + c.falta + '. ' + c.pauta + ' pide ' + esc(c.suele) + '.</span></button></li>'; }).join('') + '</ul>' : '<p class="p-nada">Has escrito a todos.</p>') + '</section></div>' +
      (nuevos ? '' : '<div class="p-pie"><button type="button" class="boton boton--principal" data-vista="almacen">Ver la hoja de almacén</button></div>') +
      (hechos.length ? '<p class="p-guardado"><span>Lo que haces se guarda solo en este navegador.</span><button type="button" class="enlace-p" data-cero>Empezar de nuevo</button></p>' : '');
  }

  function opciones(lista, elegida) { return lista.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === elegida ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function unidades(pr, u) { return opciones(pr.unidades.map(function (x) { return [x, PLURAL[x].charAt(0).toUpperCase() + PLURAL[x].slice(1)]; }), u); }
  // Cambiar una línea o añadir otra
  function editor(l, k) {
    var pr = l ? l.producto : PRODUCTOS[0];
    return '<div class="p-editor" role="group" aria-label="' + (l ? 'Cambiar ' + esc(pr.corto) : 'Añadir un producto') + '"><label>Producto<select class="sel" data-ed="prod">' + opciones(PRODUCTOS.map(function (x) { return [x.codigo, x.codigo + ' · ' + x.nombre]; }), pr.codigo) + '</select></label>' +
      '<label>Cantidad<input class="p-num" type="number" min="1" max="9999" step="1" inputmode="numeric" data-ed="num" value="' + (l ? l.cantidad : 1) + '"></label><label>Unidad<select class="sel" data-ed="uni">' + unidades(pr, l ? l.unidad : '') + '</select></label>' +
      '<p class="error" role="alert"></p><div><button type="button" class="boton boton--principal boton--chico" data-guarda="' + k + '">' + (l ? 'Guardar' : 'Añadir') + '</button><button type="button" class="boton boton--borde boton--chico" data-cierra="' + k + '">Cancelar</button>' + (l ? '<button type="button" class="enlace-p" data-fuera="' + k + '">Quitar del pedido</button>' : '') + '</div></div>';
  }
  function linea(p, l, k) {
    if (editando === k && p.estado === 'nuevo' && l.producto) return '<li class="p-linea">' + editor(l, k) + '</li>';
    var a = p.estado === 'nuevo' ? aviso(p, l) : null, pr = l.producto;
    var h = '<li class="p-linea' + (a ? ' p-linea--mira' : '') + '"><span class="p-cod">' + (pr ? esc(pr.codigo) : '—') + '</span><span class="p-prod"><b>' + (pr ? esc(pr.nombre) : 'No está en el catálogo') + '</b><small>«' + esc(l.original) + '»</small>' + (pr && enOferta(l) ? '<small class="p-oferta">Oferta aplicada: ' + enOferta(l).dto + ' % menos desde ' + enOferta(l).desde + ' cajas</small>' : '') + (pr && !a ? '<details class="p-porque"><summary>¿Por qué?</summary><p>' + esc(porque(p, l)) + '</p></details>' : '') + '</span><span class="p-cant">' + cant(l.cantidad, l.unidad) + (pr ? '<small>' + euros(dos(precio(p, l) * l.cantidad)) + '</small>' : '') + (pr && p.estado === 'nuevo' ? '<button type="button" class="enlace-p p-cambia" data-edita="' + k + '" aria-label="Cambiar ' + esc(pr.corto) + '">Cambiar</button>' : '') + '</span>';
    if (a) h += '<div class="p-duda"><p>' + esc(a.texto) + '</p><div>' + botones(p, l, k, a) + '</div></div>';
    return h + '</li>';
  }
  // Los botones para resolver un aviso. Los usan el pedido completo y el repaso
  function botones(p, l, k, a) {
    var h = '', pr = l.producto;
      if (a.tipo === 'duda') {
        var sug = l.opciones, resto = PRODUCTOS.filter(function (x) { return sug.indexOf(x) < 0; });
        var op = function (x) { return '<option value="' + x.codigo + '"' + (x === pr ? ' selected' : '') + '>' + x.codigo + ' · ' + esc(x.nombre) + '</option>'; };
        if (!pr || l.dudas.some(function (d) { return d.tipo === 'producto'; })) h += '<select class="sel" data-sel="' + k + '" aria-label="Producto para «' + esc(l.original) + '»">' + (pr ? '' : '<option value="">Elige un producto</option>') + sug.concat(resto).map(op).join('') + '</select>';
        if (sinCantidad(l)) h += '<input class="p-num" type="number" min="1" max="9999" step="1" inputmode="numeric" value="1" data-num="' + k + '" aria-label="Cantidad de «' + esc(l.original) + '»">';
        h += '<button type="button" class="boton boton--principal boton--chico" data-ok="' + k + '">Confirmar</button>' + (pr ? '' : '<button type="button" class="boton boton--borde boton--chico" data-fuera="' + k + '">Quitar</button>');
      } else if (a.tipo === 'raro') {
        h += '<button type="button" class="boton boton--principal boton--chico" data-pon="' + k + '" data-n="' + a.suele + '">Poner ' + num(a.suele) + '</button><button type="button" class="boton boton--borde boton--chico" data-deja="' + k + '">Dejar ' + num(l.cantidad) + '</button>';
      } else if (a.tipo === 'precio') {
        h += '<button type="button" class="boton boton--principal boton--chico" data-tarifa="' + k + '">Cobrar ' + euros(a.es) + '</button><button type="button" class="boton boton--borde boton--chico" data-respeta="' + k + '" data-n="' + a.dice + '">Respetar ' + euros(a.dice) + '</button>';
      } else {
        if (a.otra) h += '<button type="button" class="boton boton--principal boton--chico" data-cambia="' + k + '" data-c="' + a.otra.codigo + '">Cambiar por ' + esc(a.otra.corto) + '</button>';
        h += a.hay ? '<button type="button" class="boton boton--borde boton--chico" data-pon="' + k + '" data-n="' + a.hay + '">Servir ' + a.hay + '</button>' : '<button type="button" class="boton boton--borde boton--chico" data-fuera="' + k + '">Quitar</button>';
      }
    return h;
  }

  /* ----- Repaso: una pregunta cada vez ----- */
  // El siguiente pedido por revisar. Los que dejas para luego van al final
  function turno() {
    return PEDIDOS.filter(function (p) { return p.estado === 'nuevo'; }).sort(function (a, b) { return (a.luego || 0) - (b.luego || 0) || PEDIDOS.indexOf(a) - PEDIDOS.indexOf(b); })[0];
  }
  function grande(datos, texto, extra, borde) { return '<button type="button" class="p-opcion' + (borde ? '' : ' p-opcion--uno') + '" ' + datos + '><b>' + esc(texto) + '</b>' + (extra ? '<span>' + esc(extra) + '</span>' : '') + '</button>'; }
  function pregunta(p) {
    if (p.repite !== undefined && !p.okRepite) return { t: '¿Es el mismo pedido dos veces?', x: 'Es igual que el que mandó por ' + PEDIDOS[p.repite].canal + ' a las ' + PEDIDOS[p.repite].hora + '.',
      b: grande('data-descarta', 'Sí, descarta este') + grande('data-norepe', 'No, son dos pedidos', '', 1) };
    if (hayDeuda(p)) return { t: '¿Se lo sirves aunque te deba dinero?', x: debe(p.cliente),
      b: grande('data-espera', 'Déjalo en espera', 'No sale hasta que pague') + grande('data-sirve', 'Sí, sírvelo', '', 1) };
    if (!p.lineas.length) return { t: 'Este pedido se ha quedado vacío', x: 'Has quitado todas las líneas.', b: grande('data-descarta', 'Descartar el pedido') };
    for (var k = 0; k < p.lineas.length; k++) {
      var l = p.lineas[k], a = aviso(p, l), n;
      if (!a) continue;
      n = l.producto ? l.producto.corto : '';
      if (a.tipo === 'raro') return { l: l, t: '¿' + cant(l.cantidad, l.unidad) + ' de ' + n + '?', x: 'Suele pedir ' + num(a.suele) + '. Puede ser un error al escribir o al hablar.',
        b: grande('data-pon="' + k + '" data-n="' + a.suele + '"', 'Pon ' + num(a.suele), 'Lo de siempre') + grande('data-deja="' + k + '"', 'Deja ' + num(l.cantidad), 'Esta vez quiere más', 1) };
      if (a.tipo === 'stock') return { l: l, t: 'No hay bastante ' + n + '. ¿Qué hago?', x: a.texto,
        b: (a.otra ? grande('data-cambia="' + k + '" data-c="' + a.otra.codigo + '"', 'Cambia por ' + a.otra.corto, 'De este sí hay') : '') + (a.hay ? grande('data-pon="' + k + '" data-n="' + a.hay + '"', 'Sirve ' + cant(a.hay, 'caja'), 'Lo que queda', 1) : grande('data-fuera="' + k + '"', 'Quítalo del pedido', '', 1)) };
      if (a.tipo === 'precio') return { l: l, t: '¿A qué precio le cobras el ' + n + '?', x: a.texto,
        b: grande('data-tarifa="' + k + '"', euros(a.es), 'Su tarifa de hoy') + grande('data-respeta="' + k + '" data-n="' + a.dice + '"', euros(a.dice), 'El que recuerda', 1) };
      var deProducto = l.dudas.some(function (d) { return d.tipo === 'producto'; });
      if (l.producto && deProducto && l.opciones.length > 1 && !sinCantidad(l)) return { l: l, t: '¿Qué ' + (comoLoLlama(l) ? 'es «' + comoLoLlama(l) + '»' : 'producto es') + '?', x: a.texto.replace(/^«[^»]+»: ¿[^?]+\? ?/, ''),
        b: l.opciones.map(function (o, i) { return grande('data-elige="' + k + '" data-c="' + o.codigo + '"', o.corto, o.codigo + ' · ' + o.nombre, i); }).join(''), otro: 1 };
      return { l: l, t: l.producto ? (sinCantidad(l) ? '¿Cuántas quiere?' : '¿Está bien así?') : 'Esto no lo encuentro. ¿Qué es?', x: a.texto + (l.producto ? ' Quedaría en ' + cant(l.cantidad, l.unidad) + ' de ' + n + '.' : ''), form: botones(p, l, k, a) };
    }
    var o = olvidos(p)[0];
    if (o) return { t: '¿Se le ha olvidado ' + prod(o).corto + '?', x: 'Siempre pide ' + cant(p.habitual[o], 'caja') + ' y hoy no.',
      b: grande('data-suma="' + o + '"', 'Añade ' + cant(p.habitual[o], 'caja')) + grande('data-nosuma', 'No hace falta', '', 1) };
    return { t: 'Este pedido está listo. ¿Lo apruebas?', listo: 1, b: grande('data-aprueba', 'Aprobar pedido', euros(total(p)) + ' sin IVA') };
  }
  // El mensaje original, con la parte de la que se habla subrayada
  function original(p, l) {
    var t = p.texto.normalize('NFC'), con = l && l.fin > l.ini && t.slice(l.ini, l.fin).trim();
    function limpia(s) { return esc(s.replace(/\t/g, '   ')); }
    return (con ? limpia(t.slice(0, l.ini)) + '<mark>' + limpia(t.slice(l.ini, l.fin)) + '</mark>' + limpia(t.slice(l.fin)) : limpia(t)) + (p.nota ? '\n\n' + esc(p.nota) : '');
  }
  function vRepaso() {
    var p = turno(), n = PEDIDOS.length, van = n - de('nuevo').length;
    if (!p) return vFin();
    abierto = PEDIDOS.indexOf(p);
    var q = pregunta(p);
    return '<div class="p-repaso"><div class="p-paso"><span>Pedido ' + (van + 1) + ' de ' + n + '</span><button type="button" class="enlace-p" data-vista="hoy">Salir</button></div><progress max="' + n + '" value="' + van + '" aria-label="Pedidos terminados">' + van + '</progress>' +
      '<article class="p-pregunta"><p class="p-quien"><b>' + esc(p.cliente) + '</b> · ' + p.canal + ' · ' + p.hora + '</p><h1 tabindex="-1">' + esc(q.t) + '</h1>' + (q.x ? '<p class="p-sub">' + esc(q.x) + '</p>' : '') +
      (q.listo && NOTAS[p.cliente] ? '<p class="p-notita">Nota: ' + esc(NOTAS[p.cliente]) + '</p>' : '') +
      (q.listo ? '<ul class="p-resumen">' + p.lineas.map(function (l) { return '<li><span>' + esc(l.producto.nombre) + '</span><b>' + cant(l.cantidad, l.unidad) + '</b></li>'; }).join('') + '</ul>' :
        '<figure class="p-dice"><figcaption>' + (ORIGEN[p.canal] || 'Lo que ha escrito') + '</figcaption><pre tabindex="0">' + original(p, q.l) + '</pre></figure>') +
      (q.form ? '<div class="p-form">' + q.form + '</div>' : '<div class="p-opciones">' + q.b + '</div>') + '<p class="error" role="alert"></p>' +
      '<div class="p-mas">' + (q.otro ? '<button type="button" class="enlace-p" data-abrir="' + abierto + '">Es otro producto</button>' : '<button type="button" class="enlace-p" data-abrir="' + abierto + '">Ver el pedido completo</button>') +
        (de('nuevo').length > 1 ? '<button type="button" class="enlace-p" data-luego>Dejar para luego</button>' : '') + (window.speechSynthesis ? '<button type="button" class="enlace-p" data-escucha>Escuchar</button>' : '') + '</div></article></div>';
  }
  function vFin() {
    var ok = de('aprobado').length, es = de('espera').length, no = de('descartado').length;
    return '<div class="p-repaso"><article class="p-pregunta p-fin"><h1 tabindex="-1">Ya está todo</h1><p class="p-sub">Has terminado los pedidos de hoy.</p><ul class="p-resumen"><li><span>Listos para tu programa</span><b>' + ok + '</b></li>' + (es ? '<li><span>En espera de cobro</span><b>' + es + '</b></li>' : '') + (no ? '<li><span>Descartados</span><b>' + no + '</b></li>' : '') + (aprendido.length ? '<li><span>Cosas que no te volveré a preguntar</span><b>' + aprendido.length + '</b></li>' : '') + '</ul>' +
      '<div class="p-opciones">' + (ok ? grande('data-csv="todos"', 'Descargar para tu programa') : '') + grande('data-vista="almacen"', 'Ver la hoja de almacén', '', ok) + '</div><div class="p-mas"><button type="button" class="enlace-p" data-vista="registro">Repasar lo que has hecho</button></div></article></div>';
  }
  function vRegistro() {
    return pestanas(P_HOY) + '<h1 tabindex="-1">Registro</h1><p class="p-sub">Lo que has decidido en los pedidos y los cobros, y lo que he aprendido de ti.</p><div class="p-dos"><section class="p-caja"><h2>Lo que has decidido</h2>' +
      (hechos.length ? '<ol class="p-registro">' + hechos.slice().reverse().map(function (h, i) { return '<li><time>' + h.hora + '</time><span><b>' + esc(h.quien) + '</b>' + esc(h.texto) + '</span>' + (i || !h.antes ? '' : '<button type="button" class="enlace-p" data-deshaz>Deshacer</button>') + '</li>'; }).join('') + '</ol>' : '<p class="p-nada">Aún nada. Cada decisión se apunta con su hora.</p>') + '</section>' +
      '<section class="p-caja"><h2>Lo que he aprendido de ti</h2>' + (aprendido.length ? '<ul class="p-registro">' + aprendido.map(sabe).join('') + '</ul>' : '<p class="p-nada">Cuando aclares cómo llama un cliente a un producto, lo recordaré y no te lo volveré a preguntar.</p>') + '</section></div>';
  }
  function sabe(a, i) { return '<li><span><b>' + esc(a.cliente) + '</b>«' + esc(a.dice) + '» es ' + esc(prod(a.codigo).corto) + '</span><button type="button" class="enlace-p" data-olvida="' + i + '">Olvidar</button></li>'; }

  /* ----- Añadir un pedido a mano ----- */
  function vNuevo() {
    return '<h1 tabindex="-1">Añadir un pedido</h1><p class="p-sub">Escríbelo como te lo digan, o pega un mensaje. Yo busco los productos.</p><section class="p-caja p-nuevo">' +
      '<label for="p-cli">Cliente</label><select class="sel" id="p-cli">' + CLIENTES.map(function (c, i) { return '<option' + (i === cliente ? ' selected' : '') + '>' + esc(c.nombre) + '</option>'; }).join('') + '<option>Cliente nuevo</option></select>' +
      '<div data-nombre hidden><label for="p-nom">Nombre del cliente nuevo</label><input class="p-texto" id="p-nom" type="text" maxlength="60" autocomplete="off"></div>' +
      '<label for="p-txt">Pedido</label><textarea id="p-txt" rows="5" aria-describedby="p-pista" placeholder="Ponme 3 cajas de crianza y 2 de verdejo"></textarea><p id="p-pista">El catálogo de la demo es de vinos y bebidas: crianza, ribera, verdejo, cava, vermut, agua, cerveza. En el móvil puedes dictarlo con el micrófono del teclado.</p><p class="error" role="alert"></p>' +
      '<div class="p-pie"><button type="button" class="boton boton--principal" data-nuevo>Preparar el pedido</button><input class="solo-lector" type="file" id="p-arch" accept=".txt,.csv,.tsv"><label class="boton boton--borde" for="p-arch">Abrir un archivo</label></div><p>Vale un archivo de texto o una hoja guardada como CSV. No sale de tu navegador.</p></section>';
  }

  function vPedidos() {
    var p = PEDIDOS[abierto], rep = p.repite !== undefined && !p.okRepite && p.estado === 'nuevo';
    return '<h1 class="solo-lector" tabindex="-1">Pedidos</h1><div class="p-correo"><div><button type="button" class="boton boton--borde p-anade" data-vista="nuevo">Añadir un pedido</button><ul class="p-lista" aria-label="Pedidos de hoy">' + PEDIDOS.map(function (x, i) {
      return '<li><button type="button" data-abrir="' + i + '"' + (i === abierto ? ' aria-current="true"' : '') + '><b>' + esc(x.cliente) + '</b><time>' + x.hora + '</time><span>' + x.canal + '</span>' + chapa(x) + '</button></li>';
    }).join('') + '</ul></div>' +
    '<article class="p-pedido"><header><div><h2 tabindex="-1">' + esc(p.cliente) + '</h2><p>' + p.canal + ' · ' + p.hora + (DESCUENTO[p.cliente] ? ' · Su tarifa: ' + DESCUENTO[p.cliente] + ' % menos' : '') + '</p>' + (NOTAS[p.cliente] ? '<p class="p-notita">Nota: ' + esc(NOTAS[p.cliente]) + '</p>' : '') + '</div>' + chapa(p) + '</header>' +
      '<details class="p-original"' + (p.estado === 'nuevo' && window.innerWidth > 900 ? ' open' : '') + '><summary>' + (ORIGEN[p.canal] || 'Lo que ha escrito') + '</summary><pre tabindex="0">' + esc(p.texto.replace(/\t/g, '   ') + (p.nota ? '\n\n' + p.nota : '')) + '</pre></details>' +
      (rep ? '<div class="p-duda p-duda--sola"><p>Es igual que el pedido que mandó por ' + PEDIDOS[p.repite].canal + ' a las ' + PEDIDOS[p.repite].hora + '. Parece repetido.</p><div><button type="button" class="boton boton--principal boton--chico" data-descarta>Descartar este</button><button type="button" class="boton boton--borde boton--chico" data-norepe>Son dos pedidos</button></div></div>' : '') +
      (hayDeuda(p) ? '<div class="p-duda p-duda--sola"><p>' + debe(p.cliente) + ' ¿Lo sirves?</p><div><button type="button" class="boton boton--principal boton--chico" data-espera>Dejar en espera</button><button type="button" class="boton boton--borde boton--chico" data-sirve>Servir igualmente</button><button type="button" class="enlace-p" data-deudor="' + esc(p.cliente) + '">Ver facturas</button></div></div>' : '') +
      '<ul class="p-lineas">' + p.lineas.map(function (l, k) { return linea(p, l, k); }).join('') + '</ul>' + (p.estado !== 'nuevo' ? '' : '<div class="p-otro">' + (editando === 'mas' ? editor(null, 'mas') : '<button type="button" class="enlace-p" data-edita="mas">Añadir un producto</button>') + '</div>') + '<p class="p-total"><span>Total sin IVA</span><b>' + euros(total(p)) + '</b></p>' +
      olvidos(p).map(function (c) { return '<div class="p-duda p-duda--idea"><p>Siempre pide ' + cant(p.habitual[c], 'caja') + ' de ' + esc(prod(c).corto) + ' y hoy no. Quizá se le ha olvidado.</p><div><button type="button" class="boton boton--borde boton--chico" data-suma="' + c + '">Añadir</button><button type="button" class="boton boton--borde boton--chico" data-nosuma>No hace falta</button></div></div>'; }).join('') +
      (p.estado === 'descartado' ? '' : '<section class="p-resp"><label for="p-resp">Respuesta para el cliente</label><textarea id="p-resp" rows="8">' + esc(respuesta(p)) + '</textarea>' + enviar('p-resp') + '<p>Se abre con el texto escrito. Lo lees, lo cambias si quieres y le das a enviar.</p></section>') +
      '<footer>' + deshacer() + (p.estado === 'nuevo' ? (p.lineas.length ? '<button type="button" class="boton boton--principal" data-aprueba>Aprobar pedido</button>' : '<button type="button" class="boton boton--principal" data-descarta>Descartar pedido</button>') + '<p class="error" role="alert"></p>' :
        (p.estado === 'aprobado' ? '<button type="button" class="boton boton--borde" data-csv>Descargar para tu programa</button>' : '<button type="button" class="boton boton--borde" data-recupera>' + (p.estado === 'espera' ? 'Volver a revisarlo' : 'Recuperar') + '</button>') +
        (de('nuevo').length ? '<button type="button" class="boton boton--principal" data-siguiente>Siguiente pedido</button>' : '<button type="button" class="boton boton--principal" data-vista="almacen">Ver la hoja de almacén</button>')) + '</footer>' +
      '</article></div>';
  }

  function cambio(m) { return redondo(Math.abs(m[0] - m[1])) + (m[0] < m[1] ? ' menos' : ' más'); }
  function vClientes() {
    var c = CLIENTES[cliente], debeHoy = falta(c), msg = debeHoy ? 'Hola, ¿qué tal? Estoy cerrando el reparto de esta semana y no he visto tu pedido. ¿Te mando lo de siempre? ' + c.suele + '.\n\nUn saludo.' : '';
    return '<h1 tabindex="-1">Clientes</h1><p class="p-sub">Cada cuánto pide cada uno y quién se ha saltado su día.</p><div class="p-dos p-dos--ancha"><ul class="p-lista p-lista--cli" aria-label="Clientes">' + CLIENTES.map(function (x, i) {
      return '<li><button type="button" data-cliente="' + i + '"' + (i === cliente ? ' aria-current="true"' : '') + '><b>' + esc(x.nombre) + '</b><time>' + (x.falta && !falta(x) ? 'Hoy' : x.ultimo) + '</time><span>' + x.pauta + '</span>' + (falta(x) ? '<span class="estado estado--' + (x.avisado ? 'gris">Avisado' : 'revisar">Sin pedir') + '</span>' : '<span class="estado estado--seguro">Al día</span>') + '</button></li>';
    }).join('') + '</ul><section class="p-caja"><h2 tabindex="-1">' + esc(c.nombre) + '</h2><dl class="p-ficha"><div><dt>Pide</dt><dd>' + c.pauta + '</dd></div><div><dt>Último pedido</dt><dd>' + (c.falta && !debeHoy ? 'Hoy' : c.ultimo) + '</dd></div><div><dt>Tarifa</dt><dd>' + (DESCUENTO[c.nombre] ? DESCUENTO[c.nombre] + ' % menos' : 'Normal') + '</dd></div>' + (MES[c.nombre] ? '<div><dt>El mes pasado</dt><dd>' + redondo(MES[c.nombre][0]) + ', ' + cambio(MES[c.nombre]) + ' que el anterior</dd></div>' : '') + (c.suele ? '<div><dt>Lo de siempre</dt><dd>' + esc(c.suele) + '</dd></div>' : '') + (OFRECE[c.nombre] ? '<div><dt>Puedes ofrecerle</dt><dd>' + esc(prod(OFRECE[c.nombre]).corto) + '. Lo piden clientes parecidos y este no.</dd></div>' : '') + aprendido.filter(function (a) { return a.cliente === c.nombre; }).map(function (a) { return '<div><dt>Cómo lo llama</dt><dd>«' + esc(a.dice) + '» es ' + esc(prod(a.codigo).corto) + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="p-resp"><label for="p-nota">Nota fija</label><textarea id="p-nota" rows="2" placeholder="Horario, por dónde se descarga, a quién llamar…">' + esc(NOTAS[c.nombre] || '') + '</textarea><p>Sale en sus pedidos y en el mensaje del repartidor.</p></div>' +
      (debeHoy ? '<div class="p-resp"><label for="p-msg">' + c.falta + '. Mensaje preparado:</label><textarea id="p-msg" rows="6">' + esc(msg) + '</textarea>' + enviar('p-msg') + '<p><button type="button" class="boton boton--borde boton--chico" data-siempre>Preparar lo de siempre</button></p></div>' : '<p class="p-nada">Va al día. No hace falta que hagas nada.</p>') + '</section></div>';
  }

  function vCobros() {
    var nombres = [];
    facturas().sort(function (a, b) { return b.dias - a.dias; }).forEach(function (f) { if (nombres.indexOf(f.cliente) < 0) nombres.push(f.cliente); });
    if (!nombres.length) return '<h1 tabindex="-1">Cobros</h1><p class="p-sub">Quién te debe y desde cuándo.</p><div class="p-vacio"><p>Todo cobrado.</p></div>';
    if (nombres.indexOf(deudor) < 0) deudor = nombres[0];
    var v = vencidas(deudor), t = suma(vencidas());
    return '<h1 tabindex="-1">Cobros</h1><p class="p-sub">' + (t ? 'Tienes ' + euros(t) + ' vencidos' : 'No tienes nada vencido') + ' y ' + euros(suma(facturas()) - t) + ' que aún no tocan.</p>' +
      '<div class="p-dos p-dos--ancha"><ul class="p-lista" aria-label="Clientes con facturas">' + nombres.map(function (c) {
        var x = vencidas(c), todas = facturas(c);
        return '<li><button type="button" data-deudor="' + esc(c) + '"' + (c === deudor ? ' aria-current="true"' : '') + '><b>' + esc(c) + '</b><strong class="p-cant">' + euros(suma(x.length ? x : todas)) + '</strong><span>' + (x.length ? 'Desde hace ' + x[0].dias + ' días' : 'Vence en ' + -todas[0].dias + ' días') + '</span>' +
          (x.length ? '<span class="estado estado--' + (x[0].dias > 30 ? 'no">Más de un mes' : 'revisar">Vencida') + '</span>' : '<span class="estado estado--seguro">Al día</span>') + '</button></li>';
      }).join('') + '</ul><section class="p-caja"><h2 tabindex="-1">' + esc(deudor) + '</h2><ul class="p-facturas">' + facturas(deudor).map(function (f) {
        return '<li><span><b>' + f.numero + '</b><small>' + (f.dias > 0 ? 'Venció hace ' + f.dias + ' días' : 'Vence en ' + -f.dias + ' días') + '</small></span><span class="p-cant">' + euros(f.importe) + '</span><button type="button" class="boton boton--borde boton--chico" data-cobrada="' + f.numero + '" aria-label="Marcar ' + f.numero + ' como cobrada">Cobrada</button></li>';
      }).join('') + '</ul>' +
      (v.length ? '<div class="p-resp"><label for="p-cobro">Recordatorio preparado</label><textarea id="p-cobro" rows="9">' + esc(recordatorio(deudor)) + '</textarea>' + enviar('p-cobro') + '<p>' + (RECORDADO[deudor] ? 'Último aviso: hoy.' : 'Se abre con el texto escrito y tú le das a enviar.') + '</p></div>' : '<p class="p-nada">Todavía no ha vencido. No hace falta que hagas nada.</p>') + '</section></div>';
  }

  function vMes() {
    var nom = Object.keys(MES), t = [0, 0];
    nom.forEach(function (n) { t[0] += MES[n][0]; t[1] += MES[n][1]; });
    nom.sort(function (a, b) { return (MES[a][0] - MES[a][1]) - (MES[b][0] - MES[b][1]); });
    var ps = Object.keys(MES_PRODUCTOS).sort(function (a, b) { return MES_PRODUCTOS[b] - MES_PRODUCTOS[a]; }), mayor = MES_PRODUCTOS[ps[0]], resto = t[0] - ps.reduce(function (n, c) { return n + MES_PRODUCTOS[c]; }, 0);
    var baja = nom.filter(function (n) { return MES[n][0] < MES[n][1] * 0.9; });
    function fila(n) { return '<li><button type="button" data-cliente="' + CLIENTES.findIndex(function (c) { return c.nombre === n; }) + '"><b>' + esc(n) + '</b><strong class="p-cant">' + redondo(MES[n][0]) + '</strong><span>' + cambio(MES[n]) + '</span>' + (baja.indexOf(n) >= 0 ? '<span class="estado estado--revisar">Va a menos</span>' : '') + '</button></li>'; }
    return pestanas(P_HOY) + '<h1 tabindex="-1">El mes pasado</h1><p class="p-sub">Vendiste ' + redondo(t[0]) + ', ' + cambio(t) + ' que el mes anterior. ' + (baja.length === 1 ? 'La bajada viene de ' + baja[0] : 'La bajada viene de ' + baja.join(' y ')) + '.</p>' +
      '<div class="p-dos p-dos--ancha"><section class="p-caja"><h2>Lo que más se vende</h2><ul class="p-barras">' + ps.map(function (c) {
        return '<li><span>' + esc(prod(c).corto) + ' <small>Margen del ' + margen(c, PRECIOS[c]) + ' %</small></span><b>' + redondo(MES_PRODUCTOS[c]) + '</b><i style="--v:' + Math.round(MES_PRODUCTOS[c] / mayor * 100) + '%"></i></li>';
      }).join('') + '</ul><p class="p-nada">El resto del catálogo suma ' + redondo(resto) + '.</p></section>' +
      '<section><h2 class="solo-lector">Clientes, de los que más bajan a los que más suben</h2><ul class="p-lista">' + nom.map(fila).join('') + '</ul></section></div>';
  }

  // Botones para mandar un mensaje ya escrito. Se abre WhatsApp o el correo y lo envías tú.
  // En la demo los clientes son inventados y no tienen teléfono: WhatsApp te deja elegir el contacto
  function enviar(id, extra) {
    return '<p class="p-enviar"><button type="button" class="boton boton--principal boton--chico" data-manda="wa" data-id="' + id + '">Enviar por WhatsApp</button><button type="button" class="boton boton--borde boton--chico" data-manda="mail" data-id="' + id + '">Enviar por correo</button><button type="button" class="enlace-p" data-copia="' + id + '">Copiar</button>' + (extra || '') + '</p>';
  }
  function manda(por, texto) {
    var t = encodeURIComponent(texto);
    if (por === 'wa') window.open('https://wa.me/?text=' + t, '_blank', 'noopener'); else location.href = 'mailto:?subject=' + encodeURIComponent('Mensaje de tu distribuidora') + '&body=' + t.replace(/%0A/g, '%0D%0A');
  }
  // Varios pedidos del mismo cliente en la misma ruta son una sola parada
  function enParadas(ps) {
    var r = [];
    ps.forEach(function (p) {
      var i = PEDIDOS.indexOf(p), x = r.filter(function (y) { return y.cliente === p.cliente; })[0];
      if (!x) { r.push(Object.assign({}, p, { lineas: p.lineas.slice(), ids: [i] })); return; }
      x.ids.push(i); x.lineas = x.lineas.concat(p.lineas); x.entregado = x.entregado && p.entregado; x.incidencia = x.incidencia || p.incidencia;
    });
    return r;
  }
  function vRutas() {
    var ok = de('aprobado'), espera = de('espera').length;
    if (!ok.length) return pestanas(P_ALM) + '<h1 tabindex="-1">Expediciones</h1><p class="p-sub">Los pedidos aprobados se reparten solos por zona y día.</p><div class="p-vacio"><p>Aún no has aprobado ninguno.</p><button type="button" class="boton boton--principal" data-siguiente>Revisar pedidos</button></div>';
    function lleva(i) { return enParadas(ok.filter(function (p) { return p.ruta === i; })).length; }
    if (!RUTAS[zonaVe]) zonaVe = Math.max(0, RUTAS.findIndex(function (r, i) { return lleva(i); }));
    return pestanas(P_ALM) + '<h1 tabindex="-1">Expediciones</h1><p class="p-sub">' + varios(ok.length, 'pedido repartido', 'pedidos repartidos') + ' por zona y día.' + (espera ? ' ' + varios(espera, 'pedido', 'pedidos') + ' en espera de cobro no ' + (espera === 1 ? 'sale.' : 'salen.') : '') + '</p><div class="l-zonas" role="group" aria-label="Zona">' + RUTAS.map(function (r, i) { return '<button type="button" data-verzona="' + i + '" aria-pressed="' + (i === zonaVe) + '">' + esc(r) + ' <i>' + lleva(i) + '</i></button>'; }).join('') + '</div><div class="p-rutas">' + RUTAS.map(function (r, i) {
      var r1 = Logistica.ruta(NAVE, enParadas(ok.filter(function (p) { return p.ruta === i; })).map(function (p) { var x = SITIO[p.cliente] || [null, null, '', '']; return { p: p, lat: x[0], lon: x[1], desde: Logistica.minutos(x[2]), hasta: Logistica.minutos(x[3]), bultos: bultos(p) }; }), Logistica.minutos(SALE));
      var ps = r1.paradas.map(function (x) { return x.p; }), n = ps.reduce(function (s, p) { return s + bultos(p); }, 0), tarde = r1.paradas.filter(function (x) { return x.tarde; });
      return '<section class="p-caja' + (i === zonaVe ? '' : ' l-oculta') + '"><div class="l-resumen"><h2>' + esc(r) + '</h2><p class="p-nada">' + (ps.length ? varios(ps.length, 'parada', 'paradas') + ', ' + cant(n, 'caja') + (r1.calculada ? '. Unos ' + Math.round(r1.km) + ' km, vuelta sobre las ' + aprox(r1.vuelve) + '.' : '') : 'Sin paradas') + '</p>' +
        (n > CABEN ? '<p class="p-duda">No cabe todo: en la furgoneta entran ' + CABEN + ' cajas. Pasa un cliente a otra ruta.</p>' : '') +
        (tarde.length ? '<p class="p-duda">' + tarde.map(function (x) { return esc(x.p.cliente) + ': llegas ' + Math.ceil(x.tarde) + ' min tarde.'; }).join(' ') + (r1.antes ? ' Saliendo a las ' + Logistica.hora(r1.antes) + ' llegas a todos.' : '') + '</p>' : '') + (r1.luego ? '<p class="p-nada">Puedes salir a las ' + Logistica.hora(r1.luego) + ' y llegas igual: el primero aún no recibe.</p>' : '') + (r1.calculada ? Logistica.plano(NAVE, r1.paradas) : '') +
        (r1.maps.length ? '<p class="p-pie"><a class="boton boton--borde boton--chico" href="' + esc(r1.maps[0]) + '" target="_blank" rel="noopener">Abrir en Google Maps</a></p>' : '') + (ps.length > 1 ? '<details class="p-porque l-carga"><summary>Hoja de carga (LIFO)</summary><p class="p-nada">Lo último que entregas va primero, al fondo. Lo que pesa, abajo.</p><ol>' + ps.slice().reverse().map(function (p, k) { return '<li><b>' + (k + 1) + '. ' + esc(p.cliente) + '</b><span>' + cant(bultos(p), 'caja') + (k === 0 ? ', al fondo' : k === ps.length - 1 ? ', junto a la puerta' : '') + '</span></li>'; }).join('') + '</ol></details>' : '') +
        (ps.length ? '<details class="p-porque p-chofer"><summary>Mensaje para el repartidor</summary><div class="p-resp"><textarea id="p-ruta-' + i + '" rows="8" aria-label="Mensaje para el repartidor, ' + esc(r) + '">' + esc(paraRepartir(r, ps, r1)) + '</textarea>' + enviar('p-ruta-' + i) + '</div></details>' : '') + '<details class="p-porque"><summary>Renombrar zona</summary><label class="l-campo">Ponle el que quieras<input data-zona="' + i + '" value="' + esc(r) + '" maxlength="40"></label></details>' + '</div><ol>' + r1.paradas.map(function (x, orden) {
          var p = x.p, h = SITIO[p.cliente], llega = x.llega === undefined ? '' : aprox(x.llega + x.espera);
          return '<li' + (p.entregado ? ' class="l-hecho"' : '') + '><b>' + (orden + 1) + '. ' + esc(p.cliente) + '</b><span>' + (llega ? '<time>' + llega + '</time> · ' : '') + cant(x.bultos, 'caja') + ' · ' + euros(total(p)) + (p.ids.length > 1 ? ' · ' + p.ids.length + ' pedidos juntos' : '') + '</span>' + (h && (h[2] || h[3]) ? '<span>Recibe ' + (h[2] && h[3] ? 'de ' + h[2] + ' a ' + h[3] : h[3] ? 'hasta las ' + h[3] : 'desde las ' + h[2]) + (x.espera > 4 && !(r1.luego && !orden) ? '. Esperas ' + Math.round(x.espera) + ' min' : '') + '</span>' : '') + (p.entregado ? '<p class="l-estado' + (p.incidencia ? ' l-mal' : '') + '"><span>' + (p.incidencia ? 'Entregado con incidencia: ' + esc(p.incidencia) : 'Entregado a las ' + p.entregado) + '</span></p>' : '<p class="l-acciones"><button type="button" class="boton boton--borde boton--chico" data-entregado="' + p.ids + '" aria-label="Entregado: ' + esc(p.cliente) + '">Entregado</button></p>') + '<details class="p-porque l-mas"><summary aria-label="Gestionar ' + esc(p.cliente) + '">Gestionar</summary>' + '<button type="button" class="enlace-p" data-manda="wa" data-texto="Hola, tu pedido ya está preparado y va en el próximo reparto' + (llega ? ', sobre las ' + llega : '') + '. Un saludo." aria-label="Avisar a ' + esc(p.cliente) + ' por WhatsApp">Avisar</button>' + (h ? '<a class="enlace-p" href="' + esc(Logistica.comoLlegar(x)) + '" target="_blank" rel="noopener" aria-label="Cómo llegar a ' + esc(p.cliente) + '">Cómo llegar</a>' : '') + '<select class="sel" data-ruta="' + p.ids + '" aria-label="Ruta de ' + esc(p.cliente) + '">' + RUTAS.map(function (y, j) { return '<option value="' + j + '"' + (j === i ? ' selected' : '') + '>' + esc(y) + '</option>'; }).join('') + '</select>' + (p.entregado ? '' : '<button type="button" class="enlace-p" data-entregado="' + p.ids + '" data-falta="Faltaba una caja" aria-label="Faltaba una caja en ' + esc(p.cliente) + '">Faltaba una caja</button>') + '</details>' + '</li>';
        }).join('') + '</ol></section>';
    }).join('') + '</div><div class="p-pie"><button type="button" class="boton boton--principal" data-imprime>Imprimir hojas de ruta</button></div>';
  }
  // Si un producto sale en dos líneas del pedido, el repartidor lo ve sumado
  function juntas(p) {
    var t = {}, r = [];
    p.lineas.forEach(function (l) { var k = l.producto.codigo + l.unidad; if (!t[k]) r.push(t[k] = { p: l.producto, u: l.unidad, n: 0 }); t[k].n += l.cantidad; });
    return r;
  }
  function aprox(m) { return Logistica.hora(Math.round(m / 5) * 5); } // las horas son aproximadas
  function paraRepartir(r, ps, ruta) {
    return 'Ruta ' + r + (ruta.calculada ? '\nSalida: ' + SALE : '') + '\n' + ps.map(function (p, i) {
      var x = ruta.paradas[i];
      return '\n' + (i + 1) + '. ' + p.cliente + (x.llega === undefined ? '' : '\nSobre las ' + aprox(x.llega + x.espera)) + (NOTAS[p.cliente] ? '\n' + NOTAS[p.cliente] : '') + '\n' + juntas(p).map(function (l) { return '- ' + cant(l.n, l.u) + ' de ' + l.p.corto; }).join('\n');
    }).join('\n');
  }
  // Cajas que ocupa un pedido: las botellas sueltas de cada producto llenan otra caja
  function bultos(p) { return p.lineas.reduce(function (n, l) { return n + Math.ceil(cajas(l)); }, 0); }

  // Recepción: apuntar lo que llega y saber en qué hueco va
  function vRecepcion() {
    return pestanas(P_ALM) + '<h1 tabindex="-1">Recepción</h1><p class="p-sub">Apunta lo que llega y te digo en qué hueco va.</p>' +
      '<section class="p-caja"><h2>Entrada de mercancía</h2>' + (guardado ? '<p class="p-duda" role="status">' + (guardado.hueco ? 'Guarda ' + esc(prod(guardado.codigo).nombre) + ' en <b>' + guardado.hueco + '</b>. ' + (guardado.nuevo ? 'Es su sitio nuevo.' : 'Lo que ya había, delante: que salga antes.') : 'No queda ningún hueco libre.') + '</p>' : '') +
      '<label class="l-campo">Producto<select class="sel" id="p-llega">' + PRODUCTOS.map(function (p) { return '<option value="' + p.codigo + '"' + ((guardado ? guardado.codigo : '4018') === p.codigo ? ' selected' : '') + '>' + esc(p.nombre) + '</option>'; }).join('') + '</select></label><label class="l-campo">Cajas<input id="p-llegan" type="number" min="1" max="999" value="10"></label><label class="l-campo">Fecha de caducidad (si tiene)<input id="p-caduca" type="date"></label><p class="p-pie"><button type="button" class="boton boton--principal" data-llega>Asignar ubicación</button></p></section>';
  }
  // Ubicaciones: lo que más sale, cerca de la salida. Lo que menos, al fondo
  function vSitios() {
    var x = Logistica.almacen(PRODUCTOS.map(function (p) { return { codigo: p.codigo, nombre: p.nombre, veces: VECES[p.codigo] || 0, hueco: HUECO[p.codigo] || '' }; }), PASILLOS, HUECOS), pasillos = [];
    x.huecos.forEach(function (h) { (pasillos[h.pasillo] = pasillos[h.pasillo] || []).push(h); });
    return pestanas(P_ALM) + '<h1 tabindex="-1">Ubicaciones</h1><p class="p-sub">Lo que más rota, cerca del muelle. Calculado con los pedidos de los últimos 90 días.</p>' +
      '<section class="p-caja l-todo"><h2>Plano y análisis ABC</h2><p class="l-leyenda"><span class="l-A">A: alta rotación</span><span class="l-B">B: rotación media</span><span class="l-C">C: baja rotación</span></p><p class="p-nada">El muelle de salida está junto al hueco 1 del pasillo A.</p><div class="l-nave" tabindex="0" role="region" aria-label="Plano del almacén">' + pasillos.map(function (hs, i) {
        return '<div><h3>Pasillo ' + String.fromCharCode(65 + i) + '</h3><ol>' + hs.sort(function (a, b) { return a.hueco < b.hueco ? -1 : 1; }).map(function (h) { var p = x.en[h.hueco]; return '<li class="l-' + (p ? p.clase : 'libre') + '"><b>' + h.hueco + '</b><span>' + (p ? esc(prod(p.codigo).corto || p.nombre) : 'Libre') + '</span></li>'; }).join('') + '</ol></div>';
      }).join('') + '</div></section>' +
      '<section class="p-caja l-todo"><h2>Reubicaciones propuestas</h2>' + (x.cambios.length ? '<p class="p-nada">Con todas, el recorrido de picking baja un ' + x.menos + ' %, según lo que sale cada producto de este ejemplo.</p><ol class="l-cambios">' + x.cambios.map(function (c) { return '<li><span><b>' + esc(c.nombre) + '</b><small>De ' + c.de + ' a ' + c.a + '. Sale en ' + varios(c.veces, 'pedido', 'pedidos') + (c.por ? '. A ' + c.de + ' va ' + esc(c.por.nombre) + ', que sale en ' + c.por.veces : '') + '.</small></span><button type="button" class="boton boton--borde boton--chico" data-ubica="' + c.codigo + '" data-hueco="' + c.a + '" aria-label="Hecho: ' + esc(c.nombre) + ' en ' + c.a + '">Hecho</button></li>'; }).join('') + '</ol>' : '<p class="p-nada">Ninguno. Lo que más sale ya está cerca.</p>') + '</section>';
  }
  function lotes() {
    var ls = LOTES.filter(function (l) { return l.dias <= 30; }).sort(function (a, b) { return a.dias - b.dias; });
    return ls.length ? '<ul class="p-registro">' + ls.map(function (l) { return '<li><span><b>' + esc(prod(l.c).nombre) + '</b><span>' + (l.dias < 0 ? 'Ya ha caducado. No lo sirvas' : l.dias === 0 ? 'Caduca hoy' : 'Caduca en ' + varios(l.dias, 'día', 'días')) + '. Quedan ' + cant(l.n, 'caja') + (l.lote ? ' · Lote ' + l.lote : '') + '. Que salga antes.</span></span></li>'; }).join('') + '</ul>' : '<p class="p-nada">Nada en los próximos 30 días.</p>';
  }
  function llega() {
    var c = $('#p-llega').value, n = Math.max(1, Math.min(999, +$('#p-llegan').value || 1)), nuevo = !HUECO[c];
    if (nuevo) HUECO[c] = Logistica.almacen(PRODUCTOS.map(function (p) { return { codigo: p.codigo, nombre: p.nombre, veces: VECES[p.codigo] || 0, hueco: HUECO[p.codigo] || '' }; }), PASILLOS, HUECOS).sitios[c] || '';
    if (c in STOCK) STOCK[c] += n;
    var f = $('#p-caduca').value, dias = f ? Math.round((Date.parse(f + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5) : null; if (dias !== null) LOTES.push({ c: c, lote: '', dias: dias, n: n });
    guardado = { codigo: c, hueco: HUECO[c], nuevo: nuevo }; pinta('[data-llega]'); voz(HUECO[c] ? 'Guárdalo en ' + HUECO[c] + '.' : 'No queda hueco libre.');
  }
  // Pone un producto en un hueco. Si está ocupado, los dos se cambian el sitio
  function ubica(c, h) { Object.keys(HUECO).forEach(function (k) { if (HUECO[k] === h && k !== c) HUECO[k] = HUECO[c]; }); HUECO[c] = h; guardado = null; pinta('[data-ubica], h1'); voz('Cambiado.'); }

  // Suma lo aprobado, producto a producto
  function hoja() {
    var t = {};
    de('aprobado').forEach(function (p) { p.lineas.forEach(function (l) {
      var k = l.producto.codigo + l.unidad; t[k] = t[k] || { k: k, p: l.producto, u: l.unidad, n: 0, de: {} };
      t[k].n += l.cantidad; t[k].de[p.cliente] = (t[k].de[p.cliente] || 0) + l.cantidad;
    }); });
    // En el orden en que se recorren los pasillos
    return Object.keys(t).sort().map(function (k) { return t[k]; }).sort(function (a, b) { return Logistica.lejos(HUECO[a.p.codigo]) - Logistica.lejos(HUECO[b.p.codigo]); });
  }
  function vAlmacen() {
    var f = hoja(), n = de('aprobado').length;
    if (!f.length) return pestanas(P_ALM) + '<h1 tabindex="-1">Picking</h1><p class="p-sub">Aquí se junta lo que hay que preparar de todos los pedidos aprobados.</p><div class="p-vacio"><p>Aún no has aprobado ninguno.</p><button type="button" class="boton boton--principal" data-siguiente>Revisar pedidos</button></div>';
    return pestanas(P_ALM) + '<h1 tabindex="-1">Picking</h1><p class="p-sub">' + varios(n, 'pedido aprobado', 'pedidos aprobados') + ', todo sumado y en el orden de los pasillos.</p>' +
      '<table class="p-tabla"><thead><tr><th scope="col"><span class="solo-lector">Hecho</span></th><th scope="col">Ubicación y producto</th><th scope="col">Cantidad</th><th scope="col">Clientes</th></tr></thead><tbody>' + f.map(function (x) {
        return '<tr><td><input type="checkbox" data-hecho="' + x.k + '" aria-label="' + esc(x.p.nombre) + ' preparado"' + (preparado[x.k] ? ' checked' : '') + '></td><td><em class="l-hueco">' + (HUECO[x.p.codigo] || '—') + '</em> <b>' + esc(x.p.nombre) + '</b></td><td class="p-cant">' + cant(x.n, x.u) + '</td><td>' + esc(Object.keys(x.de).map(function (c) { return c + ' (' + num(x.de[c]) + ')'; }).join(', ')) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="p-pie"><button type="button" class="boton boton--principal" data-imprime>Imprimir hoja de picking</button><button type="button" class="boton boton--borde" data-vista="rutas">Ver expediciones</button><button type="button" class="boton boton--borde" data-csv="todos">Exportar CSV para el ERP</button></div>';
  }

  // Stock: qué hay que pedir y qué caduca antes
  function vStock() {
    var pocos = Object.keys(STOCK).filter(function (c) { return quedan(c) <= 4; });
    return pestanas(P_ALM) + '<h1 tabindex="-1">Stock</h1><p class="p-sub">Qué reponer y qué tiene que salir antes.</p>' +
      (pocos.length ? '<section class="p-caja"><h2>Propuesta de reposición</h2><p>' + pocos.map(function (c) { var q = Math.floor(quedan(c)); return esc(prod(c).nombre) + ' (' + (q === 1 ? 'queda 1 caja' : q ? 'quedan ' + q + ' cajas' : 'agotado') + ')'; }).join(', ') + '.</p><div class="p-resp"><label for="p-prov">Pedido para tu proveedor</label><textarea id="p-prov" rows="6">Hola, ¿me puedes servir esto?\n' + pocos.map(function (c) { return '- ' + cant(HASTA - Math.floor(quedan(c)), 'caja') + ' de ' + esc(prod(c).nombre); }).join('\n') + '\n\nGracias.</textarea>' + enviar('p-prov') + '<p><span>Repone hasta ' + HASTA + ' cajas. Cámbialo si quieres.</span></p></div></section>' : '<p class="p-nada">Todo por encima del mínimo.</p>') +
      '<section class="p-caja l-todo"><h2>Caducidades (FEFO)</h2><p class="p-nada">FEFO: lo que antes caduca, antes sale.</p>' + lotes() + '</section>';
  }

  /* ----- Ficha de un producto ----- */
  function vProducto() {
    var pr = prod(ficha), hay = Math.floor(quedan(ficha)), otra = prod(ALTERNATIVA[ficha]);
    var ps = PEDIDOS.filter(function (p) { return p.estado !== 'descartado' && p.lineas.some(function (l) { return l.producto === pr; }); });
    function dato(a, b) { return '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>'; }
    return '<h1 tabindex="-1">' + esc(pr.nombre) + '</h1><p class="p-sub">Código ' + pr.codigo + ' · ' + esc(pr.formato) + '</p><div class="p-dos"><section class="p-caja"><h2>En el almacén</h2><dl class="p-ficha">' +
      dato('Queda', ficha in STOCK ? (hay ? cant(hay, 'caja') : 'Nada') + ', descontando lo aprobado' : 'De sobra') +
      dato('Precio', euros(PRECIOS[ficha]) + (pr.unidades.indexOf('botella') >= 0 ? ' la botella' : '') + ', sin IVA') + (COSTES[ficha] ? dato('Margen', margen(ficha, PRECIOS[ficha]) + ' %') : '') +
      (OFERTAS[ficha] ? dato('Oferta', OFERTAS[ficha].dto + ' % menos desde ' + OFERTAS[ficha].desde + ' cajas') : '') + (otra ? dato('Si se acaba', 'Ofrece ' + esc(otra.corto)) : '') + '</dl></section>' +
      '<section class="p-caja"><h2>Quién lo pide hoy</h2>' + (ps.length ? '<ul class="p-avisos">' + ps.map(function (p) {
        return '<li><button type="button" data-abrir="' + PEDIDOS.indexOf(p) + '"><b>' + esc(p.cliente) + '</b><span>' + p.lineas.filter(function (l) { return l.producto === pr; }).map(function (l) { return cant(l.cantidad, l.unidad); }).join(' y ') + '. ' + { nuevo: 'Por revisar', aprobado: 'Aprobado', espera: 'En espera' }[p.estado] + '.</span></button></li>';
      }).join('') + '</ul>' : '<p class="p-nada">Hoy no lo ha pedido nadie.</p>') + '</section></div>';
  }

  /* ----- Buscador ----- */
  function llano(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function busca(t) {
    var ps = llano(t).split(/\s+/).filter(Boolean), r = [];
    function casa(x) { x = llano(x); return ps.every(function (w) { return x.indexOf(w) >= 0; }); }
    if (!ps.length) return r;
    CLIENTES.forEach(function (c, i) { if (casa(c.nombre)) r.push(['cliente', i, c.nombre, 'Cliente · ' + (falta(c) ? c.falta : 'Al día')]); });
    PEDIDOS.forEach(function (p, i) { if (casa(p.cliente + ' ' + p.canal)) r.push(['abrir', i, 'Pedido de ' + p.cliente, p.canal + ' · ' + p.hora]); });
    PRODUCTOS.forEach(function (p) { if (casa(p.codigo + ' ' + p.nombre)) r.push(['producto', p.codigo, p.nombre, 'Producto · ' + p.codigo]); });
    return r.slice(0, 8);
  }
  function hallado() {
    var t = $('#p-q').value.trim(), r = busca(t), e = $('.p-hallado');
    e.hidden = !t;
    e.innerHTML = r.length ? '<ul class="p-avisos">' + r.map(function (x) { return '<li><button type="button" data-' + x[0] + '="' + x[1] + '"><b>' + esc(x[2]) + '</b><span>' + esc(x[3]) + '</span></button></li>'; }).join('') + '</ul>' : '<p>No encuentro nada con «' + esc(t) + '».</p>';
    if (t) voz(r.length ? varios(r.length, 'resultado', 'resultados') : 'Sin resultados.');
  }

  function pinta(foco) {
    raiz.querySelectorAll('.p-menu [data-vista]').forEach(function (b) {
      if (b.dataset.vista === (DENTRO[vista] || vista)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var n = de('nuevo').length, c = $('.p-menu [data-vista=pedidos] i');
    c.textContent = n || ''; c.hidden = !n;
    if (window.speechSynthesis) speechSynthesis.cancel();
    $('.p-vista').innerHTML = (vista === 'pedidos' || vista === 'registro' ? '' : deshacer()) + { hoy: vHoy, repaso: vRepaso, registro: vRegistro, nuevo: vNuevo, pedidos: vPedidos, clientes: vClientes, mes: vMes, cobros: vCobros, almacen: vAlmacen, rutas: vRutas, sitios: vSitios, recepcion: vRecepcion, stock: vStock, producto: vProducto }[vista]();
    guarda();
    var pes = $('.p-pest [aria-current]'); if (pes) pes.parentNode.scrollLeft = pes.offsetLeft - pes.parentNode.offsetLeft - 60;
    var m = $('.p-dice mark'); if (m) m.parentNode.scrollTop = m.offsetTop - m.parentNode.offsetTop - 40;
    if (foco) { var e = $('.p-vista ' + foco) || $('.p-vista h1'); e.focus({ preventScroll: true }); }
  }
  function voz(t) { $('[data-voz]').textContent = t; }
  function arriba(s) {
    var e = $(s || '.p-vista') || $('.p-vista'), y = e.getBoundingClientRect().top;
    if (y < 0 || y > window.innerHeight * 0.4) window.scrollTo(0, Math.max(0, y + window.scrollY - 130));
  }

  recupera();
  raiz.innerHTML = '<nav class="p-menu" aria-label="Demo">' + Object.keys(VISTAS).map(function (k) {
    return '<button type="button" data-vista="' + k + '">' + icono(VISTAS[k][1]) + VISTAS[k][0] + (k === 'pedidos' ? '<i></i>' : '') + '</button>';
  }).join('') + '</nav><div class="p-lado"><div class="p-busca" role="search"><label class="solo-lector" for="p-q">Buscar</label><input type="search" id="p-q" class="p-texto" placeholder="Busca un cliente o un producto" autocomplete="off"><div class="p-hallado" hidden></div></div><div class="p-vista"></div></div><p class="solo-lector" role="status" data-voz></p>';

  /* ==================== 5. Acciones ==================== */
  function csv(ps) {
    function celda(v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var f = ['pedido;cliente;codigo;descripcion;cantidad;unidad;precio'];
    ps.forEach(function (p) { p.lineas.forEach(function (l) { f.push(['DEMO-' + ('000' + (PEDIDOS.indexOf(p) + 1)).slice(-4), p.cliente, l.producto.codigo, l.producto.nombre, num(l.cantidad), l.unidad, precio(p, l).toFixed(2).replace('.', ',')].map(celda).join(';')); }); });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + f.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'pedidos_demo.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    voz('Archivo descargado.');
  }
  // Apunta que ya se ha escrito a ese cliente, para no hacerlo dos veces
  var RECORDADO = {};
  function avisado(id) { if (id === 'p-msg') CLIENTES[cliente].avisado = true; else if (id === 'p-cobro') RECORDADO[deudor] = true; else return false; return true; }
  function copia(id, b) {
    var t = document.getElementById(id);
    function listo() { b.textContent = 'Copiado'; voz('Texto copiado.'); if (id === 'p-msg') { avisado(id); pinta('[data-copia]'); $('[data-copia]').textContent = 'Copiado'; } }
    function aMano() { t.focus(); t.select(); try { document.execCommand('copy'); } catch (e) { /* queda seleccionado para copiarlo a mano */ } listo(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t.value).then(listo, aMano); else aMano();
  }
  // Tras decidir algo en una línea, el foco pasa a lo siguiente que haya que mirar
  function hecho(p) {
    delete p.borrador;
    var n = porMirar(p);
    voz(n ? 'Hecho. Quedan ' + n + ' por mirar.' : 'Hecho. Ya puedes aprobar el pedido.');
    if (vista === 'repaso') { pinta('h1'); arriba(); return; }
    pinta(n ? '.p-duda select, .p-vista .p-duda button' : '[data-aprueba]');
  }

  // Lee lo que has escrito y lo mete en la lista, con lo que ya sabe de ese cliente
  function nuevoPedido(antes, c, t) {
    var de = PEDIDOS.filter(function (x) { return x.cliente === c; })[0] || {};
    var ls = t ? Lector.leer(t, PRODUCTOS, { historial: de.historial || {} }).lineas : [];
    if (!ls.length) { $('.p-vista .error').textContent = t ? 'No he encontrado ningún producto. Prueba con «3 cajas de crianza».' : 'Escribe el pedido.'; $('#p-txt').focus(); return; }
    ls.forEach(function (l) {
      var n = comoLoLlama(l), s = n && aprendido.filter(function (a) { return a.cliente === c && a.dice.toLowerCase() === n.toLowerCase(); })[0];
      if (!s) return;
      l.producto = prod(s.codigo); l.dudas = l.dudas.filter(function (d) { return d.tipo !== 'producto'; });
      l.motivo = 'Me dijiste que «' + n + '» de ' + c + ' es este.';
      if (!l.dudas.length) l.estado = 'seguro';
    });
    // Lo de siempre solo se echa en falta en el primer pedido del día
    PEDIDOS.push({ cliente: c, canal: 'Añadido a mano', hora: reloj(), texto: t.slice(0, 6000), historial: de.historial, habitual: de.habitual || {}, okOlvido: true, lineas: ls, estado: 'nuevo', quitadas: [], ruta: RUTA_DE[c] || 0, nombrados: {} });
    abierto = PEDIDOS.length - 1; vista = 'pedidos';
    if (c !== 'Cliente nuevo' && !CLIENTES.some(function (x) { return x.nombre === c; })) CLIENTES.push({ nombre: c, pauta: 'Cliente nuevo', ultimo: 'Hoy', suele: '' });
    apunta(antes, c, 'Pedido añadido a mano'); voz('Pedido añadido.'); pinta('.p-pedido h2'); arriba('.p-pedido');
  }

  raiz.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var d = b.dataset, p = PEDIDOS[abierto], l, antes = foto();
    function nota(t, quien) { apunta(antes, quien || p.cliente, t); }
    if ('vista' in d || 'abrir' in d || 'cliente' in d || 'deudor' in d || 'siguiente' in d || 'producto' in d) reciente = false;
    if ('aprueba' in d && editando !== null) { $('footer .error').textContent = 'Guarda o cancela el cambio que tienes a medias.'; $('[data-ed]').focus(); return; }
    if (!('guarda' in d || 'copia' in d)) editando = null;
    if (b.closest('.p-hallado')) { $('#p-q').value = ''; $('.p-hallado').hidden = true; }
    if ('vista' in d) { vista = d.vista; pinta('h1'); window.scrollTo(0, 0); }
    else if ('abrir' in d) { vista = 'pedidos'; abierto = +d.abrir; pinta('.p-pedido h2'); arriba('.p-pedido'); }
    else if ('cliente' in d) { vista = 'clientes'; cliente = +d.cliente; pinta('.p-caja h2'); arriba('.p-caja'); }
    else if ('producto' in d) { vista = 'producto'; ficha = d.producto; pinta('h1'); arriba(); }
    else if ('edita' in d) { editando = d.edita === 'mas' ? 'mas' : +d.edita; pinta(editando === 'mas' ? '[data-ed=prod]' : '[data-ed=num]'); }
    else if ('cierra' in d) pinta('[data-edita="' + d.cierra + '"]');
    else if ('guarda' in d) {
      var nu = $('[data-ed=num]'), np = prod($('[data-ed=prod]').value), un = $('[data-ed=uni]').value;
      if (!(+nu.value >= 1 && +nu.value <= 9999 && +nu.value % 1 === 0)) { nu.focus(); $('.p-editor .error').textContent = 'Escribe una cantidad entera, de 1 a 9999.'; return; }
      editando = null;
      if (d.guarda === 'mas') p.lineas.push({ original: 'Añadido por ti', producto: np, cantidad: +nu.value, unidad: un, estado: 'seguro', okRaro: true, dudas: [], opciones: [], motivo: 'Lo has añadido tú.' });
      else {
        l = p.lineas[+d.guarda];
        if (l.producto !== np) { delete l.acordado; delete l.okPrecio; }
        // Lo has puesto tú: ya no hay duda, y si es mucha cantidad es a propósito
        l.producto = np; l.cantidad = +nu.value; l.unidad = un; l.resuelta = l.okRaro = true; l.motivo = 'Lo has cambiado tú.';
      }
      nota((d.guarda === 'mas' ? 'Añadido: ' : 'Cambiado: ') + cant(+nu.value, un) + ' de ' + np.corto); hecho(p);
    }
    else if ('cero' in d) {
      if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = 'Pulsa otra vez para borrarlo todo'; return; }
      borrando = true; try { localStorage.removeItem(CLAVE); } catch (e) { /* nada que borrar */ }
      location.reload();
    }
    else if ('siguiente' in d) { vista = 'pedidos'; abierto = PEDIDOS.findIndex(function (x) { return x.estado === 'nuevo'; }); pinta('.p-pedido h2'); arriba('.p-pedido'); }
    else if ('deshaz' in d) {
      var u = hechos[hechos.length - 1]; if (!u || !u.antes) return;
      hechos.pop();
      vuelve(u.antes); reciente = false; if (vista === 'nuevo') vista = 'pedidos';
      pinta('h1'); arriba(); voz('Deshecho: ' + u.texto);
    }
    else if ('olvida' in d) { var x = aprendido[+d.olvida]; aprendido = aprendido.filter(function (a) { return a !== x; }); nota('Olvidado: «' + x.dice + '»', x.cliente); pinta('h1'); }
    else if ('luego' in d) { p.luego = 1 + Math.max.apply(null, PEDIDOS.map(function (y) { return y.luego || 0; })); reciente = false; voz('Lo dejo para el final.'); pinta('h1'); arriba(); }
    else if ('escucha' in d) {
      var di = new SpeechSynthesisUtterance($('.p-quien b').textContent + '. ' + [].map.call(raiz.querySelectorAll('.p-pregunta h1, .p-pregunta .p-sub, .p-resumen li, .p-opcion b'), function (e) { return e.innerText; }).join('. '));
      di.lang = 'es-ES'; speechSynthesis.cancel(); speechSynthesis.speak(di);
    }
    else if ('nuevo' in d) {
      var quien = $('#p-cli').value, nom = $('#p-nom').value.trim().replace(/\s+/g, ' ');
      // Si ya existe un cliente con ese nombre, es él
      if (quien === 'Cliente nuevo' && nom) quien = (CLIENTES.filter(function (x) { return llano(x.nombre) === llano(nom); })[0] || { nombre: nom }).nombre;
      nuevoPedido(antes, quien, $('#p-txt').value.trim());
    }
    else if ('siempre' in d) nuevoPedido(antes, CLIENTES[cliente].nombre, CLIENTES[cliente].suele);
    else if ('ok' in d || 'elige' in d) {
      var kk = 'ok' in d ? d.ok : d.elige, s = $('[data-sel="' + kk + '"]'), cu = $('[data-num="' + kk + '"]'); l = p.lineas[+kk];
      if (s && !s.value) { s.focus(); $('.p-vista .error').textContent = 'Elige un producto o quita la línea.'; return; }
      if (cu && !(+cu.value >= 1 && +cu.value % 1 === 0)) { cu.focus(); $('.p-vista .error').textContent = 'Escribe cuántas quiere, sin decimales.'; return; }
      if (cu) l.cantidad = +cu.value;
      if (s || d.c) { l.producto = prod(s ? s.value : d.c); if (l.producto.unidades.indexOf(l.unidad) < 0) l.unidad = l.producto.unidades[0]; }
      l.resuelta = true;
      // Se recuerda cómo llama este cliente a este producto
      var dice = comoLoLlama(l);
      if (dice) aprendido = aprendido.filter(function (a) { return a.cliente !== p.cliente || a.dice !== dice; }).concat({ cliente: p.cliente, dice: dice, codigo: l.producto.codigo });
      nota(dice ? '«' + dice + '» es ' + l.producto.corto + '. No te lo volveré a preguntar.' : 'Confirmado: ' + cant(l.cantidad, l.unidad) + ' de ' + l.producto.corto); hecho(p);
    }
    else if ('fuera' in d) { l = p.lineas.splice(+d.fuera, 1)[0]; p.quitadas.push(l); nota('Quitado: ' + l.original); hecho(p); }
    else if ('pon' in d) { l = p.lineas[+d.pon]; l.cantidad = +d.n; l.unidad = 'caja'; nota(l.producto.corto + ': se queda en ' + cant(l.cantidad, 'caja')); hecho(p); }
    else if ('deja' in d) { l = p.lineas[+d.deja]; l.okRaro = true; nota(l.producto.corto + ': se dejan ' + cant(l.cantidad, l.unidad)); hecho(p); }
    else if ('cambia' in d) { l = p.lineas[+d.cambia]; nota(l.producto.corto + ' cambiado por ' + prod(d.c).corto); l.motivo = 'Lo has cambiado tú porque no quedaba ' + l.producto.corto + '.'; l.producto = prod(d.c); delete l.acordado; hecho(p); }
    else if ('suma' in d) { p.lineas.push({ original: 'Añadido: lo pide siempre', producto: prod(d.suma), cantidad: p.habitual[d.suma], unidad: 'caja', estado: 'seguro', dudas: [], opciones: [], motivo: 'Lo has añadido tú porque lo pide siempre.' }); nota('Añadido: ' + prod(d.suma).corto); hecho(p); }
    else if ('nosuma' in d) { p.okOlvido = true; nota('No se añade lo de siempre'); hecho(p); }
    else if ('tarifa' in d) { l = p.lineas[+d.tarifa]; l.okPrecio = true; nota(l.producto.corto + ': se cobra a su tarifa'); hecho(p); }
    else if ('respeta' in d) { l = p.lineas[+d.respeta]; l.acordado = +d.n; nota(l.producto.corto + ': se respeta ' + euros(+d.n)); hecho(p); }
    else if ('sirve' in d) { p.okDeuda = true; nota('Se sirve aunque deba facturas'); hecho(p); }
    else if ('espera' in d) { p.estado = 'espera'; delete p.borrador; nota('Pedido en espera de cobro'); voz('Pedido en espera.'); pinta('.p-pedido h2'); arriba('.p-pedido'); }
    else if ('deudor' in d) { vista = 'cobros'; deudor = d.deudor; pinta('.p-caja h2'); arriba('.p-caja'); }
    else if ('cobrada' in d) { FACTURAS.forEach(function (f) { if (f.numero === d.cobrada) { f.cobrada = true; nota('Factura ' + f.numero + ' cobrada', f.cliente); } }); PEDIDOS.forEach(function (x) { if (x.estado === 'espera') delete x.borrador; }); voz('Factura cobrada.'); pinta('.p-caja h2'); }
    else if ('norepe' in d) { p.okRepite = true; nota('Son dos pedidos distintos'); hecho(p); }
    else if ('descarta' in d) { p.estado = 'descartado'; nota('Pedido descartado'); voz('Pedido descartado.'); pinta('.p-pedido h2'); arriba('.p-pedido'); }
    else if ('recupera' in d) { p.estado = 'nuevo'; delete p.borrador; nota('Vuelve a revisión'); pinta('.p-pedido h2'); }
    else if ('aprueba' in d) {
      var n = porMirar(p);
      if (n || !p.lineas.length) { $('footer .error').textContent = n ? (n === 1 ? 'Queda 1 cosa por mirar.' : 'Quedan ' + n + ' cosas por mirar.') + ' Decídelas y podrás aprobar.' : 'El pedido se ha quedado sin líneas.'; var q = $('.p-duda select, .p-duda button'); if (q) q.focus(); return; }
      p.borrador = respuesta(p); p.estado = 'aprobado'; nota('Pedido aprobado'); voz('Pedido aprobado.'); pinta('[data-siguiente], .p-vista footer [data-vista]'); arriba('.p-pedido');
    }
    else if ('copia' in d) copia(d.copia, b);
    else if ('entregado' in d) { d.entregado.split(',').forEach(function (i) { p = PEDIDOS[+i]; p.entregado = reloj(); p.incidencia = d.falta || ''; }); nota(p.incidencia ? 'Entregado con incidencia: ' + p.incidencia : 'Entregado'); voz('Apuntado.'); pinta('[data-entregado], h1'); }
    else if ('llega' in d) llega();
    else if ('ubica' in d) ubica(d.ubica, d.hueco);
    else if ('manda' in d) { manda(d.manda, d.texto || document.getElementById(d.id).value); if (avisado(d.id)) pinta('[data-manda=' + d.manda + ']'); }
    else if ('csv' in d) csv(d.csv === 'todos' ? de('aprobado') : [p]);
    else if ('verzona' in d) { zonaVe = +d.verzona; pinta('[data-verzona="' + zonaVe + '"]'); }
    else if ('imprime' in d) window.print();
  });
  raiz.addEventListener('input', function (ev) {
    if (ev.target.id === 'p-q') { hallado(); return; }
    if (ev.target.id === 'p-resp') PEDIDOS[abierto].borrador = ev.target.value;
    if (ev.target.id === 'p-nota') NOTAS[CLIENTES[cliente].nombre] = ev.target.value.trim();
    guarda();
  });
  raiz.addEventListener('keydown', function (ev) {
    if (!ev.target.closest('.p-busca')) return;
    if (ev.key === 'Escape') { $('#p-q').value = ''; $('.p-hallado').hidden = true; $('#p-q').focus(); }
    if (ev.key === 'Enter' && ev.target.id === 'p-q') { var pri = $('.p-hallado button'); if (pri && !$('.p-hallado').hidden) pri.click(); }
  });
  // Abre un archivo de texto o un CSV y lo deja escrito para que lo repases antes
  function abre(f) {
    var err = $('.p-vista .error'), lee = new FileReader();
    err.textContent = '';
    if (!/\.(txt|csv|tsv)$/i.test(f.name) || f.size > 200000) { err.textContent = f.size > 200000 ? 'El archivo es demasiado grande para la demo.' : 'La demo solo abre archivos .txt o .csv.'; return; }
    lee.onerror = function () { err.textContent = 'No he podido abrir el archivo.'; };
    lee.onload = function () {
      var t;
      // Excel guarda a veces los acentos de otra manera
      try { t = new TextDecoder('utf-8', { fatal: true }).decode(lee.result); } catch (e) { t = new TextDecoder('windows-1252').decode(lee.result); }
      if (/\.csv$/i.test(f.name)) { var sep = t.split('\n')[0].indexOf(';') >= 0 ? ';' : ','; t = t.split(sep).join('\t').replace(/"/g, ''); }
      $('#p-txt').value = t.trim().slice(0, 6000); $('#p-txt').focus(); voz('Archivo abierto. Repásalo y pulsa Preparar el pedido.');
    };
    lee.readAsArrayBuffer(f);
  }
  raiz.addEventListener('change', function (ev) {
    if (ev.target.id === 'p-cli') $('[data-nombre]').hidden = ev.target.value !== 'Cliente nuevo';
    if (ev.target.id === 'p-arch' && ev.target.files[0]) { abre(ev.target.files[0]); ev.target.value = ''; }
    if (ev.target.dataset.ed === 'prod') $('[data-ed=uni]').innerHTML = unidades(prod(ev.target.value), $('[data-ed=uni]').value);
    var r = ev.target.dataset.ruta;
    if (r !== undefined) { r = r.split(','); apunta(foto(), PEDIDOS[+r[0]].cliente, 'Pasa a la ruta ' + RUTAS[+ev.target.value]); r.forEach(function (i) { PEDIDOS[+i].ruta = +ev.target.value; }); voz('Pasado a ' + RUTAS[+ev.target.value] + '.'); pinta('[data-ruta^="' + r[0] + '"]'); }
    var z = ev.target.dataset.zona;
    if (z !== undefined && ev.target.value.trim()) { RUTAS[+z] = ev.target.value.trim(); guarda(); voz('Zona cambiada a ' + RUTAS[+z] + '.'); pinta(); }
    if ('hecho' in ev.target.dataset) { preparado[ev.target.dataset.hecho] = ev.target.checked; guarda(); }
  });

  // Letra grande: agranda toda la demo
  var letra = document.querySelector('[data-letra]');
  if (letra) letra.addEventListener('click', function () {
    letra.setAttribute('aria-pressed', document.documentElement.classList.toggle('letra-grande'));
  });

  pinta();
})();
