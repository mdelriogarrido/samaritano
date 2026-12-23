/* ==========================================================================
   CALCULADORA DE AHORRO
   Los valores iniciales, el precio y los días laborables están en config.js
   ========================================================================== */
(function () {
  'use strict';
  var C = window.CONFIG, caja = document.getElementById('calculadora');
  if (!caja || !C) return;
  var id = function (x) { return document.getElementById(x); };
  var campos = { 'c-pedidos': C.calculadora.pedidosDia, 'c-minutos': C.calculadora.minutosPedido, 'c-coste': C.calculadora.costeHora };
  function miles(v) { return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function calcula() {
    var v = Object.keys(campos).map(function (k) {
      var e = id(k), n = parseFloat(e.value.replace(',', '.'));
      return isFinite(n) && n > 0 ? Math.min(n, +e.max) : 0;
    });
    var horas = v[0] * v[1] * C.diasLaborablesMes / 60, euros = horas * v[2], plan = +C.precioMes;
    id('r-horas').textContent = horas < 10 ? horas.toFixed(1).replace('.', ',').replace(',0', '') : miles(horas);
    id('r-euros').textContent = id('r-mano').textContent = miles(euros);
    var tope = Math.max(euros, plan, 1);
    id('b-mano').style.transform = 'scaleX(' + euros / tope + ')';
    id('b-plan').style.transform = 'scaleX(' + plan / tope + ')';
    var dif = Math.round(euros) - plan;
    id('r-saldo').textContent = !euros ? 'Rellena los tres datos para ver el resultado.'
      : dif > 0 ? 'Diferencia estimada: ' + miles(dif) + ' € al mes, y ' + id('r-horas').textContent + ' horas para otra cosa.'
      : 'Con este volumen, el servicio cuesta más de lo que te ahorra. Háblalo con nosotros antes de contratar.';
  }
  Object.keys(campos).forEach(function (k) {
    var n = id(k), r = id(k + '-r');
    n.value = campos[k]; r.value = campos[k];
    n.addEventListener('input', function () { if (n.value) r.value = n.value; calcula(); });
    n.addEventListener('blur', function () {              // corrige valores imposibles al salir
      var x = parseFloat(n.value); n.value = !(x >= +n.min) ? n.min : Math.min(x, +n.max); r.value = n.value; calcula();
    });
    r.addEventListener('input', function () { n.value = r.value; calcula(); });
  });
  calcula();
})();
