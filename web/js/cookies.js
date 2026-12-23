/* ==========================================================================
   COOKIES Y ANALÍTICA
   --------------------------------------------------------------------------
   - Nada de analítica se carga hasta que el visitante acepta.
   - Aceptar, Rechazar y Configurar tienen el mismo aspecto (guía de la AEPD).
   - Cada decisión se guarda con fecha y versión en localStorage, en la clave
     "consentimiento_cookies", junto con las decisiones anteriores.
   - El proveedor y el ID se ponen en js/config.js → analitica
   ========================================================================== */
(function () {
  'use strict';
  var C = window.CONFIG || {}, CLAVE = 'consentimiento_cookies', CADUCA_MESES = 24;
  var enLegal = /\/legal\//.test(location.pathname), aCookies = enLegal ? 'cookies.html' : document.querySelector('.pie a[href$="cookies.html"]').getAttribute('href');
  var caja = null, volver = null, memoria = null;

  function lee() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { return memoria; }
  }
  function vigente(c) {
    if (!c || !c.actual || c.actual.version !== C.versionCookies) return false;
    var f = new Date(c.actual.fecha); f.setMonth(f.getMonth() + CADUCA_MESES);
    return f > new Date();
  }
  function guarda(analitica, accion) {
    var c = lee() || { historial: [] }, antes = c.actual && c.actual.analitica;
    c.actual = { fecha: new Date().toISOString(), version: C.versionCookies, accion: accion, tecnicas: true, analitica: analitica };
    c.historial = (c.historial || []).concat(c.actual).slice(-20);
    memoria = c;
    try { localStorage.setItem(CLAVE, JSON.stringify(c)); } catch (e) { /* navegación privada: solo dura esta visita */ }
    cierra();
    if (analitica) cargaAnalitica();
    else if (antes) { borraAnalitica(); location.reload(); }     // al retirar el permiso, se deja de medir ya
  }

  /* ---------- Analítica: solo tras aceptar ---------- */
  function cargaAnalitica() {
    var a = C.analitica || {};
    if (!a.id || /PENDIENTE/.test(a.id) || document.getElementById('analitica')) return;
    var s = document.createElement('script'); s.id = 'analitica'; s.async = true;
    if (a.proveedor === 'plausible') { s.src = 'https://plausible.io/js/script.js'; s.dataset.domain = a.id; }
    else if (a.proveedor === 'google') {
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(a.id);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', a.id);
    } else return;
    document.head.appendChild(s);
  }
  function borraAnalitica() {
    document.cookie.split(';').forEach(function (k) {
      k = k.split('=')[0].trim();
      if (!/^_ga/.test(k)) return;
      var h = location.hostname.split('.');
      for (var i = 0; i < h.length; i++) document.cookie = k + '=; Max-Age=0; path=/; domain=.' + h.slice(i).join('.');
      document.cookie = k + '=; Max-Age=0; path=/';
    });
  }

  /* ---------- Banner ---------- */
  function boton(t, a) { return '<button type="button" class="boton boton--borde" data-c="' + a + '">' + t + '</button>'; }
  function abre(configurar) {
    if (!caja) {
      caja = document.createElement('section');
      caja.className = 'cookies'; caja.setAttribute('aria-labelledby', 'ck-t'); caja.tabIndex = -1;
      document.body.insertBefore(caja, document.body.firstChild.nextSibling);
      caja.addEventListener('click', function (e) {
        var b = e.target.closest('[data-c]'); if (!b) return;
        var a = b.dataset.c;
        if (a === 'aceptar') guarda(true, 'aceptar');
        else if (a === 'rechazar') guarda(false, 'rechazar');
        else if (a === 'guardar') guarda(document.getElementById('ck-an').checked, 'configurar');
        else { abre(true); caja.focus(); }
      });
    }
    var c = lee(), act = !!(c && c.actual && c.actual.analitica);
    caja.innerHTML = configurar ?
      '<h2 id="ck-t">Elige qué cookies aceptas</h2>' +
      '<div class="cookies__op"><b id="ck-n1">Técnicas</b><input type="checkbox" class="interruptor" checked disabled aria-labelledby="ck-n1"><span>Guardan tu elección sobre las cookies. La web las necesita.</span></div>' +
      '<div class="cookies__op"><label for="ck-an"><b>Analítica</b></label><input type="checkbox" class="interruptor" id="ck-an"' + (act ? ' checked' : '') + '><span>Nos dicen qué páginas se visitan, para mejorar la web.</span></div>' +
      '<div class="cookies__botones">' + boton('Aceptar', 'aceptar') + boton('Rechazar', 'rechazar') + boton('Guardar', 'guardar') + '</div>' :
      '<h2 id="ck-t">Cookies</h2>' +
      '<p>Guardamos lo técnico y, si la aceptas, usamos analítica para saber qué páginas se visitan. Puedes cambiar de opinión cuando quieras desde el pie de la web. <a href="' + aCookies + '">Política de cookies</a></p>' +
      '<div class="cookies__botones">' + boton('Aceptar', 'aceptar') + boton('Rechazar', 'rechazar') + boton('Configurar', 'configurar') + '</div>';
    document.documentElement.classList.add('con-cookies');
    document.dispatchEvent(new Event('cookies'));
  }
  function cierra() {
    if (caja) { caja.remove(); caja = null; }
    document.documentElement.classList.remove('con-cookies');
    document.dispatchEvent(new Event('cookies'));
    if (volver) { volver.focus({ preventScroll: true }); volver = null; }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cookies]');
    if (b) { volver = b; abre(true); caja.focus(); }
  });
  // Escape cierra el panel solo si ya había una decisión guardada
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && caja && vigente(lee())) cierra(); });

  if (vigente(lee())) { if (lee().actual.analitica) cargaAnalitica(); }
  else abre(false);
})();
