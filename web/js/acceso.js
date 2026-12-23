/* ==========================================================================
   INICIAR SESIÓN
   --------------------------------------------------------------------------
   Todavía no hay cuentas: este formulario no envía ni guarda lo que se escribe.
   Cuando exista la aplicación, pon su dirección en URL_ACCESO (js/config.js).
   ========================================================================== */
(function () {
  'use strict';
  var C = window.CONFIG, f = document.getElementById('acceso'), err = document.getElementById('a-error');
  if (C.URL_ACCESO && !/PENDIENTE/.test(C.URL_ACCESO)) { location.replace(C.URL_ACCESO); return; }
  document.querySelectorAll('[data-cfg=nombre]').forEach(function (e) { e.textContent = C.nombre; });

  function fallo(id, t) {
    err.textContent = t;
    ['a-email', 'a-clave'].forEach(function (x) { document.getElementById(x).setAttribute('aria-invalid', x === id); });
    if (id) document.getElementById(id).focus();
  }
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var correo = document.getElementById('a-email').value.trim(), clave = document.getElementById('a-clave');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return fallo('a-email', 'Escribe un correo válido.');
    if (!clave.value) return fallo('a-clave', 'Escribe tu contraseña.');
    clave.value = '';
    fallo('', 'El acceso aún no está abierto. Activamos las cuentas al empezar cada piloto.');
  });
})();
