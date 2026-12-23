// Cuentas del reparto y del almacén: orden de la ruta, carga de la furgoneta y sitio de cada producto.
// Son reglas fijas, sin IA y sin mandar nada fuera. El mismo archivo sirve para la aplicación y para la demo de la web.
(function (raiz, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else raiz.Logistica = f(); })(this, function () {
  'use strict';

  /* ---------- Horas y sitios ---------- */
  function minutos(h) { var m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(h || ''); return m ? m[1] * 60 + +m[2] : null; }
  function hora(m) { m = Math.round(m); return ('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  // Saca las coordenadas de «41.38, 2.17» o de un enlace largo de Google Maps. Si no las hay, null
  function punto(t) {
    t = String(t || '').trim(); try { t = decodeURIComponent(t); } catch (e) { /* se lee tal cual */ }
    var n = '(-?\\d{1,3}\\.\\d+)', m = new RegExp('!3d' + n + '!4d' + n).exec(t) || new RegExp('[?&](?:q|query|destination|ll)=' + n + ',\\s*\\+?' + n).exec(t) || new RegExp('@' + n + ',' + n).exec(t) || new RegExp('^\\(?' + n + '\\s*[,;\\s]\\s*' + n + '\\)?$').exec(t);
    if (!m) { m = /^(-?\d{1,3}),(\d+)\s*[,;\s]\s*(-?\d{1,3}),(\d+)$/.exec(t); if (m) m = [0, m[1] + '.' + m[2], m[3] + '.' + m[4]]; }
    return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null;
  }
  // Kilómetros por carretera, a ojo: la línea recta y un 30 % más
  function km(a, b) {
    var r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lon - a.lon) * r / 2);
    return 1.3 * 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
  }
  // Minutos de viaje: a 25 km/h por ciudad y a 60 km/h a partir de los 5 km
  function viaje(k) { return k <= 5 ? k * 2.4 : 12 + (k - 5); }
  // Lo que se tarda en cada parada: 5 minutos y medio más por bulto
  function descarga(bultos) { return 5 + (bultos || 0) / 2; }

  /* ---------- Orden de la ruta ---------- */
  // base: { lat, lon }. paradas: { lat, lon, desde, hasta, bultos }, con las horas en minutos o null. sale: minutos
  function recorre(base, orden, sale) {
    var t = sale, d = 0, tarde = 0, de = base, ps = orden.map(function (p) {
      var k = km(de, p), llega = t + viaje(k), empieza = p.desde !== null && p.desde !== undefined ? Math.max(llega, p.desde) : llega, pasa = p.hasta !== null && p.hasta !== undefined ? Math.max(0, empieza - p.hasta) : 0;
      d += k; tarde += pasa; t = empieza + descarga(p.bultos); de = p;
      return { llega: llega, espera: empieza - llega, tarde: pasa, acaba: t, km: k };
    });
    if (orden.length) { var v = km(de, base); d += v; t += viaje(v); }
    return { paradas: ps, km: d, vuelve: t, tarde: tarde };
  }
  // Primero que nadie se quede sin su hora. Luego, el menor tiempo y los menos kilómetros
  function ordena(base, paradas, sale) {
    var n = paradas.length; if (n < 2) return paradas.slice();
    var todo = [base].concat(paradas), D = todo.map(function (a) { return todo.map(function (b) { return km(a, b); }); });
    function paso(t, a, b) {
      var p = todo[b], x = t + viaje(D[a][b]); if (p.desde !== null && p.desde !== undefined) x = Math.max(x, p.desde);
      return { t: x + descarga(p.bultos), c: (p.hasta !== null && p.hasta !== undefined ? Math.max(0, x - p.hasta) * 1000 : 0) + D[a][b] / 2 };
    }
    function coste(o) { var t = sale, c = 0, a = 0; for (var i = 0; i < o.length; i++) { var s = paso(t, a, o[i]); t = s.t; c += s.c; a = o[i]; } return c + D[a][0] / 2 + t + viaje(D[a][0]) - sale; }
    var mejor = null, precio = Infinity;
    function mira(o) { var c = coste(o); if (c < precio - 1e-6) { precio = c; mejor = o; return true; } return false; }
    if (n <= 8) { // Con pocas paradas se prueban todas las formas
      var usado = [], ruta = [];
      (function sigue(a, t, c) {
        if (c + t - sale >= precio) return;
        if (ruta.length === n) { mira(ruta.slice()); return; }
        for (var i = 1; i <= n; i++) if (!usado[i]) { var s = paso(t, a, i); usado[i] = true; ruta.push(i); sigue(i, s.t, c + s.c); ruta.pop(); usado[i] = false; }
      })(0, sale, 0);
    } else { // Con más, se parte de varios órdenes y se mejora moviendo tramos
      var orden = todo.map(function (_, i) { return i; }).slice(1), cerca = [], quedan = orden.slice(), a = 0;
      while (quedan.length) { quedan.sort(function (x, y) { return D[a][x] - D[a][y]; }); a = quedan.shift(); cerca.push(a); }
      function tope(i) { return todo[i].hasta === null || todo[i].hasta === undefined ? 1e6 : todo[i].hasta; }
      var pruebas = 0, fin = null, total = Infinity;
      [cerca, cerca.slice().sort(function (x, y) { return tope(x) - tope(y); }), orden].forEach(function (o) {
        precio = Infinity; mira(o); var sigue = true;
        while (sigue && pruebas < 6e4) {
          sigue = false;
          for (var i = 0; i < n && !sigue; i++) for (var l = 1; l <= n - i && !sigue; l++) {
            var tramo = mejor.slice(i, i + l), resto = mejor.slice(0, i).concat(mejor.slice(i + l)), vuelto = tramo.slice().reverse();
            pruebas++; if (l > 1 && mira(resto.slice(0, i).concat(vuelto, resto.slice(i)))) { sigue = true; break; }
            if (l <= 3) for (var j = 0; j <= resto.length; j++) { pruebas += 2; if (mira(resto.slice(0, j).concat(tramo, resto.slice(j))) || (l > 1 && mira(resto.slice(0, j).concat(vuelto, resto.slice(j))))) { sigue = true; break; } }
          }
        }
        if (precio < total) { total = precio; fin = mejor; }
      });
      mejor = fin;
    }
    return mejor.map(function (i) { return todo[i]; });
  }
  // La ruta entera. mio: respeta el orden en que llegan las paradas. Las que no tienen sitio puesto van al final
  function ruta(base, paradas, sale, mio) {
    var con = paradas.filter(function (p) { return p.lat !== null && p.lat !== undefined; }), sin = paradas.filter(function (p) { return p.lat === null || p.lat === undefined; });
    if (!base || !con.length) return { calculada: false, paradas: paradas, sin: sin.length, maps: mapas(base, paradas) };
    var o = mio ? con : ordena(base, con, sale), r = recorre(base, o, sale), a = recorre(base, con, sale), antes = null;
    // Si alguien se queda sin su hora, busca si saliendo antes se llega a todos
    if (r.tarde && !mio) for (var s = sale - 15; s >= 300; s -= 15) { var x = ordena(base, con, s); if (!recorre(base, x, s).tarde) { antes = s; break; } if (con.length > 12 && sale - s >= 60) break; }
    return { calculada: true, paradas: o.map(function (p, i) { return Object.assign({}, p, r.paradas[i]); }).concat(sin), sin: sin.length, km: r.km, sale: sale, vuelve: r.vuelve, tarde: r.tarde, menos: a.km - r.km, menosTarde: a.tarde - r.tarde, antes: antes, luego: r.paradas[0].espera >= 15 ? sale + Math.floor(r.paradas[0].espera / 5) * 5 : null, maps: mapas(base, o.concat(sin)) };
  }
  // Un sitio para Google Maps: las coordenadas o, si no las hay, la dirección
  function enMapa(x) { return x && x.lat !== null && x.lat !== undefined ? x.lat + ',' + x.lon : x && x.direccion ? encodeURIComponent(x.direccion) : ''; }
  function comoLlegar(x) { var d = enMapa(x); return d ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + d : ''; }
  // Enlaces de Google Maps para conducir. Cada uno admite nueve paradas. Sin almacén puesto, sale de donde esté el móvil
  function mapas(base, ps) {
    var con = ps.map(enMapa).filter(Boolean), p = [enMapa(base)].concat(con, base ? enMapa(base) : []), r = []; if (!con.length) return r;
    for (var i = 0; i < p.length - 1; i += 10) { var f = Math.min(i + 10, p.length - 1), m = p.slice(i + 1, f); r.push('https://www.google.com/maps/dir/?api=1&travelmode=driving' + (p[i] ? '&origin=' + p[i] : '') + '&destination=' + p[f] + (m.length ? '&waypoints=' + m.join('%7C') : '')); }
    return r;
  }
  // Un plano sencillo: el almacén, las paradas numeradas y el camino. No es un mapa de calles
  function plano(base, ps) {
    ps = ps.filter(function (p) { return p.llega !== undefined; }); if (!base || !ps.length) return '';
    var t = [base].concat(ps), f = Math.cos(base.lat * Math.PI / 180), xs = t.map(function (p) { return p.lon * f; }), ys = t.map(function (p) { return -p.lat; });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys), an = Math.max.apply(0, xs) - x0, al = Math.max.apply(0, ys) - y0, e = Math.min(260 / (an || 1e-9), 130 / (al || 1e-9)), mx = (320 - an * e) / 2, my = (190 - al * e) / 2;
    var q = t.map(function (_, i) { return [Math.round(mx + (xs[i] - x0) * e), Math.round(my + (ys[i] - y0) * e)]; });
    return '<svg class="l-plano" viewBox="0 0 320 190" role="img" aria-label="Dibujo de la ruta, de la parada 1 a la ' + ps.length + '"><path d="M' + q.concat([q[0]]).join('L') + 'Z" fill="none"/>' + q.map(function (p, i) { return i ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11"/><text x="' + p[0] + '" y="' + (p[1] + 4) + '">' + i + '</text>' : ''; }).join('') + '<rect x="' + (q[0][0] - 9) + '" y="' + (q[0][1] - 9) + '" width="18" height="18" rx="4"/></svg>';
  }

  /* ---------- Sitio de cada producto en el almacén ---------- */
  // Los huecos, del más cercano a la salida al más lejano. La salida está junto al hueco 1 del pasillo A
  function huecos(pasillos, porPasillo) {
    var r = [];
    for (var a = 0; a < pasillos; a++) for (var i = 1; i <= porPasillo; i++) r.push({ hueco: String.fromCharCode(65 + a) + '-' + ('0' + i).slice(-2), pasillo: a, lejos: a * 2 + i });
    return r.sort(function (x, y) { return x.lejos - y.lejos || x.pasillo - y.pasillo; });
  }
  // A: lo que más sale, hasta juntar el 80 % de las salidas. B: hasta el 95 %. C: el resto
  function clases(productos) {
    var o = productos.slice().sort(function (a, b) { return b.veces - a.veces || (a.codigo < b.codigo ? -1 : 1); }), t = o.reduce(function (s, p) { return s + p.veces; }, 0), van = 0;
    return o.map(function (p) { var c = !p.veces || van >= t * 0.95 ? 'C' : van >= t * 0.8 ? 'B' : 'A'; van += p.veces; return Object.assign({}, p, { clase: c }); });
  }
  // productos: { codigo, nombre, veces, hueco }. Devuelve el plano, dónde va lo que no tiene sitio y qué cambios compensan
  function almacen(productos, pasillos, porPasillo) {
    var hs = huecos(pasillos, porPasillo), ps = clases(productos), en = {}, de = {};
    var nA = ps.filter(function (p) { return p.clase === 'A'; }).length, nB = ps.filter(function (p) { return p.clase === 'B'; }).length;
    nA = Math.max(nA, Math.round(hs.length * 0.2)); nB = Math.max(nB, Math.round(hs.length * 0.3));
    hs.forEach(function (h, i) { h.zona = i < nA ? 'A' : i < nA + nB ? 'B' : 'C'; de[h.hueco] = h; });
    ps.forEach(function (p) { if (de[p.hueco] && !en[p.hueco]) en[p.hueco] = p; else p.hueco = ''; });
    // Sitio para lo que no tiene: el hueco libre más cercano de su zona. Si está llena, el siguiente
    var libre = {}; hs.forEach(function (h) { libre[h.hueco] = !en[h.hueco]; });
    var sitios = {};
    ps.filter(function (p) { return !p.hueco; }).forEach(function (p) {
      var l = hs.filter(function (h) { return libre[h.hueco]; }), h = l.filter(function (x) { return x.zona === p.clase; })[0] || l.filter(function (x) { return x.zona > p.clase; })[0] || l[l.length - 1];
      if (h) { sitios[p.codigo] = h.hueco; libre[h.hueco] = false; }
    });
    // Cambios: lo que más sale y está lejos, por lo que menos sale y está cerca. Los cinco que más paseos ahorran
    var pone = {}, ahora = 0, luego = 0, cambios = []; ps.forEach(function (p) { if (p.hueco) { pone[p.hueco] = p; ahora += p.veces * de[p.hueco].lejos; } }); luego = ahora;
    while (cambios.length < 5) {
      var m = null;
      Object.keys(pone).forEach(function (k) {
        var p = pone[k]; if (p.clase === 'C' || de[k].zona <= p.clase) return;
        hs.forEach(function (h) { if (h.zona !== p.clase) return; var q = pone[h.hueco]; if (!q && !libre[h.hueco]) return; var g = (p.veces - (q ? q.veces : 0)) * (de[k].lejos - h.lejos); if (g > 0 && (!q || q.clase > p.clase) && (!m || g > m.g)) m = { g: g, p: p, q: q, de: k, a: h.hueco }; });
      });
      if (!m) break;
      pone[m.a] = m.p; if (m.q) pone[m.de] = m.q; else { delete pone[m.de]; libre[m.de] = true; libre[m.a] = false; }
      luego -= m.g; cambios.push({ codigo: m.p.codigo, nombre: m.p.nombre, veces: m.p.veces, de: m.de, a: m.a, por: m.q ? { codigo: m.q.codigo, nombre: m.q.nombre, veces: m.q.veces } : null });
    }
    return { huecos: hs, en: en, productos: ps, sitios: sitios, cambios: cambios, menos: ahora ? Math.round((1 - luego / ahora) * 100) : 0 };
  }
  function lejos(hueco) { var m = /^([A-Z])-(\d+)$/.exec(hueco || ''); return m ? (m[1].charCodeAt(0) - 65) * 1000 + +m[2] : 1e6; }

  return { minutos: minutos, hora: hora, punto: punto, km: km, recorre: recorre, ordena: ordena, ruta: ruta, mapas: mapas, comoLlegar: comoLlegar, plano: plano, huecos: huecos, clases: clases, almacen: almacen, lejos: lejos };
});
