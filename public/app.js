/* Samaritano: pantallas de la aplicación */
(function () {
  'use strict';
  var raiz = document.getElementById('panel'), cuenta = document.getElementById('cuenta');
  var yo = null, vista = 'pedidos', productos = [], clientes = [], pedidos = [], pedido = null, cliente = null, editando = null, compartido = '', filtro = '';
  var ausentes = [], cobros = null, alm = null, res = null, diaAlm = '', mesRes = '';
  var CANAL = { mano: 'Añadido a mano', archivo: 'Foto o PDF', WhatsApp: 'WhatsApp', correo: 'Correo' };

  // En Base44 las cuentas las lleva la plataforma: aquí no hay contraseñas, solo el pase que deja al entrar
  var B44 = 'base44' in document.documentElement.dataset, como = '';
  // Al volver de entrar con Google, el permiso viene en la dirección: se guarda y se quita de la vista
  if (B44) (function () {
    var u = new URL(location.href), t = u.searchParams.get('access_token'); if (!t) return;
    ['access_token', 'is_new_user'].forEach(function (k) { u.searchParams.delete(k); });
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    try { localStorage.setItem('base44_access_token', t); localStorage.setItem('token', t); } catch (e) { /* sin sitio donde guardarlo: volverá a pedir entrar */ }
  })();
  function pase() { try { return localStorage.getItem('base44_access_token') || localStorage.getItem('token'); } catch (e) { return null; } }
  function aEntrar() { location.href = '/login?returnTo=' + encodeURIComponent('/app/' + (compartido ? '?texto=' + encodeURIComponent(compartido.slice(0, 1500)) : '')); }

  /* ---------- Ayudas ---------- */
  function esc(t) { return String(t === null || t === undefined ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return raiz.querySelector(s); }
  function num(v) { return v === null || v === undefined ? '' : String(v).replace('.', ','); }
  function plural(u) { var x = yo.unidades.filter(function (y) { return y[0] === u; })[0]; return x ? x[1] : u || ''; }
  function cant(l) { return (l.cantidad === null ? '?' : num(l.cantidad)) + ' ' + (l.cantidad === 1 ? l.unidad || '' : plural(l.unidad)); }
  function prod(c) { return productos.filter(function (p) { return p.codigo === c; })[0]; }
  function dia(t) { var d = new Date(t), h = new Date(); return (d.toDateString() === h.toDateString() ? 'Hoy' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) + ', ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); }
  function voz(t) { document.getElementById('voz').textContent = t; }
  function euros(n) { return n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0€'; }
  function fecha(d) { return new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); }
  function corta(d) { return d.split('-').reverse().join('/'); }
  function mayus(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  // Texto ya escrito, para copiarlo o abrirlo en WhatsApp o en el correo. Nunca se envía solo
  var idTexto = 0;
  function movil(tel) { var n = String(tel || '').replace(/[^\d+]/g, '').replace(/^(\+|00)/, ''); if (n.length === 9) n = '34' + n; return n.length > 9 ? n : ''; }
  function ultimo(d) { return d ? 'Último mensaje: ' + (d === yo.hoy ? 'hoy' : 'el ' + corta(d)) + '.' : 'Se abre con el texto escrito y tú le das a enviar.'; }
  // quien: { tel, mail, que, id, dia }. El botón verde es el canal por el que se habla con ese cliente.
  // Sin teléfono, WhatsApp se abre igual y se elige el contacto
  function mensaje(titulo, t, quien) {
    var q = quien || {}, id = 'm' + (++idTexto), n = movil(q.tel), porCorreo = q.canal === 'correo' || (!n && q.mail);
    var dat = ' data-abre="' + id + '" data-que="' + (q.que || '') + '" data-quien="' + (q.id || '') + '"';
    var wa = '<button type="button" class="boton boton--' + (porCorreo ? 'borde' : 'principal') + ' boton--chico" data-por="wa" data-tel="' + n + '"' + dat + '>Enviar por WhatsApp</button>';
    var ma = '<button type="button" class="boton boton--' + (porCorreo ? 'principal' : 'borde') + ' boton--chico" data-por="mail" data-mail="' + esc(q.mail || '') + '"' + dat + '>Enviar por correo</button>';
    return '<div class="p-resp a-msj"><label for="' + id + '">' + titulo + '</label><textarea id="' + id + '" rows="' + Math.min(12, t.split('\n').length + 1) + '">' + esc(t) + '</textarea><p>' + (porCorreo ? ma + wa : wa + ma) + '<button type="button" class="enlace-p" data-copia="' + id + '">Copiar</button></p><p data-ultimo>' + ultimo(q.dia) + '</p></div>';
  }
  function pestanas(ps) { return '<div class="p-pest">' + ps.map(function (p) { return '<button type="button" data-v="' + p[0] + '"' + (vista === p[0] ? ' aria-current="page"' : '') + '>' + p[1] + '</button>'; }).join('') + '</div>'; }
  function subir(que, titulo, columnas) { return '<details class="p-caja a-uno"><summary>' + titulo + '</summary><form class="a-form" data-f="importa" data-que="' + que + '"><p class="p-nada">' + columnas + '</p><label class="campo-a">Archivo<input type="file" name="archivo" accept=".csv,.txt,.tsv"></label><label class="campo-a">O pégalo aquí<textarea name="texto" rows="4"></textarea></label><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Subir</button></form></details>'; }
  function llano(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function campo(n, t, v, mas) { return '<label class="campo-a">' + t + '<input name="' + n + '" value="' + esc(v) + '" ' + (mas || '') + '></label>'; }
  // Zonas para elegir: las que ya usa la empresa y las cuatro de siempre. También vale escribir otra
  function zonas() { return ['Norte', 'Sur', 'Este', 'Oeste'].concat(clientes.map(function (x) { return x.zona; })).filter(function (z, i, l) { return z && l.indexOf(z) === i; }).map(function (z) { return '<option value="' + esc(z) + '"></option>'; }).join(''); }
  function unidades(e) { return '<option value="">Elige</option>' + yo.unidades.map(function (u) { return '<option value="' + u[0] + '"' + (u[0] === e ? ' selected' : '') + '>' + u[1].charAt(0).toUpperCase() + u[1].slice(1) + '</option>'; }).join(''); }

  function pide(que, datos) {
    var get = datos === undefined, cab = get ? {} : { 'Content-Type': 'application/json' };
    if (B44) { if (!pase()) { aEntrar(); return new Promise(function () {}); } cab.Authorization = 'Bearer ' + pase(); if (como) cab['X-Como'] = como; }
    return fetch((B44 ? '/api/sam/' : '/api/') + que, get ? { headers: cab } : { method: 'POST', headers: cab, body: JSON.stringify(datos) }).then(function (r) {
      return r.json().catch(function () { throw new Error('Algo ha fallado. Prueba otra vez.'); }).then(function (d) {
        if (r.ok) return d;
        if (B44 && r.status === 401) { aEntrar(); return new Promise(function () {}); }
        if (r.status === 401 && que !== 'entrar' && que !== 'yo') { yo = null; pinta(); }
        throw new Error(d.error);
      });
    }, function () { throw new Error('No hay conexión. Comprueba internet y prueba otra vez.'); });
  }
  function error(e) { var x = $('.error'); if (x) { x.textContent = e.message; x.scrollIntoView({ block: 'nearest' }); } else voz(e.message); }
  // Mientras se espera al servidor, el botón queda apagado para no enviar dos veces
  function ocupado(b, t, f) { var antes = b.textContent; b.disabled = true; if (t) b.textContent = t; return f().catch(error).then(function () { if (b.isConnected) { b.disabled = false; b.textContent = antes; } }); }
  function archivo(f) { return new Promise(function (ok, mal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { mal(new Error('No he podido abrir el archivo.')); }; r.readAsArrayBuffer(f); }); }
  // Excel guarda a veces los acentos de otra manera
  function aTexto(b) { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } }
  function aBase64(b) { var u = new Uint8Array(b), t = ''; for (var i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(t); }
  // Las fotos del móvil pesan mucho: se reducen antes de enviarlas
  function reduce(f) {
    if (!/^image\//.test(f.type)) return archivo(f).then(aBase64);
    return new Promise(function (ok, mal) {
      var i = new Image(), u = URL.createObjectURL(f);
      i.onload = function () {
        var k = Math.min(1, 2200 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.88).split(',')[1]);
      };
      i.onerror = function () { URL.revokeObjectURL(u); mal(new Error('No puedo abrir esa foto. Prueba con JPG o PNG.')); };
      i.src = u;
    });
  }
  function guardaArchivo(nombre, t) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }

  /* ---------- Entrar y contraseña ---------- */
  function vEntrar() {
    if (B44) return '<h1 tabindex="-1">No he podido abrir tu cuenta</h1><p class="error" role="alert">' + esc(fallo) + '</p><p><button type="button" class="boton boton--principal" data-otra-vez>Probar otra vez</button></p>';
    return '<h1 tabindex="-1">Inicia sesión</h1><form class="a-form" data-f="entrar">' + campo('correo', 'Correo', '', 'type="email" autocomplete="username" required') + campo('clave', 'Contraseña', '', 'type="password" autocomplete="current-password" required') +
      '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Entrar</button></form><p class="p-nada">¿No recuerdas la contraseña? Pídele una nueva a quien te dio la cuenta.</p>';
  }
  var fallo = '';
  function vSin() { return '<h1 tabindex="-1">Tu cuenta aún no tiene empresa</h1><p class="p-sub">Has entrado con ' + esc(yo.correo) + '.</p><p>Pide a quien te lleva Samaritano que dé acceso a este correo. Si usas otro, sal y entra con él.</p>' + (yo.como ? '<p><button type="button" class="boton boton--borde" data-como="">Volver a las empresas</button></p>' : ''); }
  function fClave(primera) {
    if (B44) return '<p class="p-nada">Te mandamos un enlace al correo para poner una nueva.</p><p><a class="boton boton--borde boton--chico" href="/forgot-password?returnTo=/app/">Cambiar la contraseña</a></p>';
    return '<form class="a-form" data-f="clave">' + campo('actual', primera ? 'La contraseña que te han dado' : 'Contraseña actual', '', 'type="password" autocomplete="current-password" required') +
      '<label class="campo-a">Contraseña nueva<input name="nueva" type="password" autocomplete="new-password" minlength="10" required><small>Al menos 10 caracteres.</small></label><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Guardar contraseña</button></form>';
  }

  var P_PED = [['pedidos', 'Pedidos'], ['resumen', 'Resumen del mes']], P_ALM = [['almacen', 'Picking'], ['rutas', 'Expediciones'], ['recepcion', 'Recepción'], ['sitios', 'Ubicaciones'], ['reponer', 'Stock']], P_CLI = [['clientes', 'Clientes'], ['ausentes', 'Sin pedir']];
  /* ---------- Pedidos ---------- */
  function chapa(p) {
    if (p.estado === 'aprobado') return '<span class="estado estado--seguro">' + (p.exportado ? 'Descargado' : 'Aprobado') + '</span>';
    if (p.estado === 'descartado') return '<span class="estado estado--gris">Descartado</span>';
    return p.dudas ? '<span class="estado estado--revisar">' + p.dudas + ' por mirar</span>' : '<span class="estado estado--seguro">Listo</span>';
  }
  function dudas(p) { return p.lineas.filter(function (l) { return l.duda || !l.codigo; }).length; }
  function vPedidos() {
    if (!productos.length) return '<h1 tabindex="-1">Empieza por tu catálogo</h1><p class="p-sub">Necesito saber qué vendes para reconocer los productos en los pedidos.</p><button type="button" class="boton boton--principal" data-v="catalogo">Subir mi catálogo</button>';
    var nuevos = pedidos.filter(function (p) { return p.estado === 'nuevo'; }).length, listos = pedidos.filter(function (p) { return p.estado === 'aprobado' && !p.exportado; }).length;
    return pestanas(P_PED) + '<div class="a-cab"><div><h1 tabindex="-1">Pedidos</h1><p class="p-sub">' + (nuevos ? nuevos + ' por revisar' : 'Nada por revisar') + (listos ? '. ' + listos + (listos === 1 ? ' aprobado sin descargar' : ' aprobados sin descargar') : '') + '.</p></div><div><button type="button" class="boton boton--principal" data-v="nuevo">Añadir un pedido</button>' + (listos ? '<button type="button" class="boton boton--borde" data-exporta>Descargar aprobados</button>' : '') + '</div></div><p class="error" role="alert"></p>' +
      (pedidos.length ? '<div class="p-correo"><ul class="p-lista" aria-label="Pedidos">' + pedidos.map(function (p) {
        return '<li><button type="button" data-pedido="' + p.id + '"' + (pedido && pedido.id === p.id ? ' aria-current="true"' : '') + '><b>' + esc(p.cliente || p.de || 'Sin cliente') + '</b><time>' + dia(p.creado) + '</time><span>' + (CANAL[p.canal] || esc(p.canal)) + '</span>' + chapa(p) + '</button></li>';
      }).join('') + '</ul>' + (pedido ? vPedido() : '<div class="p-vacio"><p>Elige un pedido de la lista.</p></div>') + '</div>' : '<div class="p-vacio"><p>Aún no hay pedidos.</p></div>');
  }
  function editor(l) {
    var n = l && l.id, ops = l && l.opciones ? l.opciones.map(prod).filter(Boolean) : [], resto = productos.filter(function (p) { return ops.indexOf(p) < 0; });
    function op(p) { return '<option value="' + esc(p.codigo) + '"' + (l && p.codigo === l.codigo ? ' selected' : '') + '>' + esc(p.codigo + ' · ' + p.nombre) + '</option>'; }
    return '<form class="p-editor" data-f="linea" data-id="' + (n || '') + '"><label>Producto<select class="sel" name="codigo" required><option value="">Elige un producto</option>' + (ops.length ? '<optgroup label="Se parecen">' + ops.map(op).join('') + '</optgroup><optgroup label="Todo el catálogo">' + resto.map(op).join('') + '</optgroup>' : resto.map(op).join('')) + '</select></label>' +
      '<label>Cantidad<input class="p-num" name="cantidad" inputmode="decimal" autocomplete="off" required value="' + (l ? num(l.cantidad) : '') + '"></label><label>Unidad<select class="sel" name="unidad" required>' + unidades(l && l.unidad) + '</select></label>' +
      '<div><button type="submit" class="boton boton--principal boton--chico">' + (n ? (l.duda ? 'Confirmar' : 'Guardar') : 'Añadir') + '</button>' + (n && l.duda ? '' : '<button type="button" class="boton boton--borde boton--chico" data-cancela>Cancelar</button>') + (n ? '<button type="button" class="enlace-p" data-quita="' + n + '">Quitar del pedido</button>' : '') + '</div></form>';
  }
  function vLinea(l) {
    var p = prod(l.codigo), abre = pedido.estado === 'nuevo';
    return '<li class="p-linea"><span class="p-cod">' + esc(l.codigo || '—') + '</span><span class="p-prod"><b>' + esc(p ? p.nombre : l.codigo ? 'Ya no está en el catálogo' : 'Sin identificar') + '</b><small>«' + esc(l.original) + '»</small></span><span class="p-cant">' + esc(cant(l)) + (l.importe !== null ? '<small class="a-eur">' + euros(l.importe) + '</small>' : '') +
      (abre && !l.duda && editando !== l.id ? '<button type="button" class="enlace-p p-cambia" data-edita="' + l.id + '" aria-label="Cambiar ' + esc(p ? p.nombre : l.original) + '">Cambiar</button>' : '') + '</span>' + (abre && l.duda ? '<p class="p-duda">' + esc(l.duda) + '</p>' : '') + (l.avisos.length || l.tarifa ? '<p class="a-nota">' + l.avisos.map(function (a) { return '<b>' + esc(a) + '</b> '; }).join('') + (l.tarifa ? 'Precio ' + esc(l.tarifa.replace(/^precio /, '')) + '.' : '') + '</p>' : '') + (abre && (l.duda || !p || editando === l.id) ? editor(l) : '') + '</li>';
  }
  // La foto o el PDF. En Base44 se pide una dirección que caduca
  function original(p, en) { return B44 ? 'data-original="' + en + '"' : en + '="/api/archivo?id=' + p.id + '"'; }
  function vPedido() {
    var p = pedido, abre = p.estado === 'nuevo', c = clientes.filter(function (x) { return x.id === p.cliente_id; })[0];
    return '<article class="p-pedido"><header><div><h2 tabindex="-1">Pedido ' + p.id + '</h2><p>' + (CANAL[p.canal] || esc(p.canal)) + (p.de ? ' · ' + esc(p.de) : '') + ' · ' + dia(p.creado) + '</p></div>' + chapa({ estado: p.estado, exportado: p.exportado, dudas: dudas(p) }) +
      (abre ? '<label class="campo-a">Cliente<select class="sel" data-cliente-de><option value="">Elige el cliente</option>' + clientes.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.cliente_id ? ' selected' : '') + '>' + esc(x.nombre) + '</option>'; }).join('') + '</select></label>' : '<p><b>' + esc(c ? c.nombre : 'Sin cliente') + '</b></p>') + (abre ? '<label class="campo-a a-dia">Entrega<input type="date" data-entrega value="' + esc(p.entrega || '') + '"></label>' : p.entrega ? '<p>Entrega: ' + corta(p.entrega) + '</p>' : '') + (c && c.nota ? '<p class="p-notita">Nota: ' + esc(c.nota) + '</p>' : '') + '</header>' +
      (p.aviso ? '<p class="p-duda p-duda--sola">' + esc(p.aviso) + '</p>' : '') + (p.vencido && abre ? '<p class="p-duda p-duda--sola">Debe ' + euros(p.vencido) + ' ya vencidos.</p>' : '') +
      '<details class="p-original" open><summary>Lo que ha llegado</summary>' + (p.tipo === 'application/pdf' ? '<p class="a-pie"><a ' + original(p, 'href') + ' target="_blank" rel="noopener">Abrir el PDF original</a></p>' : p.tipo ? '<a ' + original(p, 'href') + ' target="_blank" rel="noopener"><img class="a-foto" ' + original(p, 'src') + ' alt="Foto del pedido original"></a>' : '') + '<pre tabindex="0">' + esc(p.texto.replace(/\t/g, '   ')) + '</pre></details>' +
      '<ul class="p-lineas">' + p.lineas.map(vLinea).join('') + '</ul>' + (abre ? '<div class="p-otro">' + (editando === 'mas' ? editor(null) : '<button type="button" class="enlace-p" data-edita="mas">Añadir un producto</button>') + '</div>' : '') +
      (p.habituales.length ? '<div class="p-resp a-suele"><h3>Otras veces pide</h3><ul>' + p.habituales.map(function (h) { return '<li><button type="button" class="boton boton--borde boton--chico" data-suele="' + esc(h.codigo) + '" data-n="' + h.cantidad + '" data-u="' + h.unidad + '">Añadir ' + esc(cant(h) + ' de ' + (prod(h.codigo) || { nombre: h.codigo }).nombre) + '</button></li>'; }).join('') + '</ul></div>' : '') +
      '<p class="p-resp a-total">' + (p.total === null ? 'Sin total: hay líneas sin precio.' : 'Total sin IVA <b>' + euros(p.total) + '</b>') + '</p>' + (p.estado === 'descartado' ? '' : mensaje('Respuesta para el cliente', p.respuesta, { tel: (p.canal === 'WhatsApp' && p.de) || (c && c.telefono), mail: (p.canal === 'correo' && p.de) || (c && c.correo), canal: p.canal, que: 'pedido', id: p.id, dia: p.respondido })) +
      '<footer>' + (abre ? '<button type="button" class="boton boton--principal" data-hace="aprobar">Aprobar pedido</button><button type="button" class="enlace-p" data-hace="descartar">Descartar</button>' : (p.estado === 'aprobado' ? '<button type="button" class="boton boton--principal" data-exporta="' + p.id + '">Descargar este pedido</button>' : '') + '<button type="button" class="boton boton--borde" data-hace="reabrir">Volver a abrirlo</button><button type="button" class="enlace-p" data-borra="pedido/borrar" data-id="' + p.id + '">Borrar</button>') + '</footer></article>';
  }
  function vNuevo() {
    return '<h1 tabindex="-1">Añadir un pedido</h1><p class="p-sub">Pega el mensaje tal como te ha llegado' + (yo.ia ? ', o sube la foto o el PDF' : '') + '.</p><form class="p-caja p-nuevo a-form" data-f="nuevo"><label class="campo-a">Cliente<select class="sel" name="cliente_id"><option value="">Lo elijo después</option>' + clientes.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo-a">Pedido<textarea name="texto" rows="7" maxlength="20000" placeholder="Ponme 3 cajas de… y 2 de…">' + esc(compartido) + '</textarea></label>' + (yo.ia ? '<label class="campo-a">Foto o PDF<input type="file" name="archivo" accept="image/jpeg,image/png,image/webp,application/pdf"></label>' : '<p class="a-aviso">La IA no está activada. Por ahora solo se leen textos, con reglas sencillas.</p>') +
      '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Leer el pedido</button></form>';
  }

  /* ---------- Catálogo y clientes ---------- */
  function vCatalogo() {
    var ps = productos.filter(function (p) { return !filtro || llano(p.codigo + ' ' + p.nombre).indexOf(llano(filtro)) >= 0; });
    return '<div class="a-cab"><div><h1 tabindex="-1">Catálogo</h1><p class="p-sub">' + productos.length + (productos.length === 1 ? ' producto' : ' productos') + '</p></div></div><details class="p-caja"' + (productos.length ? '' : ' open') + '><summary>Subir productos desde Excel</summary><form class="a-form" data-f="importa" data-que="productos"><p class="p-nada">Guarda la hoja como CSV, o copia las celdas y pégalas aquí. Columnas: código, nombre, unidad, unidades por caja y precio. Con títulos en la primera fila, también coste, stock, mínimo, reponer y proveedor. Solo el código y el nombre son obligatorios. Lo que dejes vacío no cambia.</p>' +
      '<label class="campo-a">Archivo<input type="file" name="archivo" accept=".csv,.txt,.tsv"></label><label class="campo-a">O pégalo aquí<textarea name="texto" rows="5"></textarea></label>' + (productos.length ? '<p class="p-nada"><label><input type="checkbox" name="sustituir"> Borrar los productos de ahora y dejar solo estos</label></p>' : '') + '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Subir productos</button></form></details>' +
      '<details class="p-caja a-uno"' + (editando ? ' open' : '') + '><summary>' + (editando ? 'Cambiar ' + esc(editando.codigo) : 'Añadir un producto') + '</summary><form class="a-form" data-f="producto"><div class="a-datos">' + campo('codigo', 'Código', editando ? editando.codigo : '', 'required maxlength="60"' + (editando ? ' readonly' : '')) + campo('nombre', 'Nombre', editando ? editando.nombre : '', 'required maxlength="200"') + '<label class="campo-a">Unidad<select class="sel" name="unidad">' + unidades(editando && editando.unidad) + '</select></label>' + campo('por_caja', 'Unidades por caja', editando ? num(editando.por_caja) : '', 'inputmode="decimal"') + campo('precio', 'Precio sin IVA', editando ? num(editando.precio) : '', 'inputmode="decimal"') + campo('coste', 'Lo que te cuesta', editando ? num(editando.coste) : '', 'inputmode="decimal"') + campo('stock', 'Existencias', editando ? num(editando.stock) : '', 'inputmode="decimal"') + campo('minimo', 'Avisar si quedan', editando ? num(editando.minimo) : '', 'inputmode="decimal"') + campo('reponer', 'Reponer hasta', editando ? num(editando.reponer) : '', 'inputmode="decimal"') + campo('proveedor', 'Proveedor', editando ? editando.proveedor : '', 'maxlength="120"') + campo('oferta', 'Precio de oferta', editando ? num(editando.oferta) : '', 'inputmode="decimal"') + campo('oferta_hasta', 'Oferta hasta', editando ? editando.oferta_hasta || '' : '', 'type="date"') + '</div><p class="p-nada">El precio, el coste y las existencias van en la unidad del producto. Si dejas las existencias vacías, no se controlan.</p><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Guardar</button></form></details>' +
      (productos.length ? '<label class="campo-a">Buscar<input type="search" data-filtro value="' + esc(filtro) + '" autocomplete="off"></label><div class="a-tabla" data-lista>' + tablaP(ps) + '</div>' : '');
  }
  function tablaP(ps) {
    return ps.length ? '<table class="p-tabla"><thead><tr><th scope="col">Código</th><th scope="col">Nombre</th><th scope="col">Unidad</th><th scope="col">Precio</th><th scope="col"><span class="solo-lector">Acciones</span></th></tr></thead><tbody>' + ps.slice(0, 200).map(function (p) { return '<tr><td>' + esc(p.codigo) + '</td><td><b>' + esc(p.nombre) + '</b></td><td>' + esc(p.unidad || '') + (p.stock === null ? '' : '<small class="a-hay' + (p.stock <= (p.minimo || 0) ? ' a-poco' : '') + '">Hay ' + num(p.stock) + '</small>') + '</td><td>' + (p.precio === null ? '' : num(p.precio) + '\u00a0€') + '</td><td><button type="button" class="enlace-p" data-producto="' + esc(p.codigo) + '" aria-label="Cambiar ' + esc(p.nombre) + '">Cambiar</button><button type="button" class="enlace-p" data-borra="productos/borrar" data-codigo="' + esc(p.codigo) + '" aria-label="Borrar ' + esc(p.nombre) + '">Borrar</button></td></tr>'; }).join('') + '</tbody></table>' + (ps.length > 200 ? '<p class="p-nada">Salen los 200 primeros. Busca para ver los demás.</p>' : '') : '<p class="p-nada">No hay ninguno con ese nombre.</p>';
  }
  function vClientes() {
    var c = cliente;
    return pestanas(P_CLI) + '<div class="a-cab"><div><h1 tabindex="-1">Clientes</h1><p class="p-sub">El teléfono y el correo sirven para reconocer quién hace cada pedido.</p></div><div><button type="button" class="boton boton--principal" data-cliente="0">Añadir un cliente</button></div></div>' +
      '<div class="p-dos p-dos--ancha"><div>' + (clientes.length ? '<ul class="p-lista" aria-label="Clientes">' + clientes.map(function (x) { return '<li><button type="button" data-cliente="' + x.id + '"' + (c && c.id === x.id ? ' aria-current="true"' : '') + '><b>' + esc(x.nombre) + '</b><time>' + (x.ultimo ? dia(x.ultimo) : '') + '</time><span>' + esc(x.telefono || x.correo || 'Sin teléfono ni correo') + '</span></button></li>'; }).join('') + '</ul>' : '<div class="p-vacio"><p>Aún no hay clientes.</p></div>') +
      subir('clientes', 'Subir clientes desde Excel', 'Columnas: código, nombre, teléfono y correo. Con títulos en la primera fila, también descuento, zona, dirección, parada, ubicación, desde y hasta.') + subir('precios', 'Subir precios por cliente', 'Columnas: cliente, código del producto y precio.') + '</div>' +
      (c ? '<section class="p-caja"><h2 tabindex="-1">' + esc(c.id ? c.nombre : 'Cliente nuevo') + '</h2><form class="a-form" data-f="cliente">' + campo('nombre', 'Nombre', c.nombre, 'required maxlength="120"') + campo('codigo', 'Código en tu programa', c.codigo, 'maxlength="60"') + campo('telefono', 'Teléfono', c.telefono, 'type="tel" maxlength="30"') + campo('correo', 'Correo', c.correo, 'type="email" maxlength="200"') + '<div class="a-datos">' + campo('descuento', 'Descuento (%)', num(c.descuento || ''), 'inputmode="decimal"') + campo('zona', 'Zona de reparto', c.zona, 'maxlength="60" list="zonas" placeholder="Norte, Sur…"') + '<datalist id="zonas">' + zonas() + '</datalist>' + campo('parada', 'Orden en la ruta', num(c.parada), 'inputmode="numeric"') + '</div>' + campo('direccion', 'Dirección, con el pueblo o la ciudad', c.direccion, 'maxlength="200"') + campo('ubicacion', 'Ubicación en el mapa', c.lat === null || c.lat === undefined ? '' : c.lat + ', ' + c.lon, 'maxlength="1000" placeholder="39.4699, -0.3763"') + '<p class="p-nada">Con esto calculo la mejor ruta. <button type="button" class="enlace-p" data-mapa>Buscar la dirección en Google Maps</button>. Allí, botón derecho en el sitio, copia los dos números y pégalos aquí.</p><div class="a-datos">' + campo('desde', 'Recibe desde', c.desde, 'type="time"') + campo('hasta', 'Recibe hasta', c.hasta, 'type="time"') + '</div>' + '<label class="campo-a">Nota<textarea name="nota" rows="2" maxlength="500">' + esc(c.nota) + '</textarea></label><p class="error" role="alert"></p><div class="p-pie"><button class="boton boton--principal" type="submit">Guardar</button>' + (c.id ? '<button type="button" class="enlace-p" data-borra="clientes/borrar" data-id="' + c.id + '">Borrar cliente</button>' : '') + '</div></form>' +
        (c.id ? '<div class="p-resp"><h3>Sus precios</h3>' + (c.precios && c.precios.length ? '<ul class="p-registro">' + c.precios.map(function (x) { return '<li><span>' + esc((prod(x.codigo) || { nombre: x.codigo }).nombre) + ' a <b>' + euros(x.precio) + '</b></span><button type="button" class="enlace-p" data-sinprecio="' + esc(x.codigo) + '">Quitar</button></li>'; }).join('') + '</ul>' : '<p>Paga la tarifa general' + (c.descuento ? ' con un ' + num(c.descuento) + ' % menos' : '') + '.</p>') +
          '<form class="a-form" data-f="precio"><div class="a-datos"><label class="campo-a">Producto<select class="sel" name="codigo" required><option value="">Elige</option>' + productos.map(function (p) { return '<option value="' + esc(p.codigo) + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select></label>' + campo('precio', 'Su precio', '', 'inputmode="decimal" required') + '</div><p class="error" role="alert"></p><button class="boton boton--borde boton--chico" type="submit">Guardar precio</button></form></div>' +
          (c.ultimo ? '<div class="p-resp"><button type="button" class="boton boton--borde boton--chico" data-repite="' + c.id + '">Repetir su último pedido</button></div>' : '') : '') +
        (c.alias && c.alias.length ? '<div class="p-resp"><h3>Cómo llama a los productos</h3><ul class="p-registro">' + c.alias.map(function (a) { return '<li><span>«' + esc(a.dice) + '» es <b>' + esc((prod(a.codigo) || { nombre: a.codigo }).nombre) + '</b></span><button type="button" class="enlace-p" data-olvida="' + a.id + '">Olvidar</button></li>'; }).join('') + '</ul></div>' : '') + '</section>' : '') + '</div>';
  }

  function vAusentes() {
    return pestanas(P_CLI) + '<h1 tabindex="-1">Sin pedir</h1><p class="p-sub">Clientes que ya tendrían que haber pedido, según su ritmo.</p>' + (ausentes.length ? '<div class="p-dos">' + ausentes.map(function (c) { return '<section class="p-caja"><h2>' + esc(c.nombre) + '</h2><p class="p-nada">Pide cada ' + (c.cada === 1 ? 'día' : c.cada + ' días') + '. Lleva ' + c.van + ' sin pedir.</p>' + mensaje('Mensaje', c.mensaje, { tel: c.telefono, mail: c.correo, que: 'pedir', id: c.id, dia: c.avisado }) + '</section>'; }).join('') + '</div>' : '<div class="p-vacio"><p>Nadie se retrasa. Hacen falta tres pedidos aprobados de un cliente para conocer su ritmo.</p></div>');
  }

  /* ---------- Cobros ---------- */
  function vCobros() {
    var k = cobros;
    return '<div class="a-cab"><div><h1 tabindex="-1">Cobros</h1><p class="p-sub">Apunta aquí tus facturas y verás quién te debe.</p></div></div><dl class="p-cifras a-cifras"><div><dt>Te deben</dt><dd>' + euros(k.debe) + '</dd></div><div><dt>Ya vencido</dt><dd>' + euros(k.vencido) + '</dd></div></dl><p class="error" role="alert"></p>' +
      (k.clientes.length ? '<div class="p-dos">' + k.clientes.map(function (c) {
        return '<section class="p-caja"><h2>' + esc(c.nombre) + '</h2><p class="p-nada">Debe ' + euros(c.debe) + (c.vencido ? ', con ' + euros(c.vencido) + ' vencidos' : '') + '</p><ul class="p-registro">' + c.facturas.map(function (f) { return '<li><span><b>' + esc(f.numero) + ', ' + euros(f.importe) + '</b><span class="' + (f.dias > 0 ? 'a-mal' : '') + '">' + (f.dias > 0 ? 'Venció hace ' + f.dias + (f.dias === 1 ? ' día' : ' días') : f.dias === 0 ? 'Vence hoy' : 'Vence el ' + corta(f.vence)) + '</span></span><span class="a-fin"><button type="button" class="enlace-p" data-cobrada="' + f.id + '" aria-label="Cobrada ' + esc(f.numero) + '">Cobrada</button><button type="button" class="enlace-p" data-borra="facturas/borrar" data-id="' + f.id + '" aria-label="Borrar ' + esc(f.numero) + '">Borrar</button></span></li>'; }).join('') + '</ul>' + (c.mensaje ? mensaje('Recordatorio', c.mensaje, { tel: c.telefono, mail: c.correo, que: 'cobro', id: c.id, dia: c.recordado }) : '') + '</section>';
      }).join('') + '</div>' : '<div class="p-vacio"><p>No hay nada pendiente de cobro.</p></div>') +
      '<details class="p-caja a-uno"' + (k.clientes.length || k.cobradas.length ? '' : ' open') + '><summary>Añadir una factura</summary><form class="a-form" data-f="factura"><div class="a-datos"><label class="campo-a">Cliente<select class="sel" name="cliente_id" required><option value="">Elige</option>' + clientes.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>'; }).join('') + '</select></label>' + campo('numero', 'Número', '', 'required maxlength="60"') + campo('importe', 'Importe con IVA', '', 'required inputmode="decimal"') + campo('vence', 'Vence el', '', 'required type="date"') + '</div><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Guardar</button></form></details>' + subir('facturas', 'Subir facturas desde Excel', 'Columnas: número, cliente, importe y vencimiento. El cliente puede ser su código o su nombre, y tiene que estar ya en Clientes.') +
      (k.cobradas.length ? '<details class="p-caja a-uno"><summary>Cobradas hace poco</summary><ul class="p-registro">' + k.cobradas.map(function (f) { return '<li><span><b>' + esc(f.numero) + ', ' + euros(f.importe) + '</b><span>' + esc(f.nombre) + ', el ' + corta(f.cobrada) + '</span></span><button type="button" class="enlace-p" data-cobrada="' + f.id + '" data-no="1">Deshacer</button></li>'; }).join('') + '</ul></details>' : '');
  }

  /* ---------- Almacén ---------- */
  var zonaVe = null, miOrden = false, sit = null, guardado = null;
  function cabAlm(titulo, sub, conDia) {
    return pestanas(P_ALM) + '<div class="a-cab"><div><h1 tabindex="-1">' + titulo + '</h1><p class="p-sub">' + sub + '</p></div>' + (conDia ? '<div class="p-pie a-elige"><label class="campo-a">Día de entrega<input type="date" data-dia value="' + alm.dia + '"></label><button type="button" class="boton boton--borde" data-imprime>Imprimir</button></div>' : '') + '</div>' +
      (conDia && alm.dias.filter(function (d) { return d.dia !== alm.dia; }).length ? '<p class="p-pie a-dias">Otros días con pedidos: ' + alm.dias.filter(function (d) { return d.dia !== alm.dia; }).map(function (d) { return '<button type="button" class="enlace-p" data-irdia="' + d.dia + '">' + corta(d.dia) + ' (' + d.n + ')</button>'; }).join('') + '</p>' : '') + '<p class="error" role="alert"></p>';
  }
  var VACIO = '<div class="p-vacio"><p>No hay pedidos aprobados para ese día.</p></div>';
  function vAlmacen() {
    return cabAlm('Picking', mayus(fecha(alm.dia)), 1) + (alm.hoja.length ? '<ul class="p-lista a-hoja">' + alm.hoja.map(function (h) { return '<li>' + (alm.pasillos ? '<em class="l-hueco">' + (h.hueco || '—') + '</em>' : '') + '<span><b>' + esc(h.nombre) + '</b><small>' + esc(h.codigo) + ' · ' + h.para.map(function (x) { return esc(x[0]) + ' (' + num(x[1]) + ')'; }).join(', ') + (h.caduca ? ' · Coge antes lo que caduca el ' + corta(h.caduca) : '') + '</small></span><strong>' + esc(cant({ cantidad: h.total, unidad: h.unidad })) + '</strong></li>'; }).join('') + '</ul>' : VACIO);
  }
  function ajusteRuta() {
    return '<details class="p-caja a-uno l-ajuste"' + (alm.base ? '' : ' open') + '><summary>' + (alm.base ? 'Ajustes del reparto' : 'Pon de dónde sale la furgoneta y te calculo la ruta') + '</summary><form class="a-form" data-f="reparto">' + campo('ubicacion', 'Ubicación del almacén', alm.base, 'maxlength="1000" placeholder="39.4699, -0.3763"') + '<p class="p-nada">En Google Maps, pulsa con el botón derecho en el sitio y copia los dos números de arriba. También vale el enlace largo. Haz lo mismo en la ficha de cada cliente.</p><div class="a-datos">' + campo('sale', 'Hora de salida', alm.sale, 'type="time" required') + campo('caben', 'Bultos que caben', num(alm.caben), 'inputmode="numeric"') + '</div><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Guardar</button></form></details>';
  }
  function vRutas() {
    if (!alm.rutas.some(function (r) { return r.zona === zonaVe; })) zonaVe = alm.rutas.length ? alm.rutas[0].zona : null;
    var hay = alm.rutas.some(function (r) { return r.calculada && r.conOrden; });
    return cabAlm('Expediciones', mayus(fecha(alm.dia)), 1) + (alm.base ? '' : ajusteRuta()) + (alm.rutas.length ? (hay ? '<p class="p-pie l-orden"><button type="button" class="boton boton--borde boton--chico" data-orden="' + (alm.mio ? '' : '1') + '">' + (alm.mio ? 'Calcular el mejor orden' : 'Usar mi orden') + '</button></p>' : '') + (alm.rutas.length > 1 ? '<div class="l-zonas" role="group" aria-label="Zona">' + alm.rutas.map(function (r, i) { return '<button type="button" data-verzona="' + i + '" aria-pressed="' + (r.zona === zonaVe) + '">' + esc(r.zona || 'Sin zona') + ' <i>' + r.paradas.length + '</i></button>'; }).join('') + '</div>' : '') + '<div class="p-rutas">' + alm.rutas.map(function (r) {
      var tarde = r.paradas.filter(function (p) { return p.tarde; });
      return '<section class="p-caja' + (r.zona === zonaVe ? '' : ' l-oculta') + '"><div class="l-resumen"><h2>' + esc(r.zona || 'Sin zona') + '</h2><p class="p-nada">' + [r.paradas.length + (r.paradas.length === 1 ? ' parada' : ' paradas'), r.bultos + (r.bultos === 1 ? ' bulto' : ' bultos')].concat(r.calculada ? ['unos ' + r.km + ' km', 'vuelta sobre las ' + r.vuelve] : []).concat(r.paradas.some(function (p) { return p.entregado; }) ? [r.paradas.filter(function (p) { return p.entregado; }).length + ' de ' + r.paradas.length + ' entregadas'] : []).join(' · ') + '</p>' +
        (r.menos > 0 ? '<p class="a-aviso a-ok">Unos ' + r.menos + ' km menos que con tu orden.</p>' : '') +
        (alm.caben && r.bultos > alm.caben ? '<p class="a-aviso">No cabe todo: entran ' + num(alm.caben) + ' bultos. Haz dos viajes o pasa un cliente a otra zona.</p>' : '') +
        (tarde.length ? '<p class="a-aviso">' + tarde.map(function (p) { return esc(p.nombre) + ': llegas ' + p.tarde + ' min tarde.'; }).join(' ') + (r.antes ? ' Saliendo a las ' + r.antes + ' llegas a todos.' : '') + '</p>' : '') +
        (r.luego ? '<p class="a-aviso a-ok">Puedes salir a las ' + r.luego + ' y llegas igual: el primero aún no recibe.</p>' : '') +
        (r.calculada && r.sin ? '<p class="a-aviso">' + (r.sin === 1 ? 'Hay un cliente sin ubicación. Va' : 'Hay ' + r.sin + ' clientes sin ubicación. Van') + ' al final, sin hora.</p>' : '') + r.plano +
        (r.maps.length ? '<p class="p-pie">' + r.maps.map(function (m, i) { return '<a class="boton boton--principal boton--chico" href="' + esc(m) + '" target="_blank" rel="noopener">Abrir en Google Maps' + (r.maps.length > 1 ? ', tramo ' + (i + 1) : '') + '</a>'; }).join('') + '</p>' : '') +
        (r.paradas.length > 1 ? '<details class="p-porque l-carga"><summary>Hoja de carga (LIFO)</summary><p class="p-nada">Lo último que entregas va primero, al fondo. Así cada parada queda a mano en la puerta. Lo que pesa, abajo.</p><ol>' + r.paradas.slice().reverse().map(function (p, i) { return '<li><b>' + esc(p.nombre) + '</b> <span>' + p.bultos + (p.bultos === 1 ? ' bulto' : ' bultos') + (i === 0 ? ', al fondo' : i === r.paradas.length - 1 ? ', junto a la puerta' : '') + '</span><small>' + p.lineas.map(esc).join(', ') + '</small></li>'; }).join('') + '</ol></details>' : '') +
        '<details class="p-porque"><summary>Mensaje para el repartidor</summary>' + mensaje('Mensaje para el repartidor', r.mensaje) + '</details>' + '</div><ol class="a-paradas">' + r.paradas.map(function (p) { return '<li' + (p.entregado ? ' class="l-hecho"' : '') + '><b>' + (p.llega ? '<time>' + p.llega + '</time> ' : '') + esc(p.nombre) + '</b>' + (p.direccion ? '<span>' + esc(p.direccion) + '</span>' : '') + (p.recibe ? '<span>' + p.recibe + (p.espera > 4 && !(r.luego && p === r.paradas[0]) ? '. Esperas ' + p.espera + ' min' : '') + '</span>' : '') + (p.nota ? '<span class="p-notita">Nota: ' + esc(p.nota) + '</span>' : '') + '<small>' + p.bultos + (p.bultos === 1 ? ' bulto: ' : ' bultos: ') + p.lineas.map(esc).join(', ') + '</small>' + (p.entregado || p.incidencia ? '<p class="l-estado' + (p.incidencia ? ' l-mal' : '') + '"><span>' + (p.entregado ? 'Entregado, ' + dia(p.entregado) : 'No entregado') + (p.incidencia ? '. ' + esc(p.incidencia) : '') + '</span><button type="button" class="enlace-p" data-entrega-de="' + p.pedidos.join() + '" data-no="1" aria-label="Deshacer la entrega de ' + esc(p.nombre) + '">Deshacer</button></p>' :
          '<p class="l-acciones"><button type="button" class="boton boton--borde boton--chico" data-entrega-de="' + p.pedidos.join() + '" aria-label="Entregado: ' + esc(p.nombre) + '">Entregado</button></p>') + '<details class="p-porque l-mas"><summary aria-label="Gestionar ' + esc(p.nombre) + '">Gestionar</summary>' + '<button type="button" class="enlace-p p-pie" data-por="wa" data-tel="' + movil(p.telefono) + '" data-texto="' + esc(p.aviso) + '" aria-label="Avisar a ' + esc(p.nombre) + ' por WhatsApp">Avisar por WhatsApp</button>' + (p.ir ? '<a class="enlace-p" href="' + esc(p.ir) + '" target="_blank" rel="noopener" aria-label="Cómo llegar a ' + esc(p.nombre) + '">Cómo llegar</a>' : '') + (p.entregado || p.incidencia ? '' : '<details class="p-porque"><summary>Registrar incidencia</summary><form class="a-form" data-f="incidencia" data-pedidos="' + p.pedidos.join() + '">' + campo('incidencia', 'Qué ha pasado', '', 'required maxlength="300" placeholder="Falta una caja, estaba cerrado…"') + '<label class="l-check"><input type="checkbox" name="entregado"> Lo demás sí se ha entregado</label><p class="error" role="alert"></p><button class="boton boton--borde boton--chico" type="submit">Guardar</button></form></details>') + '</details></li>'; }).join('') + '</ol></section>';
    }).join('') + '</div><p class="p-nada a-pista">La zona, la ubicación y las horas a las que recibe se ponen en la ficha de cada cliente. Los kilómetros y las horas son aproximados y no cuentan el tráfico.</p>' : VACIO) + (alm.base ? ajusteRuta() : '');
  }
  /* Recepción: apuntar lo que llega y saber en qué hueco va */
  function vRecepcion() {
    var x = sit;
    return cabAlm('Recepción', x.pasillos ? 'Apunta lo que llega y te digo en qué hueco va.' : 'Apunta lo que llega. Si pones las medidas del almacén en Ubicaciones, te digo en qué hueco va.') +
      (guardado ? '<p class="a-aviso a-ok" role="status">' + (guardado.hueco ? 'Guarda ' + esc(guardado.nombre) + ' en <b>' + guardado.hueco + '</b>.' + (guardado.nuevo ? ' Es su sitio nuevo.' : ' Lo que ya había, delante: que salga antes.') : 'No queda ningún hueco libre para ' + esc(guardado.nombre) + '.') + '</p>' : '') +
      '<section class="p-caja a-uno"><h2>Entrada de mercancía</h2>' + (x.productos.length ? '<form class="a-form" data-f="llega"><label class="campo-a">Producto<select class="sel" name="codigo" required><option value="">Elige</option>' + x.productos.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (p) { return '<option value="' + esc(p.codigo) + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select></label>' + campo('cantidad', 'Cuánto ha llegado', '', 'required inputmode="decimal"') + '<div class="a-datos">' + campo('caduca', 'Fecha de caducidad (si tiene)', '', 'type="date"') + campo('lote', 'Lote', '', 'maxlength="60"') + '</div>' + '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Asignar ubicación</button></form>' : '<p class="p-nada">Sube antes tu catálogo.</p>') + '</section>';
  }
  /* Ubicaciones: lo que más sale, cerca de la salida */
  function vSitios() {
    var x = sit, medidas = '<form class="a-form" data-f="medidas"><div class="a-datos">' + campo('pasillos', 'Pasillos o estanterías', num(x.pasillos || ''), 'required inputmode="numeric"') + campo('huecos', 'Huecos en cada uno', num(x.porPasillo || ''), 'required inputmode="numeric"') + '</div><p class="p-nada">El pasillo A y el hueco 1 son los que están junto a la salida.</p><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Guardar</button></form>';
    if (!x.pasillos) return cabAlm('Ubicaciones', 'Lo que más rota, cerca del muelle. Lo que menos, al fondo.') + '<section class="p-caja a-uno"><h2>¿Cómo es tu almacén?</h2>' + medidas + '</section>';
    var de = {}; x.productos.forEach(function (p) { de[p.codigo] = p; }); var sin = x.productos.filter(function (p) { return !p.hueco; }), pasillos = [];
    x.huecos.forEach(function (h) { (pasillos[h.pasillo] = pasillos[h.pasillo] || []).push(h); });
    return cabAlm('Ubicaciones', 'Rotación según los pedidos aprobados de los últimos ' + x.dias + ' días.') +
      (sin.length ? '<section class="p-caja a-uno"><h2>Sin sitio: ' + sin.length + '</h2><p class="p-nada">' + (Object.keys(x.sitios).length < sin.length ? 'Caben ' + Object.keys(x.sitios).length + '. Para el resto faltan huecos.' : 'Te propongo un hueco para cada uno. Luego los puedes cambiar.') + '</p>' + (Object.keys(x.sitios).length ? '<div class="p-pie"><button type="button" class="boton boton--principal" data-colocar>Dar sitio a todos</button></div>' : '') + '</section>' : '') +
      '<section class="p-caja a-uno"><h2>Plano y análisis ABC</h2><p class="l-leyenda"><span class="l-A">A: alta rotación</span><span class="l-B">B: rotación media</span><span class="l-C">C: baja rotación</span></p><div class="l-nave" tabindex="0" role="region" aria-label="Plano del almacén">' + pasillos.map(function (hs, i) {
        return '<div><h3>Pasillo ' + String.fromCharCode(65 + i) + '</h3><ol>' + hs.sort(function (a, b) { return a.hueco < b.hueco ? -1 : 1; }).map(function (h) { var p = de[h.codigo]; return '<li class="l-' + (p ? p.clase : 'libre') + '"><b>' + h.hueco + '</b><span>' + (p ? esc(p.nombre) : 'Libre') + '</span></li>'; }).join('') + '</ol></div>';
      }).join('') + '</div></section>' +
      '<section class="p-caja a-uno"><h2>Reubicaciones propuestas</h2>' + (x.cambios.length ? '<p class="p-nada">Con todas, el recorrido de picking baja un ' + x.menos + ' %.</p><ol class="l-cambios">' + x.cambios.map(function (c) { return '<li><span><b>' + esc(c.nombre) + '</b><small>De ' + c.de + ' a ' + c.a + '. Sale en ' + c.veces + (c.veces === 1 ? ' pedido' : ' pedidos') + (c.por ? '. A ' + c.de + ' va ' + esc(c.por.nombre) + ', que sale en ' + c.por.veces : '') + '.</small></span><button type="button" class="boton boton--borde boton--chico" data-ubica="' + esc(c.codigo) + '" data-hueco="' + c.a + '" aria-label="Hecho: ' + esc(c.nombre) + ' en ' + c.a + '">Hecho</button></li>'; }).join('') + '</ol>' : '<p class="p-nada">' + (sin.length === x.productos.length ? 'Primero da sitio a tus productos.' : 'Ninguno. Lo que más sale ya está cerca.') + '</p>') + '</section>' +
      '<details class="p-caja a-uno"><summary>Mover un producto a mano</summary><form class="a-form" data-f="mueve"><label class="campo-a">Producto<select class="sel" name="codigo" required><option value="">Elige</option>' + x.productos.map(function (p) { return '<option value="' + esc(p.codigo) + '">' + esc(p.nombre) + (p.hueco ? ' (' + p.hueco + ')' : '') + '</option>'; }).join('') + '</select></label><label class="campo-a">Hueco<select class="sel" name="hueco"><option value="">Sin sitio</option>' + x.huecos.slice().sort(function (a, b) { return a.hueco < b.hueco ? -1 : 1; }).map(function (h) { return '<option value="' + h.hueco + '">' + h.hueco + (h.codigo ? ', ' + esc(de[h.codigo].nombre) : '') + '</option>'; }).join('') + '</select></label><p class="p-nada">Si el hueco está ocupado, se cambian el sitio.</p><p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Mover</button></form></details>' +
      '<details class="p-caja a-uno"><summary>Configurar pasillos y huecos</summary>' + medidas + '</details>';
  }
  function vReponer() {
    return cabAlm('Stock', 'Qué reponer y qué tiene que salir antes.') + (alm.caducan.length ? '<section class="p-caja l-caduca"><h2>Caducidades (FEFO)</h2><p class="p-nada">FEFO: lo que antes caduca, antes sale. Sirve antes lo de arriba. Si lo tiras, pulsa Retirar y se descuenta de las existencias.</p><ul class="p-registro">' + alm.caducan.map(function (x) { return '<li><span><b>' + esc(x.nombre) + '</b><span' + (x.dias <= 7 ? ' class="a-mal"' : '') + '>' + (x.pasada ? 'Caducó el ' + corta(x.caduca) + '. No lo sirvas' : x.dias === 0 ? 'Caduca hoy' : 'Caduca el ' + corta(x.caduca) + ', en ' + x.dias + (x.dias === 1 ? ' día' : ' días')) + '. En stock: ' + esc(x.cuanto) + (x.lote ? ' · Lote ' + esc(x.lote) : '') + '</span></span><button type="button" class="enlace-p" data-borra="lotes/borrar" data-id="' + x.id + '" aria-label="Retirar ' + esc(x.nombre) + '">Retirar</button></li>'; }).join('') + '</ul></section>' : '') + (alm.reponer.length ? '<div class="p-dos">' + alm.reponer.map(function (g) {
      return '<section class="p-caja"><h2>' + esc(g.proveedor || 'Sin proveedor') + '</h2><ul class="p-registro">' + g.productos.map(function (p) { return '<li><span><b>' + esc(p.nombre) + '</b><span>Quedan ' + num(p.stock) + (p.minimo === null ? '' : ', el mínimo es ' + num(p.minimo)) + '</span></span><form class="a-llega" data-f="recibido" data-codigo="' + esc(p.codigo) + '"><label>Ha llegado<input name="cantidad" inputmode="decimal" required value="' + num(p.pedir) + '"></label><button type="submit" class="boton boton--borde boton--chico">Sumar</button><p class="error" role="alert"></p></form></li>'; }).join('') + '</ul>' + mensaje('Pedido al proveedor', g.mensaje) + '</section>';
    }).join('') + '</div>' : '<div class="p-vacio"><p>No falta nada. Pon existencias y mínimos en el catálogo para que te avise.</p></div>');
  }

  /* ---------- Resumen del mes ---------- */
  function barras(xs) { var m = xs.length ? xs[0][1] : 1; return xs.length ? '<ul class="p-barras">' + xs.map(function (x) { return '<li><span>' + esc(x[0]) + '</span><b>' + euros(x[1]) + '</b><i data-ancho="' + Math.max(1, x[1] / m * 100) + '"></i></li>'; }).join('') + '</ul>' : '<p class="p-nada">Aún no hay ventas con precio.</p>'; }
  function vResumen() {
    var x = res, d = x.antes.ventas ? Math.round((x.ventas - x.antes.ventas) / x.antes.ventas * 100) : null;
    return pestanas(P_PED) + '<div class="a-cab"><div><h1 tabindex="-1">Resumen del mes</h1><p class="p-sub">Cuenta los pedidos aprobados, sin IVA.</p></div><div><label class="campo-a">Mes<input type="month" data-mes value="' + x.mes + '"></label></div></div><p class="error" role="alert"></p>' +
      '<dl class="p-cifras a-cifras"><div><dt>Pedidos</dt><dd>' + x.pedidos + '</dd></div><div><dt>Ventas</dt><dd>' + euros(x.ventas) + '</dd></div><div><dt>Margen</dt><dd>' + (x.margen === null ? '—' : num(x.margen) + ' %') + '</dd></div><div><dt>' + (x.actual ? 'El mes pasado entero' : 'El mes anterior') + '</dt><dd>' + euros(x.antes.ventas) + (d === null || x.actual ? '' : '<small>' + (d > 0 ? '+' : '') + d + ' %</small>') + '</dd></div></dl>' +
      (x.sinPrecio || x.sinCoste ? '<p class="a-aviso">' + (x.sinPrecio ? 'Líneas sin precio, que no suman en ventas: ' + x.sinPrecio + '. ' : '') + (x.sinCoste ? 'Líneas sin coste, que no cuentan en el margen: ' + x.sinCoste + '.' : '') + '</p>' : '') +
      '<div class="p-dos"><section class="p-caja"><h2>Lo que más vendes</h2>' + barras(x.productos) + '</section><section class="p-caja"><h2>Quién más compra</h2>' + barras(x.clientes) + '</section></div>' + (x.bajan.length ? '<section class="p-caja a-uno"><h2>Compran menos que el mes anterior</h2><ul class="p-registro">' + x.bajan.map(function (b) { return '<li><span><b>' + esc(b[0]) + '</b><span>De ' + euros(b[1]) + ' a ' + euros(b[2]) + '</span></span></li>'; }).join('') + '</ul></section>' : '');
  }

  /* ---------- Ajustes, registro y dueño ---------- */
  function vAjustes() {
    var dir = location.origin + (B44 ? '/api' : '') + '/entrada/' + yo.entrada;
    return '<h1 tabindex="-1">Ajustes</h1><p class="p-sub">' + esc(yo.empresa) + '</p><div class="p-dos"><section class="p-caja"><h2>Cambiar la contraseña</h2>' + fClave() + '</section><section class="p-caja"><h2>Entrada automática</h2><p class="p-nada">Otro programa puede mandar aquí los pedidos que llegan por WhatsApp o correo. Quien tenga esta dirección puede meter pedidos: no la compartas.</p><p class="a-clave">' + esc(dir) + '</p><div class="p-pie"><button type="button" class="boton boton--borde boton--chico" data-nueva-entrada>Cambiar la dirección</button></div></section></div>' +
      '<details class="p-caja a-uno a-gmail"><summary>Conectar un Gmail</summary><p class="p-nada">Los correos que tengan la etiqueta «Pedidos» entrarán solos, cada 5 minutos. Se hace una vez, desde un ordenador y con la cuenta que recibe los pedidos.</p><ol>' +
      '<li>Copia este código. Lleva dentro tu dirección de entrada: no se lo pases a nadie.<div class="p-resp"><label for="gmail">Código para Gmail</label><textarea id="gmail" rows="4" readonly>Cargando…</textarea><p><button type="button" class="boton boton--principal boton--chico" data-copia="gmail">Copiar</button></p></div></li>' +
      '<li>Abre <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a>, borra lo que haya, pega el código y guarda.</li>' +
      '<li>Arriba, elige «instalar» y pulsa «Ejecutar». Google pide permiso para leer tu correo y avisa de que no conoce la aplicación, porque el código es tuyo. Entra en «Configuración avanzada» y acepta.</li>' +
      '<li>En Gmail, crea un filtro con los correos de tus clientes y ponle la etiqueta «Pedidos».</li>' +
      '<li>Manda un pedido de prueba desde otro correo. En unos 5 minutos lo verás en Pedidos.</li></ol><p class="p-nada">Lo que no se pueda leer queda en Gmail con la etiqueta «Pedidos/Mirar a mano». Si cambias la dirección de entrada, repite estos pasos. Para quitarlo, ejecuta «parar».</p></details>' +
      '<section class="p-caja a-uno"><h2>Registro</h2><ol class="p-registro" data-registro><li>Cargando…</li></ol></section>';
  }
  var empresas = [], clave = null;
  function vDuenoB44() {
    var dir = location.origin + '/app/';
    return '<h1 tabindex="-1">Empresas</h1><p class="p-sub">Da de alta a tus clientes. Cada empresa solo ve lo suyo.</p>' + (yo.propia ? '<p><button type="button" class="boton boton--borde" data-como="empresa">Abrir mi empresa</button></p>' : '<p class="p-nada">Para probarla tú, crea una empresa con tu propio correo: ' + esc(yo.correo) + '.</p>') +
      (clave && clave.correo === String(yo.correo).toLowerCase() ? '<div class="a-aviso a-ok" role="status"><p>Ya puedes usar tu propia empresa: pulsa «Abrir mi empresa».</p></div>' : clave ? '<div class="a-aviso a-ok" role="status"><p>Ya tiene acceso ' + esc(clave.correo) + '. Mándale este mensaje: aún no se le ha avisado.</p></div>' + mensaje('Mensaje para tu cliente', 'Hola, ya tienes tu cuenta de Samaritano.\n\n1. Entra en ' + dir + '\n2. Pulsa «Crear cuenta» y usa este correo: ' + clave.correo + '\n3. Te llegará un código al correo para confirmarlo.\n\nUn saludo.', { mail: clave.correo, dia: null }) : '') +
      '<p class="error" role="alert"></p><div class="p-dos"><section class="p-caja"><h2>Dar acceso</h2><form class="a-form" data-f="empresa"><label class="campo-a">Empresa<select class="sel" name="empresa_id"><option value="">Empresa nueva</option>' + empresas.map(function (e) { return '<option value="' + e.id + '">' + esc(e.nombre) + '</option>'; }).join('') + '</select></label><div data-nombre>' + campo('nombre', 'Nombre de la empresa', '', 'maxlength="120"') + '</div>' + campo('correo', 'Correo de quien entra', '', 'type="email" required') + '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Dar acceso</button></form></section>' +
      '<section class="p-caja"><h2>Lectura con IA</h2><p class="p-nada">Sin IA, los pedidos escritos se leen con reglas sencillas. Con IA también se leen fotos y PDF, y se entienden mejor los mensajes. Cada lectura gasta créditos de tu cuenta de Base44, por eso está apagada hasta que la enciendas en cada empresa.</p></section></div><ul class="p-lista a-uno">' +
      empresas.map(function (e) { return '<li class="a-emp"><b>' + esc(e.nombre) + '</b> ' + (e.activa ? '' : '<span class="estado estado--no">Parada</span>') + '<p class="p-nada">' + e.mes + ' pedidos este mes, ' + e.pedidos + ' en total. IA ' + (e.ia ? 'encendida' : 'apagada') + '.</p>' + (e.usuarios || '').split(', ').filter(Boolean).map(function (c) { return '<p>' + esc(c) + ' <button type="button" class="enlace-p" data-borra="empresas/quitar" data-correo="' + esc(c) + '">Quitar el acceso</button></p>'; }).join('') +
        '<button type="button" class="enlace-p" data-ia="' + e.id + '" data-si="' + (e.ia ? '' : 1) + '">' + (e.ia ? 'Apagar la IA' : 'Encender la IA') + '</button> <button type="button" class="enlace-p" data-activa="' + e.id + '" data-si="' + (e.activa ? '' : 1) + '">' + (e.activa ? 'Parar la empresa' : 'Volver a activar') + '</button></li>'; }).join('') + '</ul>';
  }
  function vDueno() {
    if (B44) return vDuenoB44();
    return '<h1 tabindex="-1">Empresas</h1><p class="p-sub">Da de alta a tus clientes. Cada empresa solo ve lo suyo.</p>' + (clave ? '<div class="a-aviso a-ok" role="status"><p>Dale estos datos a ' + esc(clave.correo) + '. La contraseña solo se ve ahora y tendrá que cambiarla al entrar.</p><p class="a-clave">' + esc(clave.clave) + '</p></div>' : '') +
      '<div class="p-dos"><section class="p-caja"><h2>Nueva cuenta</h2><form class="a-form" data-f="empresa"><label class="campo-a">Empresa<select class="sel" name="empresa_id"><option value="">Empresa nueva</option>' + empresas.map(function (e) { return '<option value="' + e.id + '">' + esc(e.nombre) + '</option>'; }).join('') + '</select></label><div data-nombre>' + campo('nombre', 'Nombre de la empresa', '', 'maxlength="120"') + '</div>' + campo('correo', 'Correo de quien entra', '', 'type="email" required') + '<p class="error" role="alert"></p><button class="boton boton--principal" type="submit">Crear cuenta</button></form></section>' +
      '<section class="p-caja"><h2>Tu contraseña</h2>' + fClave() + '</section></div><ul class="p-lista a-uno">' + empresas.map(function (e) { return '<li class="a-emp"><b>' + esc(e.nombre) + '</b> ' + (e.activa ? '' : '<span class="estado estado--no">Parada</span>') + '<p class="p-nada">' + e.mes + ' pedidos este mes, ' + e.pedidos + ' en total</p>' + (e.usuarios || '').split(', ').filter(Boolean).map(function (c) { return '<p>' + esc(c) + ' <button type="button" class="enlace-p" data-otra="' + esc(c) + '">Dar otra contraseña</button></p>'; }).join('') + '<button type="button" class="enlace-p" data-activa="' + e.id + '" data-si="' + (e.activa ? '' : 1) + '">' + (e.activa ? 'Parar el acceso' : 'Volver a activar') + '</button></li>'; }).join('') + '</ul>';
  }

  /* ---------- Pintar ---------- */
  var MENU = [['pedidos', 'Pedidos', '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13v6h16v-6l-3-8H7Z"/>'], ['clientes', 'Clientes', '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 2.500-6 6-6s6 2 6 6M16 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.300.7 3.500 2.600 3.500 5.500"/>'], ['cobros', 'Cobros', '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/>'], ['almacen', 'Almacén', '<path d="M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10"/>'], ['catalogo', 'Catálogo', '<path d="M5 4h14v16H5Z"/><path d="M9 9h6M9 13h6"/>']];
  function pinta(foco) {
    cuenta.innerHTML = yo ? '<span class="a-correo">' + esc(yo.correo) + '</span>' + (yo.propia && !yo.dueno ? '<button type="button" class="enlace-p" data-como="">Empresas</button>' : '') + (yo.cambiar || yo.dueno || yo.sin ? '' : '<button type="button" class="enlace-p" data-v="ajustes"' + (vista === 'ajustes' ? ' aria-current="page"' : '') + '>Ajustes</button>') + '<button type="button" class="enlace-p" data-salir>Salir</button>' : '';
    var solo = !!(!yo || yo.cambiar || yo.sin); raiz.classList.toggle('a-solo', solo); raiz.classList.toggle('a-dueno', !!(!solo && yo.dueno));
    if (!yo) raiz.innerHTML = '<div id="vista">' + vEntrar() + '</div>';
    else if (yo.sin) raiz.innerHTML = '<div id="vista">' + vSin() + '</div>';
    else if (yo.cambiar) raiz.innerHTML = '<div id="vista"><h1 tabindex="-1">Pon tu contraseña</h1><p class="p-sub">Es la primera vez que entras. Elige una que solo sepas tú.</p>' + fClave(1) + '</div>';
    else if (yo.dueno) raiz.innerHTML = '<div class="p-vista" id="vista">' + vDueno() + '</div>';
    else raiz.innerHTML = '<nav class="p-menu" aria-label="Principal">' + MENU.map(function (m) { var n = m[0] === 'pedidos' ? pedidos.filter(function (p) { return p.estado === 'nuevo'; }).length : 0; return '<button type="button" data-v="' + m[0] + '"' + ((({ nuevo: 'pedidos', resumen: 'pedidos', ausentes: 'clientes', rutas: 'almacen', recepcion: 'almacen', reponer: 'almacen', sitios: 'almacen' })[vista] || vista) === m[0] ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + m[2] + '</svg>' + m[1] + (n ? '<i>' + n + '</i>' : '') + '</button>'; }).join('') + '</nav><div class="p-vista" id="vista">' + { pedidos: vPedidos, nuevo: vNuevo, clientes: vClientes, catalogo: vCatalogo, ajustes: vAjustes, ausentes: vAusentes, cobros: vCobros, almacen: vAlmacen, rutas: vRutas, reponer: vReponer, sitios: vSitios, recepcion: vRecepcion, resumen: vResumen }[vista]() + '</div>';
    var pes = $('.p-pest [aria-current]'); if (pes) pes.parentNode.scrollLeft = pes.offsetLeft - pes.parentNode.offsetLeft - 60;
    raiz.querySelectorAll('[data-ancho]').forEach(function (i) { i.style.setProperty('--v', i.dataset.ancho + '%'); });
    var or = raiz.querySelectorAll('[data-original]'); if (or.length) pide('archivo?id=' + pedido.id).then(function (d) { or.forEach(function (x) { x[x.dataset.original] = d.url; }); }).catch(error);
    if (foco) { var e = $(foco) || $('h1'); e.focus({ preventScroll: true }); if (foco !== 'h1') e.scrollIntoView({ block: 'nearest' }); }
    if (yo && !solo && !yo.dueno && vista === 'ajustes') fetch((B44 ? '/app/' : '/') + 'gmail.txt').then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { var g = $('#gmail'); if (g) g.value = t.replace('AQUI_LA_DIRECCION', location.origin + (B44 ? '/api' : '') + '/entrada/' + yo.entrada); }).catch(function () { var g = $('#gmail'); if (g) g.value = 'No se ha podido cargar. Recarga la página.'; });
    if (yo && !solo && !yo.dueno && vista === 'ajustes') pide('registro').then(function (r) { var o = $('[data-registro]'); if (o) o.innerHTML = r.length ? r.map(function (x) { return '<li><time>' + dia(x.cuando) + '</time><span><b>' + esc(x.texto) + '</b>' + (x.pedido_id ? 'Pedido ' + x.pedido_id + ' · ' : '') + esc(x.quien) + '</span></li>'; }).join('') : '<li>Aún nada.</li>'; }).catch(error);
  }
  function carga() {
    return pide('yo').then(function (d) {
      yo = d; yo.como = como; if (yo.cambiar || yo.sin) return null;
      if (yo.dueno) return pide('empresas').then(function (e) { empresas = e; });
      return Promise.all([pide('productos'), pide('clientes'), pide('pedidos'), vista === 'cobros' ? pide('cobros') : cobros, /^(almacen|rutas|reponer)$/.test(vista) ? pide('almacen?dia=' + diaAlm + (miOrden ? '&mio=1' : '')) : /^(sitios|recepcion)$/.test(vista) ? pide('almacen/sitios').then(function (x) { sit = x; return alm; }) : alm, vista === 'resumen' ? pide('resumen?mes=' + mesRes) : res, vista === 'ausentes' ? pide('clientes/sin-pedir') : ausentes]).then(function (r) {
        productos = r[0]; clientes = r[1]; pedidos = r[2]; cobros = r[3]; alm = r[4]; res = r[5]; ausentes = r[6]; if (alm) diaAlm = alm.dia; if (cliente) cliente = clientes.filter(function (c) { return c.id === cliente.id; })[0] || null; });
    });
  }
  function refresca(foco) { return carga().then(function () { pinta(foco); }); }
  function pon(p, foco) {
    // Si tenías otras dudas a medio rellenar, no se pierden
    var medias = {}, mismo = pedido && pedido.id === p.id;
    if (mismo) raiz.querySelectorAll('.p-editor[data-id]').forEach(function (f) { medias[f.dataset.id] = [f.elements.codigo.value, f.elements.cantidad.value, f.elements.unidad.value]; });
    pedido = p; editando = null;
    return refresca(foco || '.p-pedido h2').then(function () {
      if (mismo) raiz.querySelectorAll('.p-editor[data-id]').forEach(function (f) { var v = medias[f.dataset.id]; if (v && f.dataset.id) { f.elements.codigo.value = v[0]; f.elements.cantidad.value = v[1]; f.elements.unidad.value = v[2]; } });
    });
  }

  /* ---------- Acciones ---------- */
  var F = {
    entrar: function (d) { return pide('entrar', d).then(carga).then(function () { vista = compartido ? 'nuevo' : 'pedidos'; pinta('h1'); }); },
    clave: function (d) { return pide('clave', d).then(function () { return refresca('h1'); }).then(function () { voz('Contraseña cambiada.'); }); },
    nuevo: function (d, f) {
      var a = f.elements.archivo && f.elements.archivo.files[0];
      return (a ? reduce(a) : Promise.resolve(null)).then(function (b) { return pide('pedidos', { cliente_id: d.cliente_id, texto: d.texto, archivo: b }); }).then(function (r) { compartido = ''; return pide('pedido?id=' + r.id); }).then(function (p) { vista = 'pedidos'; return pon(p); });
    },
    linea: function (d, f) { return pide('pedido/linea', { id: pedido.id, linea: f.dataset.id, codigo: d.codigo, cantidad: d.cantidad, unidad: d.unidad }).then(function (p) { voz('Guardado.'); return pon(p, '.p-editor select, [data-hace=aprobar]'); }); },
    importa: function (d, f) {
      var a = f.elements.archivo.files[0], que = f.dataset.que;
      return (a ? archivo(a).then(aTexto) : Promise.resolve(d.texto)).then(function (t) { return pide(que + '/importar', { texto: t, sustituir: d.sustituir === 'on' }); }).then(function (r) { return refresca('h1').then(function () { var p = document.createElement('p'); p.className = 'a-aviso a-ok'; p.textContent = 'Subidos: ' + r.bien + '.' + (r.saltadas ? ' Filas que no he podido leer: ' + r.saltadas + '.' : ''); $('.a-cab').after(p); p.scrollIntoView({ block: 'nearest' }); voz(p.textContent); }); });
    },
    producto: function (d) { return pide('productos/guardar', d).then(function () { editando = null; return refresca('h1'); }); },
    cliente: function (d) { d.id = cliente.id; return pide('clientes/guardar', d).then(function (r) { cliente = { id: r.id }; return refresca('.p-caja h2'); }).then(function () { voz('Cliente guardado.'); }); },
    precio: function (d) { d.cliente_id = cliente.id; return pide('precios/guardar', d).then(function () { return refresca('[data-f=precio] select'); }).then(function () { voz('Precio guardado.'); }); },
    factura: function (d) { return pide('facturas/guardar', d).then(function () { return refresca('h1'); }).then(function () { voz('Factura guardada.'); }); },
    reparto: function (d) { return pide('almacen/reparto', d).then(function () { return refresca('h1'); }).then(function () { voz('Guardado.'); }); },
    medidas: function (d) { return pide('almacen/medidas', d).then(function () { return refresca('h1'); }); },
    mueve: function (d) { return pide('almacen/ubicar', d).then(function () { guardado = null; return refresca('h1'); }).then(function () { voz('Movido.'); }); },
    llega: function (d) { return pide('almacen/recibido', d).then(function (r) { guardado = r; return refresca('h1'); }).then(function () { window.scrollTo(0, 0); }); },
    incidencia: function (d, f) { return pide('entrega', { pedidos: f.dataset.pedidos.split(','), incidencia: d.incidencia, entregado: d.entregado === 'on' }).then(function () { return refresca('h1'); }).then(function () { voz('Guardado.'); }); },
    recibido: function (d, f) { return pide('almacen/recibido', { codigo: f.dataset.codigo, cantidad: d.cantidad }).then(function (r) { return refresca('h1').then(function () { var p = document.createElement('p'); p.className = 'a-aviso a-ok'; p.textContent = r.hueco ? 'Existencias al día. Guarda ' + r.nombre + ' en ' + r.hueco + '.' : r.lleno ? 'Existencias al día. No queda hueco libre para ' + r.nombre + '.' : 'Existencias al día.'; $('.a-cab').after(p); voz(p.textContent); }); }); },
    empresa: function (d) { return pide('empresas', d).then(function (r) { clave = r; return refresca('h1'); }).then(function () { window.scrollTo(0, 0); }); }
  };
  // Si la pantalla nueva no llega a cargar, te quedas donde estabas
  function ir(b, v) { var antes = vista; vista = v; guardado = null; editando = null; filtro = ''; ocupado(b, '', function () { return refresca('h1').then(function () { window.scrollTo(0, 0); }, function (e) { vista = antes; throw e; }); }); }
  document.addEventListener('submit', function (ev) {
    var f = ev.target; if (!f.dataset.f) return; ev.preventDefault();
    var d = {}; new FormData(f).forEach(function (v, k) { if (typeof v === 'string') d[k] = v; });
    var e = f.querySelector('.error') || $('.error'); if (e) e.textContent = '';
    ocupado(f.querySelector('[type=submit]'), f.dataset.f === 'nuevo' ? 'Leyendo…' : '', function () { return F[f.dataset.f](d, f).catch(function (x) { var y = f.querySelector('.error'); if (y) y.textContent = x.message; else throw x; }); });
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b || b.type === 'submit') return; var d = b.dataset;
    var e = $('.error'); if (e) e.textContent = '';
    if ('v' in d) ir(b, d.v);
    else if ('salir' in d && B44) { try { localStorage.removeItem('base44_access_token'); localStorage.removeItem('token'); } catch (x) { /* sigue */ } location.href = '/api/apps/auth/logout?from_url=' + encodeURIComponent(location.origin + '/'); }
    else if ('otraVez' in d) location.reload();
    else if ('como' in d) { como = d.como; clave = null; vista = 'pedidos'; pedido = cliente = null; ocupado(b, '', function () { return refresca('h1'); }); }
    else if ('ia' in d) ocupado(b, '', function () { return pide('empresas/ia', { id: d.ia, ia: !!d.si }).then(function () { return refresca('h1'); }); });
    else if ('salir' in d) pide('salir', {}).catch(function () {}).then(function () { yo = pedido = cliente = clave = cobros = alm = res = sit = guardado = null; miOrden = false; ausentes = []; diaAlm = mesRes = ''; vista = 'pedidos'; editando = null; productos = []; clientes = []; pedidos = []; empresas = []; pinta('h1'); });
    else if ('pedido' in d) ocupado(b, '', function () { return pide('pedido?id=' + d.pedido).then(function (p) { return pon(p); }); });
    else if ('edita' in d) { editando = d.edita === 'mas' ? 'mas' : +d.edita; pinta(d.edita === 'mas' ? '.p-otro select' : '.p-editor[data-id="' + d.edita + '"] input'); }
    else if ('cancela' in d) { editando = null; pinta('.p-pedido h2'); }
    else if ('quita' in d) ocupado(b, '', function () { return pide('pedido/quitar', { id: pedido.id, linea: d.quita }).then(function (p) { return pon(p); }); });
    else if ('hace' in d) {
      if (d.hace === 'aprobar' && editando) { error(new Error('Guarda o cancela el cambio que tienes a medias.')); return; }
      ocupado(b, '', function () { return pide('pedido/' + d.hace, { id: pedido.id }).then(function (p) { voz({ aprobar: 'Pedido aprobado.', descartar: 'Pedido descartado.', reabrir: 'Pedido abierto.' }[d.hace]); return pon(p); }); });
    }
    else if ('exporta' in d) ocupado(b, '', function () { return pide('exportar', d.exporta ? { id: d.exporta } : {}).then(function (r) { guardaArchivo(r.nombre, r.csv); voz('Archivo descargado.'); return pedido ? pide('pedido?id=' + pedido.id).then(function (p) { return pon(p, 'h1'); }) : refresca('h1'); }); });
    else if ('cliente' in d) { cliente = clientes.filter(function (c) { return c.id === +d.cliente; })[0] || { nombre: '', codigo: '', telefono: '', correo: '', nota: '' }; pinta('.p-dos section h2'); }
    else if ('producto' in d) { editando = prod(d.producto); pinta('.a-uno [name=nombre]'); }
    else if ('copia' in d) {
      var ar = document.getElementById(d.copia), hecho = function () { b.textContent = 'Copiado'; voz('Copiado.'); setTimeout(function () { b.textContent = 'Copiar'; }, 2000); };
      (navigator.clipboard ? navigator.clipboard.writeText(ar.value) : Promise.reject()).then(hecho, function () { ar.select(); if (document.execCommand('copy')) hecho(); });
    }
    else if ('por' in d) {
      var tx = encodeURIComponent(d.texto || document.getElementById(d.abre).value);
      if (d.por === 'wa') window.open('https://wa.me/' + d.tel + '?text=' + tx, '_blank', 'noopener');
      else location.href = 'mailto:' + encodeURIComponent(d.mail).replace('%40', '@') + '?subject=' + encodeURIComponent(yo.empresa) + '&body=' + tx.replace(/%0A/g, '%0D%0A');
      if (d.que) pide('mensajes/abierto', { que: d.que, id: d.quien }).then(function (r) { var u = b.closest('.a-msj'); if (u) u.querySelector('[data-ultimo]').textContent = ultimo(r.dia); }).catch(error);
    }
    else if ('suele' in d) ocupado(b, '', function () { return pide('pedido/linea', { id: pedido.id, codigo: d.suele, cantidad: +d.n, unidad: d.u }).then(function (p) { voz('Añadido.'); return pon(p, '[data-suele], [data-hace=aprobar]'); }); });
    else if ('repite' in d) ocupado(b, '', function () { return pide('clientes/repetir', { id: d.repite }).then(function (r) { return pide('pedido?id=' + r.id); }).then(function (p) { vista = 'pedidos'; return pon(p); }); });
    else if ('sinprecio' in d) ocupado(b, '', function () { return pide('precios/borrar', { id: cliente.id, codigo: d.sinprecio }).then(function () { return refresca('.p-dos section h2'); }); });
    else if ('cobrada' in d) ocupado(b, '', function () { return pide('facturas/cobrada', { id: d.cobrada, no: !!d.no }).then(function () { voz(d.no ? 'Vuelve a estar pendiente.' : 'Cobrada.'); return refresca('h1'); }); });
    else if ('irdia' in d) { diaAlm = d.irdia; ocupado(b, '', function () { return refresca('h1'); }); }
    else if ('mapa' in d) { var fm = b.closest('form').elements; window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(fm.ubicacion.value.trim() || fm.direccion.value.trim() || fm.nombre.value.trim()), '_blank', 'noopener'); }
    else if ('entregaDe' in d) ocupado(b, '', function () { return pide('entrega', { pedidos: d.entregaDe.split(','), entregado: !d.no }).then(function () { return refresca('[data-entrega-de="' + d.entregaDe + '"]'); }).then(function () { voz(d.no ? 'Deshecho.' : 'Entregado.'); }); });
    else if ('orden' in d) { miOrden = !!d.orden; ocupado(b, '', function () { return refresca('[data-orden]'); }); }
    else if ('verzona' in d) { zonaVe = alm.rutas[+d.verzona].zona; pinta('[data-verzona="' + d.verzona + '"]'); }
    else if ('ubica' in d) ocupado(b, '', function () { return pide('almacen/ubicar', { codigo: d.ubica, hueco: d.hueco }).then(function () { guardado = null; voz('Cambiado.'); return refresca('[data-ubica], h1'); }); });
    else if ('colocar' in d) ocupado(b, '', function () { return pide('almacen/colocar', {}).then(function () { return refresca('h1'); }); });
    else if ('imprime' in d) window.print();
    else if ('olvida' in d) ocupado(b, '', function () { return pide('alias/borrar', { id: d.olvida }).then(function () { return refresca('.p-dos section h2'); }); });
    // Lo que no tiene vuelta atrás pide pulsar dos veces
    else if ('borra' in d || 'nuevaEntrada' in d) {
      if (!d.seguro) { d.seguro = 1; b.textContent = 'borra' in d ? 'Pulsa otra vez para borrar' : 'La de ahora dejará de valer. Pulsa otra vez'; b.removeAttribute('aria-label'); return; }
      ocupado(b, '', function () {
        if (!('borra' in d)) return pide('entrada/nueva', {}).then(function () { return refresca('h1'); });
        return pide(d.borra, { id: d.id, codigo: d.codigo, correo: d.correo }).then(function () { if (d.borra === 'pedido/borrar') pedido = null; if (d.borra === 'clientes/borrar') cliente = null; return refresca('h1'); });
      });
    }
    else if ('otra' in d) ocupado(b, '', function () { return pide('empresas/clave', { correo: d.otra }).then(function (r) { clave = r; pinta('h1'); window.scrollTo(0, 0); }); });
    else if ('activa' in d) ocupado(b, '', function () { return pide('empresas/activa', { id: d.activa, activa: !!d.si }).then(function () { return refresca('h1'); }); });
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if ('clienteDe' in t.dataset) pide('pedido/cliente', { id: pedido.id, cliente_id: t.value }).then(function (p) { return pon(p, '[data-cliente-de]'); }).catch(error);
    if ('entrega' in t.dataset && t.value) pide('pedido/entrega', { id: pedido.id, entrega: t.value }).then(function (p) { return pon(p, '[data-entrega]'); }).catch(error);
    if ('dia' in t.dataset && t.value) { diaAlm = t.value; refresca('[data-dia]').catch(error); }
    if ('mes' in t.dataset && t.value) { mesRes = t.value; refresca('[data-mes]').catch(error); }
    if (t.name === 'empresa_id') $('[data-nombre]').hidden = !!t.value;
  });
  document.addEventListener('input', function (ev) {
    if ('filtro' in ev.target.dataset) { filtro = ev.target.value; $('[data-lista]').innerHTML = tablaP(productos.filter(function (p) { return llano(p.codigo + ' ' + p.nombre).indexOf(llano(filtro)) >= 0; })); }
  });
  // Si llegan pedidos solos, la lista se pone al día sin interrumpir lo que estás haciendo
  setInterval(function () {
    if (!yo || yo.cambiar || yo.sin || yo.dueno || vista !== 'pedidos' || document.hidden || editando || $('.p-editor')) return;
    var antes = JSON.stringify(pedidos), a = document.activeElement;
    if (a && /^(SELECT|INPUT|TEXTAREA)$/.test(a.tagName)) return;
    pide('pedidos').then(function (p) { if (JSON.stringify(p) !== antes && vista === 'pedidos' && !$('.p-editor')) { pedidos = p; pinta(); voz('La lista de pedidos ha cambiado.'); } }).catch(function () {});
  }, 30000);

  var q = new URLSearchParams(location.search).get('texto');
  if (q) { compartido = q.slice(0, 20000); history.replaceState(null, '', location.pathname); vista = 'nuevo'; }
  carga().then(function () { pinta(); }, function (e) { yo = null; fallo = e.message; pinta(); });
})();
