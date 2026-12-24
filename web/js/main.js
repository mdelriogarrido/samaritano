/* ==========================================================================
   GENERAL: datos de config.js, menú del móvil, animaciones y datos para Google
   ========================================================================== */
(function () {
  'use strict';
  var C = window.CONFIG, d = document;
  function falta(v) { return !v || /PENDIENTE/.test(String(v)); }

  /* ---------- 1. Poner en la página los datos de config.js ----------
     Lo que lleva data-si="correo, ciudad…" solo se ve cuando ese dato está puesto. */
  C.contacto = falta(C.email) ? 'nuestro WhatsApp, ' + C.telefono : C.email;
  d.querySelectorAll('[data-si]').forEach(function (e) { e.hidden = falta(C[e.dataset.si]); });
  d.querySelectorAll('[data-cfg]').forEach(function (e) {
    var v = C[e.dataset.cfg];
    if (v === undefined) return;
    if (e.textContent !== String(v)) e.textContent = v;
    e.classList.toggle('pendiente', falta(v));
  });
  if (C.nombre !== 'Samaritano') d.title = d.title.replace('Samaritano', C.nombre);

  /* ---------- 2. Enlaces de correo, teléfono y WhatsApp ----------
     Mientras falten los datos, llevan al formulario de contacto. */
  var cifras = String(C.telefono).replace(/\D/g, '');
  if (cifras.length === 9) cifras = '34' + cifras;                 // añade el prefijo de España
  d.querySelectorAll('[data-enlace]').forEach(function (a) {
    var t = a.dataset.enlace;
    if (t === 'email' && !falta(C.email)) a.href = 'mailto:' + C.email;
    if (t === 'acceso' && !falta(C.URL_ACCESO)) a.href = C.URL_ACCESO;
    if (t === 'telefono' && !falta(C.telefono)) a.href = 'tel:+' + cifras;
    if (t === 'whatsapp' && !falta(C.telefono)) {
      a.href = 'https://wa.me/' + cifras + '?text=' + encodeURIComponent(C.mensajeWhatsApp);
      a.target = '_blank'; a.rel = 'noopener';
    }
  });

  /* ---------- 3. Menú del móvil ---------- */
  var bot = d.querySelector('.hamburguesa'), menu = d.getElementById('menu'), cab = d.querySelector('.cabecera');
  function abreMenu(si) {
    bot.setAttribute('aria-expanded', si); bot.setAttribute('aria-label', si ? 'Cerrar menú' : 'Abrir menú');
    menu.classList.toggle('abierto', si); d.body.classList.toggle('menu-abierto', si); flotante();
  }
  bot.addEventListener('click', function () { abreMenu(bot.getAttribute('aria-expanded') !== 'true'); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) abreMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('abierto')) { abreMenu(false); bot.focus(); } });
  // Al salir del menú con el tabulador, se cierra
  d.addEventListener('focusin', function (e) { if (menu.classList.contains('abierto') && !cab.contains(e.target)) abreMenu(false); });
  window.matchMedia('(min-width: 941px)').addEventListener('change', function () { abreMenu(false); });

  /* ---------- 4. Cabecera y botón flotante ----------
     El botón de WhatsApp se esconde donde taparía algo que se está usando. */
  var wa = d.querySelector('.whatsapp'), tapa = {};
  function flotante() {
    wa.classList.toggle('oculto', d.documentElement.classList.contains('con-cookies') || menu.classList.contains('abierto') || Object.keys(tapa).some(function (k) { return tapa[k]; }));
  }
  function alBajar() { cab.classList.toggle('con-linea', window.scrollY > 8); }
  window.addEventListener('scroll', alBajar, { passive: true }); alBajar();
  d.addEventListener('cookies', flotante);
  if ('IntersectionObserver' in window) {
    var zona = new IntersectionObserver(function (es) { es.forEach(function (e) { tapa[e.target.id] = e.isIntersecting; }); flotante(); }, { rootMargin: '-60% 0px 0px 0px' });
    ['demo-app', 'formulario'].forEach(function (x) { var e = d.getElementById(x); if (e) zona.observe(e); });
  }
  flotante();

  /* ---------- 5. Animaciones al bajar ----------
     Solo se esconde lo que aún no se ve: sin JavaScript, la página se lee igual. */
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('IntersectionObserver' in window && !quieto) {
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    d.querySelectorAll('.sube').forEach(function (e) {
      if (e.getBoundingClientRect().top < window.innerHeight) e.classList.remove('sube'); else obs.observe(e);
    });
  } else d.querySelectorAll('.sube').forEach(function (e) { e.classList.remove('sube'); });

  /* ---------- 6. URL limpias: quita ".html" de la barra (Netlify y Vercel las sirven igual) ---------- */
  if (location.protocol === 'https:' && /\.html$/.test(location.pathname)) {
    try { history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash); } catch (e) { /* sin permiso: se queda como está */ }
  }

  /* ---------- 7. Datos estructurados para Google (portada) ----------
     Se crean a partir de config.js y de las preguntas de la página, así no
     hay que escribirlos dos veces. Lo pendiente no se publica. */
  if (d.getElementById('preguntas')) {
    var url = d.querySelector('link[rel=canonical]').href;
    var org = { '@type': 'Organization', '@id': url + '#organizacion', name: C.nombre, url: url, logo: url + 'assets/iconos/icono-512.png' };
    if (!falta(C.email)) org.email = C.email;
    if (!falta(C.telefono)) org.telephone = '+' + cifras;
    var servicio = {
      '@type': 'Service', name: 'Preparación automática de pedidos para distribuidores', serviceType: 'Automatización de pedidos', provider: { '@id': url + '#organizacion' }, areaServed: { '@type': 'Country', name: 'España' },
      description: d.querySelector('meta[name=description]').content,
      offers: { '@type': 'Offer', name: 'Estándar', price: String(C.precioMes), priceCurrency: 'EUR', url: url + '#precios', priceSpecification: { '@type': 'UnitPriceSpecification', price: String(C.precioMes), priceCurrency: 'EUR', unitText: 'mes', valueAddedTaxIncluded: false } }
    };
    var faq = { '@type': 'FAQPage', mainEntity: [] };
    d.querySelectorAll('#preguntas details').forEach(function (x) {
      var r = x.querySelector('p').textContent.trim();
      if (!falta(r)) faq.mainEntity.push({ '@type': 'Question', name: x.querySelector('summary').textContent.trim(), acceptedAnswer: { '@type': 'Answer', text: r } });
    });
    var s = d.createElement('script'); s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, servicio, faq] });
    d.head.appendChild(s);
  }

  /* ---------- 8. Vídeo de la portada ----------
     Un botón grande en lugar de los controles, hasta que se pulsa. */
  var caja = d.querySelector('[data-video]');
  if (caja) {
    var video = caja.querySelector('video'), play = caja.querySelector('button');
    var ruta = video.querySelector('source').src, rotulo = play.innerHTML, entero = false;
    video.controls = false; play.hidden = false;
    var arranca = function () {
      play.hidden = true; video.controls = true; video.focus();
      var va = video.play();
      if (va) va.catch(function () { /* si el navegador no deja, quedan los controles */ });
    };
    // Safari no reproduce un vídeo si el servidor no lo da por trozos (código 206).
    // Se pregunta al acercarse, sin descargarlo; si no los da, al pulsar se baja entero.
    var pregunta = function () {
      var corta = new AbortController();
      fetch(ruta, { headers: { Range: 'bytes=0-1' }, signal: corta.signal }).then(function (r) { entero = r.ok && r.status !== 206; corta.abort(); }).catch(function () { /* sin red: se intenta normal */ });
    };
    if ('IntersectionObserver' in window && location.protocol !== 'file:') {
      var ov = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { ov.disconnect(); pregunta(); } });
      ov.observe(caja);
    }
    play.addEventListener('click', function () {
      if (!entero) return arranca();
      play.disabled = true; play.textContent = 'Cargando…';
      fetch(ruta).then(function (r) { if (!r.ok) throw r; return r.blob(); }).then(function (b) { video.src = URL.createObjectURL(b); })
        .catch(function () { /* se intenta con la dirección normal */ })
        .then(function () { play.disabled = false; play.innerHTML = rotulo; arranca(); });
    });
  }
})();
