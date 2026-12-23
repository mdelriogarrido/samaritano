/* ==========================================================================
   FORMULARIO DE CONTACTO (Formspree o WhatsApp)
   --------------------------------------------------------------------------
   No hay que tocar nada aquí. Con FORMSPREE_ID en js/config.js llega por correo.
   Sin él, abre WhatsApp con la solicitud ya escrita y la envía quien la rellena.
   ========================================================================== */
(function () {
  'use strict';
  var f = document.getElementById('formulario'), C = window.CONFIG;
  if (!f || !C) return;
  var FORMSPREE_ID = C.FORMSPREE_ID;                         // ← viene de config.js
  var conectado = /^[a-z0-9]{6,20}$/i.test(FORMSPREE_ID);
  if (conectado) f.action = 'https://formspree.io/f/' + FORMSPREE_ID;
  var res = document.getElementById('f-resultado'), btn = f.querySelector('[type=submit]');
  if (!conectado) btn.textContent = 'Enviar por WhatsApp';

  var MENSAJES = {
    'f-nombre': 'Escribe tu nombre.',
    'f-empresa': 'Escribe el nombre de tu empresa.',
    'f-email': 'Escribe un correo válido, como nombre@empresa.es.',
    'f-telefono': 'Escribe un teléfono válido, de 9 cifras.',
    'f-sector': 'Elige tu sector.',
    'f-pedidos': 'Elige cuántos pedidos recibís.',
    'f-privacidad': 'Tienes que aceptar la política de privacidad.'
  };
  function valido(e) {
    var v = e.value.trim();
    if (e.type === 'checkbox') return e.checked;
    if (e.id === 'f-email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (e.id === 'f-telefono') return /^[+\d][\d\s().-]*$/.test(v) && v.replace(/\D/g, '').length >= 9 && v.replace(/\D/g, '').length <= 15;
    return v !== '';
  }
  function revisa(e) {
    var ok = valido(e);
    document.getElementById(e.id.replace('f-', 'e-')).textContent = ok ? '' : MENSAJES[e.id];
    if (ok) e.removeAttribute('aria-invalid'); else e.setAttribute('aria-invalid', 'true');
    return ok;
  }
  var campos = Object.keys(MENSAJES).map(function (k) { return document.getElementById(k); });
  campos.forEach(function (e) {
    // Avisamos al salir del campo si hay algo escrito, y quitamos el error en cuanto se arregla
    e.addEventListener('blur', function () { if (e.type !== 'checkbox' && e.value.trim()) revisa(e); });
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', function () { if (e.getAttribute('aria-invalid')) revisa(e); });
  });

  function muestra(tipo, texto) {
    res.hidden = false;
    res.innerHTML = '';
    var p = document.createElement('p'); p.className = 'aviso aviso--' + tipo; p.textContent = texto; res.appendChild(p);
    res.focus({ preventScroll: true });
  }
  function porWhatsApp() {
    if (document.getElementById('f-gotcha').value) return;   // lo ha rellenado un robot
    var cifras = String(C.telefono).replace(/\D/g, ''); if (cifras.length === 9) cifras = '34' + cifras;
    var de = function (id) { return document.getElementById(id).value.trim(); };
    var url = 'https://wa.me/' + cifras + '?text=' + encodeURIComponent(['Hola, quiero informarme sobre el piloto.', '', 'Nombre: ' + de('f-nombre'), 'Empresa: ' + de('f-empresa'), 'Correo: ' + de('f-email'), 'Teléfono: ' + de('f-telefono'), 'Sector: ' + de('f-sector'), 'Pedidos al día: ' + de('f-pedidos')].concat(de('f-mensaje') ? ['', de('f-mensaje')] : []).join('\n'));
    window.open(url, '_blank', 'noopener');
    muestra('ok', 'Falta un paso: pulsa enviar en WhatsApp para que nos llegue. ¿No se ha abierto? ');
    var a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ábrelo aquí'; res.firstChild.appendChild(a);
  }
  function fallo() {
    var correo = /@/.test(C.email) ? ' o escríbenos a ' + C.email : '';
    muestra('mal', 'No se ha podido enviar. Tus datos siguen aquí: prueba otra vez en un momento' + correo + '.');
  }

  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    res.hidden = true;
    var malos = campos.filter(function (e) { return !revisa(e); });
    if (malos.length) { malos[0].focus(); return; }
    if (!conectado) {
      porWhatsApp(); return;
    }
    btn.disabled = true; btn.textContent = 'Enviando…';
    fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); f.reset(); muestra('ok', 'Solicitud enviada. Te escribiremos para preparar el piloto.'); })
      .catch(fallo)
      .then(function () { btn.disabled = false; btn.textContent = 'Enviar solicitud'; });
  });
})();
