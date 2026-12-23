/* ==========================================================================
   DEMO INTERACTIVA (lo que se ve y se toca)
   --------------------------------------------------------------------------
   - Productos y pedidos de ejemplo: js/catalogos.js
   - Lectura de los pedidos:         js/lector.js
   Todo pasa en el navegador. No se envía nada a ningún servidor.
   ========================================================================== */
(function () {
  'use strict';
  var raiz = document.getElementById('demo-app');
  if (!raiz || !window.Lector || !window.CATALOGOS) return;

  /* ---------- Ajustes ---------- */
  var SEG_ABRIR = 60;     // estimación a mano: abrir el pedido y buscar al cliente
  var SEG_LINEA = 30;     // estimación a mano: buscar y teclear cada línea
  var TALLAS = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47];
  var ESTADOS = { seguro: 'Seguro', revisar: 'Revisar', no: 'No encontrado' };
  var PLURAL = Lector.PLURAL;
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Estado de la demo ---------- */
  var sector = 'vino', indice = 0, libre = false, textoLibre = '';
  var lineas = [], notas = [], aprobado = false, turno = 0, segundos = 0, numPedido = 0;

  /* ---------- Ayudas ---------- */
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s, d) { return (d || raiz).querySelector(s); }
  function $$(s, d) { return Array.prototype.slice.call((d || raiz).querySelectorAll(s)); }
  function numero(v) { return String(v).replace('.', ','); }
  function cat() { return sector === 'tuyo' ? PROPIO : CATALOGOS[sector]; }

  /* ---------- Pestaña "Tu catálogo": el visitante pega sus propios productos ---------- */
  var textoCatalogo = '';
  var PROPIO = {
    nombre: 'Tu catálogo', productos: [], ejemplos: [],
    ejemploCatalogo: 'P-100; Folios A4 80 g\nP-210; Bolígrafo azul\nP-211; Bolígrafo rojo\nP-305; Archivador palanca A4 negro\nP-410; Grapadora de sobremesa\nP-415; Caja de grapas 24/6',
    sugerencia: 'Hola, 5 cajas de folios, 20 bolígrafos azules, 3 archivadores y una grapadora'
  };
  // Una línea por producto: "código; nombre", pegado de Excel (con tabulador) o solo el nombre
  function leeCatalogo(t) {
    var vistos = {}, sal = [];
    t.split('\n').forEach(function (f) {
      f = f.trim(); if (!f || sal.length >= 300) return;
      var c = f.split(/\s*[;\t|]\s*/).filter(Boolean), m;
      if (c.length < 2 && (m = f.match(/^([a-z]{0,5}[-.\/]?\d[\w.\-\/]*)[\s,:]+(\D.{2,})$/i))) c = [m[1], m[2]];
      var cod = c.length > 1 ? c[0] : 'ART-' + ('0' + (sal.length + 1)).slice(-2), nom = c.length > 1 ? c[1] : c[0];
      if (!nom || /^(?:producto|nombre|descripci[oó]n|art[ií]culo)$/i.test(nom) || vistos[cod.toLowerCase()]) return;
      vistos[cod.toLowerCase()] = 1;
      sal.push({ codigo: cod.slice(0, 30), nombre: nom.slice(0, 90), corto: nom.slice(0, 60), formato: '', unidades: ['unidad'].concat(Object.keys(PLURAL).filter(function (u) { return u !== 'unidad'; })), alias: [], propio: true });
    });
    return sal;
  }
  function ejemplo() { return libre ? null : cat().ejemplos[indice]; }
  function cliente() { return libre ? 'Pedido escrito por ti' : ejemplo().cliente; }
  function duracion(s) {
    var m = Math.floor(s / 60), r = Math.round(s % 60);
    return (m ? m + ' min' : '') + (m && r ? ' ' : '') + (r || !m ? r + ' s' : '');
  }
  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  var I = {
    seguro: '<path d="m3 8.500 3.300 3.300L13 5" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
    revisar: '<path d="M8 3.500v5.200" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><circle cx="8" cy="12.300" r="1.400" fill="currentColor"/>',
    no: '<path d="m4.500 4.500 7 7m0-7-7 7" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>'
  };
  function svg(d) { return '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">' + d + '</svg>'; }
  function etiqueta(l) {
    var e = l.resuelta ? 'seguro' : l.estado;
    return '<span class="estado estado--' + e + '">' + svg(I[e]) + (l.resuelta ? 'Revisado' : ESTADOS[e]) + '</span>';
  }
  var DOBLE = '<svg viewBox="0 0 16 11" fill="none" aria-hidden="true"><path d="m1 6 3 3.500L10.500 1.500M7.500 9l.6.5L14.800 1.500" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ==================== 1. Estructura ==================== */
  raiz.innerHTML =
    '<div class="demo__barra">' +
      '<div class="segmentos" role="group" aria-label="Sector">' +
        Object.keys(CATALOGOS).map(function (k) { return '<button type="button" data-sec="' + k + '" aria-pressed="false">' + CATALOGOS[k].nombre + '</button>'; }).join('') +
        '<button type="button" data-sec="tuyo" aria-pressed="false">Tu catálogo</button>' +
      '</div>' +
      '<button type="button" class="enlace" data-ver-catalogo></button>' +
    '</div>' +
    '<div class="demo__cuerpo">' +
      '<section class="entrante" aria-labelledby="d-t1">' +
        '<h2 id="d-t1">Pedido entrante</h2>' +
        '<div class="origenes" role="group" aria-label="Tipo de pedido"></div>' +
        '<div class="entrante__doc"></div>' +
        '<button type="button" class="boton boton--principal entrante__ir" data-procesar>Procesar pedido</button>' +
      '</section>' +
      '<section class="salida" aria-labelledby="d-t2" tabindex="-1">' +
        '<div class="salida__cab"><h2 id="d-t2">Pedido preparado</h2><div class="resumen"></div></div>' +
        '<div class="salida__cont"></div>' +
      '</section>' +
    '</div>' +
    '<p class="solo-lector" role="status" data-voz></p>' +
    '<dialog class="catalogo" aria-labelledby="d-t3"><div class="catalogo__cab"><h2 id="d-t3"></h2><button type="button" class="boton boton--borde boton--chico" data-cerrar>Cerrar</button></div><div class="catalogo__lista" tabindex="0"></div></dialog>';

  function voz(t) { $('[data-voz]').textContent = t; }

  /* ==================== 2. El pedido entrante ==================== */

  // El texto que lee el motor. Las tablas van con tabuladores, como al pegar de Excel
  function textoDe(e) {
    if (!e) return textoLibre;
    if (e.mensajes) return e.mensajes.join('\n');
    if (e.cuerpo) return e.cuerpo;
    return [e.columnas].concat(e.filas).map(function (f) { return f.join('\t'); }).join('\n');
  }
  // Devuelve el trozo [ini, fin) del texto con las líneas detectadas dentro de <mark>
  function conMarcas(texto, ini, fin, marcas) {
    var s = '', p = ini;
    (marcas || []).filter(function (m) { return m.ini >= ini && m.fin <= fin; }).sort(function (a, b) { return a.ini - b.ini; }).forEach(function (m) {
      if (m.ini < p) return;
      var a = m.ini, b = m.fin;
      while (/\s/.test(texto[a]) && a < b) a++;
      while (/\s/.test(texto[b - 1]) && b > a) b--;
      s += esc(texto.slice(p, a)) + '<mark class="lee" data-k="' + m.k + '">' + esc(texto.slice(a, b)) + '</mark>';
      p = b;
    });
    return s + esc(texto.slice(p, fin));
  }

  function pintaDoc(marcas) {
    var e = ejemplo(), t = textoDe(e), doc = $('.entrante__doc'), pos = 0, h = '';
    if (!e) {
      if (marcas) h = '<div class="libre libre--leido">' + conMarcas(t, 0, t.length, marcas) + '</div><button type="button" class="enlace" data-editar>Cambiar el texto</button>';
      else if (sector === 'tuyo') h = '<div class="propio"><label for="d-propio">1. Pega algunos de tus productos</label>' +
        '<textarea id="d-propio" class="libre" maxlength="20000" spellcheck="false" placeholder="Uno por línea: código; nombre\n\n' + esc(PROPIO.ejemploCatalogo) + '">' + esc(textoCatalogo) + '</textarea>' +
        '<label for="d-libre">2. Escribe un pedido como los que te llegan</label>' +
        '<textarea id="d-libre" class="libre" maxlength="3000" spellcheck="false" placeholder="' + esc(PROPIO.sugerencia) + '">' + esc(textoLibre) + '</textarea>' +
        '<button type="button" class="enlace" data-sugerir>Rellenar con un ejemplo</button></div>';
      else h = '<label class="solo-lector" for="d-libre">Escribe o pega un pedido</label>' +
        '<textarea id="d-libre" class="libre" maxlength="3000" spellcheck="false" placeholder="Escribe o pega un pedido como te llegaría de un cliente.\n\nPor ejemplo: ' + esc(cat().sugerencia) + '">' + esc(textoLibre) + '</textarea>' +
        '<button type="button" class="enlace" data-sugerir>Usar el texto de ejemplo</button>';
    } else if (e.tipo === 'whatsapp') {
      h = '<div class="wa"><div class="wa__cab"><i aria-hidden="true">' + iniciales(e.cliente) + '</i><span><b>' + esc(e.cliente) + '</b>WhatsApp</span></div><div class="wa__chat">' +
        e.mensajes.map(function (m) {
          var b = '<div class="burbuja">' + conMarcas(t, pos, pos + m.length, marcas) + '<span class="burbuja__hora">' + e.hora + DOBLE + '</span></div>';
          pos += m.length + 1; return b;
        }).join('') + '</div></div>';
    } else if (e.tipo === 'correo') {
      h = '<div class="correo"><div class="correo__cab"><b class="correo__asunto">' + esc(e.asunto) + '</b><i aria-hidden="true">' + iniciales(e.cliente) + '</i><span><b>' + esc(e.cliente) + '</b>' + esc(e.de) + '</span><time>' + esc(e.hora) + '</time></div><div class="correo__txt">' + conMarcas(t, 0, t.length, marcas) + '</div></div>';
    } else {
      pos = e.columnas.join('\t').length + 1;
      var filas = e.filas.map(function (f, i) {
        var l = f.join('\t').length, k = '';
        (marcas || []).forEach(function (m) { if (m.ini >= pos && m.fin <= pos + l) k = ' data-k="' + m.k + '"'; });
        pos += l + 1;
        return '<tr' + k + '>' + (e.tipo === 'excel' ? '<th scope="row">' + (i + 2) + '</th>' : '') + f.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('');
      if (e.tipo === 'pdf') h = '<div class="pdf"><div class="pdf__barra">' + esc(e.numero.replace(/\W/g, '-')) + '.pdf<span>1 de 1</span></div><div class="pdf__hoja"><div class="pdf__cab"><span><b>' + esc(e.cliente) + '</b>Pedido de compra</span><span>N.º ' + esc(e.numero) + '<br>' + e.fecha + '</span></div>' +
        '<table><thead><tr>' + e.columnas.map(function (c) { return '<th scope="col">' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + filas + '</tbody></table><div class="pdf__pie">Entrega en la dirección habitual</div></div></div>';
      else h = '<div class="xls"><div class="xls__barra">' + esc(e.archivo) + '</div><table><thead><tr aria-hidden="true"><th></th>' + e.columnas.map(function (c, i) { return '<th>' + 'ABC'[i] + '</th>'; }).join('') + '</tr></thead><tbody><tr class="xls__tit"><th scope="row">1</th>' + e.columnas.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>' + filas + '</tbody></table></div>';
    }
    doc.innerHTML = h;
  }
  function iniciales(n) {
    var p = n.split(' ').filter(function (w) { return /^[A-ZÁÉÍÓÚÑ]/.test(w); });
    return (p.length > 2 ? p[1][0] + p[2][0] : p.slice(0, 2).map(function (w) { return w[0]; }).join(''));
  }

  /* ==================== 3. Procesar (con la animación de lectura) ==================== */

  async function procesar() {
    var e = ejemplo(), texto = textoDe(e), mio = ++turno, t0 = performance.now();
    if (sector === 'tuyo') {
      PROPIO.productos = leeCatalogo(textoCatalogo); rotulo();
      if (!PROPIO.productos.length) { vacio('Pega primero algunos productos tuyos, uno por línea.'); var tc = $('#d-propio'); if (tc) tc.focus(); return; }
    }
    if (!texto.trim()) { vacio('Escribe o pega un pedido y vuelve a pulsar el botón.'); var ta = $('#d-libre'); if (ta) ta.focus(); return; }
    var r = Lector.leer(texto, cat().productos, { historial: e ? e.historial : {} });
    lineas = r.lineas; notas = r.notas; aprobado = false; numPedido++;
    var btn = $('[data-procesar]');
    if (lineas.length || e) pintaDoc(lineas.map(function (l, k) { return { ini: l.ini, fin: l.fin, k: k }; }));

    if (!lineas.length) {
      vacio('No hemos encontrado líneas de pedido. Prueba con algo como «' + cat().sugerencia.replace(/^[^,!]*[,!] ?/, '') + '».', true);
      return;
    }
    pintaTabla();
    var filas = $$('.salida tbody[data-l]'), marcas = $$('.entrante__doc [data-k]');
    if (!quieto.matches) {
      btn.disabled = true; btn.textContent = 'Leyendo…';
      raiz.classList.add('leyendo');
      filas.forEach(function (f) { f.classList.add('por-leer'); });
      var paso = Math.max(170, Math.min(420, 2800 / lineas.length));
      await espera(160);
      for (var k = 0; k < lineas.length; k++) {
        if (mio !== turno) return;
        marcas.filter(function (m) { return +m.dataset.k === k; }).forEach(function (m) { m.classList.add('leida'); });
        await espera(paso * 0.55);
        if (mio !== turno) return;
        filas[k].classList.remove('por-leer');
        await espera(paso * 0.45);
      }
      await espera(120);
      if (mio !== turno) return;
    } else marcas.forEach(function (m) { m.classList.add('leida'); });

    segundos = (performance.now() - t0) / 1000;
    raiz.classList.remove('leyendo');
    btn.disabled = false; btn.textContent = 'Procesar otra vez';
    pintaPie(); pintaResumen();
    var p = pendientes();
    voz(lineas.length + ' líneas leídas. ' + (p ? p + ' por revisar.' : 'Ninguna duda.'));
    // En el móvil el resultado queda debajo: bajamos hasta él
    var sal = $('.salida');
    if (sal.getBoundingClientRect().top > window.innerHeight * 0.45) sal.scrollIntoView({ behavior: quieto.matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* ==================== 4. El pedido preparado ==================== */

  function pendientes() { return lineas.filter(function (l) { return l.estado !== 'seguro' && !l.resuelta; }).length; }

  function vacio(msg, aviso) {
    lineas = []; $('.resumen').innerHTML = '';
    $('.salida__cont').innerHTML = '<div class="vacio">' + (msg ? '<p' + (aviso ? ' role="alert"' : '') + '><b>' + esc(msg) + '</b></p>' :
      '<div class="vacio__filas" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p>Pulsa <b>Procesar pedido</b> y aquí verás cada línea con su código, su cantidad y las dudas marcadas.</p>') + '</div>';
    var b = $('[data-procesar]'); b.disabled = false; b.textContent = 'Procesar pedido';
    raiz.classList.remove('leyendo');
  }

  function opcionesProducto(l) {
    var sug = l.opciones, resto = cat().productos.filter(function (p) { return sug.indexOf(p) < 0; });
    function op(p) { return '<option value="' + esc(p.codigo) + '"' + (l.producto === p ? ' selected' : '') + '>' + esc(p.codigo) + ' · ' + esc(p.nombre) + '</option>'; }
    return (l.producto ? '' : '<option value="">Elige un producto</option>') +
      (sug.length ? '<optgroup label="Lo más parecido">' + sug.map(op).join('') + '</optgroup><optgroup label="Resto del catálogo">' + resto.map(op).join('') + '</optgroup>' : resto.map(op).join(''));
  }

  function pintaLinea(l, k) {
    var p = l.producto, un = p && !aprobado ? p.unidades : [l.unidad], dis = aprobado ? ' disabled' : '';
    var abierta = l.estado !== 'seguro' && !l.resuelta, est = l.resuelta ? 'seguro' : l.estado;
    var h = '<tr class="fila fila--' + est + '">' +
      '<td class="c-est">' + etiqueta(l) + '</td>' +
      '<td class="c-cod">' + (p ? esc(p.codigo) : '<span aria-label="Sin código">—</span>') + '</td>' +
      '<td class="c-pro">' + (p ? '<b>' + esc(p.nombre) + '</b><small>' + (l.talla ? 'Talla ' + esc(l.talla) + ' · ' : '') + p.formato + '</small>' : '<b class="sin">Sin asignar</b>') + '</td>' +
      '<td class="c-can"><input type="number" min="0.5" step="any" inputmode="decimal" value="' + l.cantidad + '" data-cant="' + k + '" aria-label="Cantidad, línea ' + (k + 1) + '"' + dis + '></td>' +
      '<td class="c-uni">' + (un.length > 1 ? '<select class="sel" data-uni="' + k + '" aria-label="Unidad, línea ' + (k + 1) + '"' + dis + '>' + un.map(function (u) { return '<option value="' + u + '"' + (u === l.unidad ? ' selected' : '') + '>' + (l.cantidad === 1 ? u : PLURAL[u]) + '</option>'; }).join('') + '</select>' : '<span>' + (l.cantidad === 1 ? l.unidad : PLURAL[l.unidad]) + '</span>') + '</td>' +
      '<td class="c-txt"><span class="solo-lector">Texto del cliente: </span>' + esc(l.original) + '</td>' +
      '<td class="c-x"><button type="button" data-quitar="' + k + '" aria-label="Quitar la línea ' + (k + 1) + '"' + dis + '>' + svg(I.no) + '</button></td></tr>';
    if (abierta) {
      var conProd = l.dudas.some(function (d) { return d.tipo === 'producto'; }), tallaD = l.dudas.filter(function (d) { return d.tipo === 'talla'; })[0];
      var pideTalla = tallaD || (l.pideTalla && !l.talla);
      h += '<tr class="duda duda--' + l.estado + '"><td colspan="7"><div class="duda__in"><div class="duda__txt">' + l.dudas.map(function (d) { return '<p>' + esc(d.texto) + '</p>'; }).join('') + '</div><div class="duda__ctl">' +
        (conProd ? '<select class="sel" data-prod="' + k + '" aria-label="Producto para «' + esc(l.original) + '»">' + opcionesProducto(l) + '</select>' : '') +
        (pideTalla ? (l.talla && /-/.test(l.talla) ? '<input type="text" class="talla-l" data-talla="' + k + '" value="' + esc(l.talla) + '" aria-label="Tallas">' :
          '<select class="sel talla" data-talla="' + k + '" aria-label="Talla"><option value="">Talla</option>' + TALLAS.map(function (t) { return '<option' + (String(t) === l.talla ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>') : '') +
        '<button type="button" class="boton boton--principal boton--chico" data-ok="' + k + '">Confirmar</button>' +
        (l.estado === 'no' ? '<button type="button" class="boton boton--borde boton--chico" data-quitar="' + k + '">Quitar línea</button>' : '') +
        '</div><p class="error" id="d-err-' + k + '"></p></div></td></tr>';
    }
    return h;
  }

  function pintaTabla() {
    $('.salida__cont').innerHTML =
      '<table class="tabla-p"><caption class="solo-lector">Líneas del pedido de ' + esc(cliente()) + '</caption>' +
      '<colgroup><col class="k-est"><col class="k-cod"><col><col class="k-can"><col class="k-uni"><col class="k-txt"><col class="k-x"></colgroup>' +
      '<thead><tr><th scope="col">Estado</th><th scope="col">Código</th><th scope="col">Producto</th><th scope="col">Cantidad</th><th scope="col">Unidad</th><th scope="col">Lo que escribió</th><th scope="col"><span class="solo-lector">Quitar</span></th></tr></thead>' +
      lineas.map(function (l, k) { return '<tbody data-l="' + k + '">' + pintaLinea(l, k) + '</tbody>'; }).join('') + '</table>' +
      (notas.length ? '<div class="notas"><b>' + (notas.length > 1 ? 'Notas' : 'Nota') + ' del cliente</b>' + notas.map(function (n) { return '<span>«' + esc(n.texto) + '»</span>'; }).join('') + '</div>' : '') +
      '<div class="salida__pie"></div>';
    $('.resumen').innerHTML = '';
  }

  function pintaResumen() {
    var n = { seguro: 0, revisar: 0, no: 0 };
    lineas.forEach(function (l) { n[l.resuelta ? 'seguro' : l.estado]++; });
    $('.resumen').innerHTML = Object.keys(n).filter(function (k) { return n[k]; }).map(function (k) {
      return '<span class="estado estado--' + k + '">' + svg(I[k]) + n[k] + ' ' + (k === 'seguro' ? (n[k] > 1 ? 'listas' : 'lista') : k === 'revisar' ? 'por revisar' : 'sin encontrar') + '</span>';
    }).join('');
  }

  function pintaPie() {
    var mano = SEG_ABRIR + SEG_LINEA * lineas.length, pie = $('.salida__pie');
    if (!pie) return;
    pie.innerHTML =
      '<dl class="tiempos"><div><dt>A mano (estimado)</dt><dd>' + duracion(mano) + '</dd></div><div class="tiempos__d"><dt>En la demo</dt><dd>' + numero(segundos.toFixed(1)) + ' s</dd></div></dl>' +
      '<div class="acciones"><button type="button" class="boton boton--principal" data-aprobar>Aprobar pedido</button><button type="button" class="boton boton--borde" data-exportar>Exportar</button></div>' +
      '<p class="tiempos__n">Calculamos 1 minuto para abrir el pedido y 30 segundos por línea. Falta sumar tu revisión.</p>' +
      '<p class="error acciones__msg" role="alert"></p>';
    if (aprobado) pintaAprobado();
  }

  function pintaAprobado() {
    var csv = hazCSV();
    $('.salida__pie').innerHTML =
      '<div class="hecho" tabindex="-1"><div class="hecho__cab"><i aria-hidden="true">' + svg(I.seguro) + '</i><div><h4>Pedido aprobado</h4><p>' + esc(cliente()) + ' · ' + lineas.length + (lineas.length > 1 ? ' líneas' : ' línea') + '. Este es el archivo que importarías en tu programa.</p></div></div>' +
      '<pre class="csv" tabindex="0" aria-label="Vista previa del archivo CSV">' + esc(csv.replace(/\r/g, '')) + '</pre>' +
      '<div class="acciones"><button type="button" class="boton boton--principal" data-exportar>Descargar CSV</button><button type="button" class="boton boton--borde" data-otro>Probar otro pedido</button></div></div>';
  }

  function refresca(k) {
    var b = $('tbody[data-l="' + k + '"]');
    if (b) b.innerHTML = pintaLinea(lineas[k], k);
    pintaResumen();
  }

  /* ==================== 5. Acciones ==================== */

  function confirma(k) {
    var l = lineas[k], err = $('#d-err-' + k), sp = $('[data-prod="' + k + '"]'), st = $('[data-talla="' + k + '"]');
    if (sp && !l.producto) { err.textContent = 'Elige un producto o quita la línea.'; sp.focus(); return; }
    if (st) {
      if (!st.value.trim()) { err.textContent = 'Elige la talla.'; st.focus(); return; }
      l.talla = st.value.trim();
    } else if (l.producto.talla && !l.talla) {        // se ha asignado un producto que lleva talla
      l.pideTalla = true; refresca(k);
      $('#d-err-' + k).textContent = 'Este producto lleva talla. Elígela.'; $('[data-talla="' + k + '"]').focus(); return;
    }
    l.resuelta = true; refresca(k);
    var sig = $('[data-ok]'), n = pendientes();
    voz('Línea revisada. ' + (n ? 'Quedan ' + n + '.' : 'Ya puedes aprobar el pedido.'));
    var m = $('.acciones__msg'); if (m) m.textContent = '';
    var foco = sig || $('[data-aprobar]'); if (foco) foco.focus({ preventScroll: true });
  }

  function cambiaProducto(k, codigo) {
    var l = lineas[k];
    l.producto = cat().productos.filter(function (p) { return p.codigo === codigo; })[0] || null;
    if (l.producto && l.producto.unidades.indexOf(l.unidad) < 0) l.unidad = l.producto.unidades[0];
    if (l.producto && !l.producto.talla) l.talla = null;
    refresca(k);
    $('[data-prod="' + k + '"]').focus();
  }

  function quita(k) {
    if (aprobado) return;
    lineas.splice(k, 1);
    if (!lineas.length) { vacio('Has quitado todas las líneas. Procesa el pedido otra vez para recuperarlas.'); $('[data-procesar]').focus(); return; }
    var p = segundos; pintaTabla(); segundos = p; pintaPie(); pintaResumen();
    voz('Línea quitada.');
    var f = $('[data-ok]') || $('[data-aprobar]'); if (f) f.focus({ preventScroll: true });
  }

  function aprueba() {
    var n = pendientes(), msg = $('.acciones__msg');
    var mala = lineas.findIndex(function (l) { return !(l.cantidad > 0); });
    if (mala >= 0) { msg.textContent = 'Hay una línea sin cantidad.'; $('[data-cant="' + mala + '"]').focus(); return; }
    if (n) {
      msg.textContent = n > 1 ? 'Quedan ' + n + ' líneas por revisar. Confírmalas y podrás aprobar.' : 'Queda 1 línea por revisar. Confírmala y podrás aprobar.';
      var d = $('.duda'), foco = $('select, input, button', d);
      d.classList.remove('llama'); void d.offsetWidth; d.classList.add('llama');
      foco.focus({ preventScroll: true }); d.scrollIntoView({ block: 'center', behavior: quieto.matches ? 'auto' : 'smooth' });
      return;
    }
    aprobado = true;
    lineas.forEach(function (l, k) { refresca(k); });
    pintaPie();
    voz('Pedido aprobado.');
    $('.hecho').focus({ preventScroll: true });
    $('.hecho').scrollIntoView({ block: 'nearest', behavior: quieto.matches ? 'auto' : 'smooth' });
  }

  /* ---------- CSV: separado por punto y coma, como espera Excel en España ---------- */
  function celda(v) {
    v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (/^[=+\-@]/.test(v)) v = "'" + v;              // evita que Excel lo tome por una fórmula
    return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function hoy() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function hazCSV() {
    var ped = 'DEMO-' + ('000' + numPedido).slice(-4);
    return ['pedido;fecha;cliente;codigo;descripcion;talla;cantidad;unidad;texto_original'].concat(lineas.map(function (l) {
      return [ped, hoy(), cliente(), l.producto.codigo, l.producto.nombre, l.talla || '', numero(l.cantidad), l.unidad, l.original].map(celda).join(';');
    })).join('\r\n');
  }
  function exporta() {
    if (!aprobado) { $('.acciones__msg').textContent = 'Primero aprueba el pedido. Nada sale sin tu revisión.'; $('[data-aprobar]').focus(); return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + hazCSV()], { type: 'text/csv;charset=utf-8' }));
    a.download = 'pedido_demo_' + ('000' + numPedido).slice(-4) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    voz('Archivo descargado.');
  }

  /* ---------- Cambiar de sector o de ejemplo ---------- */
  function rotulo() {
    var b = $('[data-ver-catalogo]'), n = cat().productos.length;
    b.hidden = !n; b.textContent = (sector === 'tuyo' ? 'Ver tu catálogo (' : 'Ver el catálogo de ejemplo (') + n + ')';
  }
  function muestra() {
    turno++; aprobado = false;
    if (sector === 'tuyo') libre = true;
    // En el móvil la barra de sectores se desliza: deja a la vista el elegido
    var barra = $('.segmentos'), act = $('[data-sec="' + sector + '"]');
    barra.scrollLeft = act.offsetLeft - barra.offsetLeft - (barra.clientWidth - act.offsetWidth) / 2;
    $('.origenes').hidden = sector === 'tuyo';
    $$('[data-sec]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sec === sector); });
    $('.origenes').innerHTML = cat().ejemplos.map(function (e, i) { return '<button type="button" data-ej="' + i + '" aria-pressed="' + (!libre && i === indice) + '">' + e.titulo + '</button>'; }).join('') +
      '<button type="button" data-ej="libre" aria-pressed="' + libre + '">Escribe el tuyo</button>';
    rotulo();
    pintaDoc(); vacio();
  }
  function abreCatalogo() {
    var d = $('.catalogo');
    $('#d-t3').textContent = sector === 'tuyo' ? 'Tu catálogo' : 'Catálogo de ejemplo: ' + cat().nombre;
    $('.catalogo__lista').innerHTML = '<table><thead><tr><th scope="col">Código</th><th scope="col">Producto</th><th scope="col">También lo llaman</th></tr></thead><tbody>' + cat().productos.map(function (p) {
      return '<tr><td>' + esc(p.codigo) + '</td><td><b>' + esc(p.nombre) + '</b><small>' + p.formato + '</small></td><td>' + esc(p.alias.slice(0, 4).join(', ')) + '</td></tr>';
    }).join('') + '</tbody></table>';
    d.showModal(); $('.catalogo__lista').scrollTop = 0;
  }

  raiz.addEventListener('click', function (ev) {
    if (ev.target.matches && ev.target.matches('dialog')) { ev.target.close(); return; }
    var b = ev.target.closest('button'); if (!b) return;
    var d = b.dataset;
    if ('sec' in d) { if (sector === 'tuyo' && d.sec !== 'tuyo') { libre = false; indice = 0; } sector = d.sec; textoLibre = ''; muestra(); }
    else if ('ej' in d) { libre = d.ej === 'libre'; if (!libre) indice = +d.ej; muestra(); $('[data-ej="' + d.ej + '"]').focus(); if (libre && window.innerWidth > 900) $('#d-libre').focus(); }
    else if ('procesar' in d) procesar();
    else if ('sugerir' in d) { textoLibre = cat().sugerencia; if (sector === 'tuyo') textoCatalogo = PROPIO.ejemploCatalogo; pintaDoc(); $('[data-procesar]').focus(); }
    else if ('editar' in d) { turno++; pintaDoc(); vacio(); $('#d-libre').focus(); }
    else if ('ok' in d) confirma(+d.ok);
    else if ('quitar' in d) quita(+d.quitar);
    else if ('aprobar' in d) aprueba();
    else if ('exportar' in d) exporta();
    else if ('otro' in d) {
      if (!libre) indice = (indice + 1) % cat().ejemplos.length;
      muestra(); $('[data-procesar]').focus({ preventScroll: true });
      raiz.scrollIntoView({ behavior: quieto.matches ? 'auto' : 'smooth', block: 'start' });
    }
    else if ('verCatalogo' in d) abreCatalogo();
    else if ('cerrar' in d) $('.catalogo').close();
  });
  raiz.addEventListener('input', function (ev) { if (ev.target.id === 'd-libre') textoLibre = ev.target.value; if (ev.target.id === 'd-propio') textoCatalogo = ev.target.value; });
  raiz.addEventListener('change', function (ev) {
    var t = ev.target, d = t.dataset;
    if ('prod' in d) cambiaProducto(+d.prod, t.value);
    else if ('uni' in d) lineas[+d.uni].unidad = t.value;
    else if ('talla' in d) lineas[+d.talla].talla = t.value || null;
    else if ('cant' in d) {
      var v = parseFloat(t.value.replace(',', '.')), l = lineas[+d.cant];
      if (v > 0) l.cantidad = v; else t.value = l.cantidad;
      var s = $('[data-uni="' + d.cant + '"]');              // "1 caja", "2 cajas"
      if (s) Array.prototype.forEach.call(s.options, function (o) { o.textContent = l.cantidad === 1 ? o.value : PLURAL[o.value]; });
    }
  });
  // Los enlaces "Probar con este sector" de la portada llegan como demo.html?sector=vino
  var pedido = new URLSearchParams(location.search).get('sector');
  if (pedido === 'tuyo' || Object.prototype.hasOwnProperty.call(CATALOGOS, pedido)) sector = pedido;
  muestra();
})();
