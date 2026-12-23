/* ==========================================================================
   LECTOR DE PEDIDOS (motor de la demo)
   --------------------------------------------------------------------------
   Convierte un texto libre en líneas de pedido usando reglas. No hay IA ni
   servidores: todo ocurre en el navegador del visitante.

   Uso:  Lector.leer(texto, productos, { historial, tallas })
   Devuelve: { lineas: [...], notas: [...] }

   Pasos:
     1. Normalizar (minúsculas, sin tildes) sin mover las posiciones, para poder
        subrayar luego el texto original.
     2. Trocear en segmentos (saltos de línea, comas, "y dos cajas…").
     3. En cada segmento: apartar fechas y tallas, sacar cantidad y unidad, y
        buscar el producto con lo que queda.
     4. Unir los segmentos que se completan entre sí ("cava, el brut").
     5. Decidir el estado: seguro, revisar o no encontrado.
   ========================================================================== */
(function (raiz) {
  'use strict';

  /* ---------- 1. Vocabulario ---------- */

  var NUMEROS = {
    un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
    dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22,
    veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
    veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80,
    noventa: 90, cien: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, quinientos: 500, quinientas: 500, mil: 1000
  };
  var PAL = Object.keys(NUMEROS).sort(function (a, b) { return b.length - a.length; }).join('|');
  var DECENAS = 'treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa';
  var DIG = '\\d{1,4}(?:[.,]\\d{1,2})?';
  var NUM = '(?:(?:' + DECENAS + ') y (?:un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)|' + DIG + '|(?:' + PAL + ')(?![a-z]))';

  var UNIDADES = {
    caja: 'cajas?|cajitas?|cjs?|caj|cajones|cajon',
    botella: 'botellas?|botes? de vino|bots?|botell?',
    par: 'pares|par|prs',
    unidad: 'unidades|unidad|uds?|unids?|und|piezas?|pzas?|pz',
    rollo: 'rollos?|rollitos?|bobinas?',
    metro: 'metros?|mts?|mtrs?',
    barra: 'barras?|tiras?',
    bote: 'botes?|latas?|bidones|bidon',
    kilo: 'kilos?|kilitos?|kgs?',
    saco: 'sacos?',
    paquete: 'paquetes?|packs?|pqts?',
    garrafa: 'garrafas?'
  };
  var UNI = Object.keys(UNIDADES).map(function (k) { return UNIDADES[k]; }).join('|');

  // Palabras que no ayudan a reconocer el producto
  var VACIAS = {};
  ('de del la el los las al a en con y e o u para por que lo un una uno unos unas me te nos os se mi su mas menos tambien tb tmb ' +
   'ponme ponnos ponedme poned pon mandame mandanos mandadme mandad manda enviame envianos enviadme enviad envia apuntame apunta apuntad traeme traenos quiero queria queriamos quisiera ' +
   'querria haces fresquito fresquita frio fria frios frias necesito necesitamos necesitaria necesitaba falta faltan hace hacen reponer repon pedir pido pedimos pedido pasame va van vale ok okey ' +
   'siempre mismo misma mismos otra otro otras otros vez veces tipo ese esa esos esas este esta estos estas si puede puedes podeis pueda ser favor porfa ' +
   'porfavor gracias hola buenas buenos buen dias dia tardes noches tienes teneis tienen hay ahi ya semana proximo proxima solo nada cosa cosas ah oye pues entonces ' +
   'aprox habitual habituales normal normales bien fresco fresca bueno buena vino vinos aparte ademas luego les le como sea seria serian cada total ' +
   'referencia ref articulo art cantidad cant').split(' ').forEach(function (p) { VACIAS[p] = 1; });

  var DIAS = 'lunes|martes|miercoles|jueves|viernes|sabado|domingo';
  var MESES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';

  // Fechas, horas, teléfonos, precios… Se apartan para que sus números no confundan
  var AJENOS = [
    { re: new RegExp('(?:para |entrega |antes d)?(?:el |este |del |los )?(?:' + DIAS + ')(?: (?:que viene|proximo|dia \\d{1,2}|\\d{1,2}(?! (?:' + UNI + '|de )(?![a-z]))))?(?: (?:sin falta|por la (?:manana|tarde)|a primera hora))?(?![a-z])', 'g'), nota: true },
    { re: /(?:para |recoger )?(?:manana|hoy|pasado manana)(?: (?:por la (?:manana|tarde)|sin falta|a primera hora))?(?![a-z])/g, nota: true },
    { re: /(?:para )?(?:la semana que viene|esta semana|la proxima semana|el finde|fin de semana)(?![a-z])/g, nota: true },
    { re: /(?:antes de |sobre |a partir de |a |de )las? \d{1,2}(?::\d{2})?(?: ?h)?(?![\d])/g, nota: true },
    { re: new RegExp('(?:el |dia )?\\d{1,2} de (?:' + MESES + ')(?: de \\d{4})?', 'g'), nota: true },
    { re: /(?:para )?(?:el )?dia \d{1,2}(?!\d)/g, nota: true },
    { re: /\b\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\b/g, nota: true },
    { re: /\b\d{1,2}:\d{2}\b(?: ?h)?/g, nota: true },
    { re: /(?:\+34 ?)?\b[6789]\d{2}[ .]?\d{3}[ .]?\d{3}\b|\b[6789]\d{2}(?:[ .]\d{2}){3}\b/g, nota: true },
    { re: /[\w.+-]+@[\w.-]+/g },
    { re: /\d+(?:[.,]\d+)? ?(?:€|euros?\b|eur\b)/g },
    { re: /(?:lo antes posible|cuanto antes|por favor|si puede ser|cuando pued\w+|si (?:os |te )?quedan?|si hay|si ten\w+|muchas gracias|mil gracias|gracias|porfa(?:vor)?)(?![a-z])/g },
    { re: /\b\d+(?:[.,]\d+)? ?(?:cl|ml)\b/g }
  ];

  var PARECE_NOTA = /entreg|direccion|llama|albaran|factura|urgente|portes|puerta|recog|posible|cuanto antes|\bobra\b|horario|almacen|telefono/;
  var NEGACION = /\bno (?!olvid|te olvid|os olvid|falt)|\bnada de\b|\bquita|\banula|\bcancela/;
  var CORRIGE = /\b(?:mejor|digo|perdon|rectifico|en realidad)\b/;
  var ABREVIATURAS = /(?:^|[^a-z])(?:cj|cjs|caj|kg|kgs|uds?|und|unid|bots?|t|ref|num|n|aprox|m|mts?|pz|pzas?|art|cant)$/;

  /* ---------- 2. Utilidades de texto ---------- */

  // Minúsculas y sin tildes, carácter a carácter: la longitud no cambia
  function normaliza(t) {
    var s = '';
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (c === '×') c = 'x';
      else if (c === '’' || c === '‘' || c === '´') c = "'";
      else if (c === '“' || c === '”' || c === '″') c = '"';
      else if (c === '\u00a0' || c === '\r') c = ' ';
      else if (c !== 'º' && c !== 'ª' && c !== '½' && c !== '¾') c = (c.normalize('NFD').charAt(0) || ' ').toLowerCase().charAt(0);
      s += c;
    }
    return s;
  }
  function espacios(n) { return new Array(n + 1).join(' '); }
  function borra(s, ini, fin) { return s.slice(0, ini) + espacios(fin - ini) + s.slice(fin); }

  // Raíz sencilla: iguala singular/plural y masculino/femenino
  function raizDe(p) {
    if (/\d/.test(p)) return p;
    if (p.length > 3 && p.slice(-1) === 's') p = p.slice(0, -1);
    if (p.length > 4 && p.slice(-1) === 'e') p = p.slice(0, -1);
    else if (p.length > 4 && /[ao]$/.test(p)) p = p.slice(0, -1);
    return p;
  }

  function palabras(s) {
    // "te de cobre" es una pieza; "te paso el pedido" no
    s = s.replace(/\btes\b|\bte(?= (?:de )?(?:cobre|\d))/g, 'tee').replace(/\b\d+(?:[.,]\d+)? ?(?:cl|ml)\b/g, ' ')
      .replace(/½/g, ' 1/2 ').replace(/¾/g, ' 3/4 ')
      .replace(/\b(?:media pulgada|de media)\b/g, ' 1/2 ')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/(\d)\s*(?:mm2?|cm|m|l|a|w|litros?|pulgadas?|amperios?)(?![a-z0-9])/g, '$1 ');
    var m = s.match(/\d+\/\d+|\d+\.\d+|[a-z]+-?\d+[a-z0-9]*|\d+|[a-z]+/g) || [];
    return m.filter(function (p) { return !VACIAS[p] && (p.length > 1 || /\d/.test(p)); }).map(raizDe);
  }

  // Distancia de edición (con letras cambiadas de sitio)
  function distancia(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // Igualamos letras que suenan igual: "berdejo" = "verdejo", "kava" = "cava"
  function fonetica(p) {
    return p.replace(/ny/g, 'n').replace(/v/g, 'b').replace(/h/g, '').replace(/ll/g, 'y').replace(/qu/g, 'k')
      .replace(/c([ei])/g, 'z$1').replace(/c/g, 'k').replace(/z/g, 's').replace(/g([ei])/g, 'j$1').replace(/(.)\1/g, '$1');
  }
  function parecido(a, b) {
    if (a === b) return 1;
    if (/\d/.test(a) || /\d/.test(b)) return 0;            // los números, exactos
    var n = Math.min(a.length, b.length);
    if (n < 3) return 0;
    if (fonetica(a) === fonetica(b)) return 0.96;
    if (n < 4) return 0;
    var dist = Math.min(distancia(a, b), distancia(fonetica(a), fonetica(b)));
    if (dist === 1 && n >= 4) return a[0] === b[0] || n >= 6 ? 0.9 : 0;
    if (dist === 2 && (n >= 7 || (n >= 6 && a.split('').sort().join('') === b.split('').sort().join('')))) return 0.82;
    return 0;
  }

  /* ---------- 3. Índice del catálogo ---------- */

  function indexa(productos) {
    var frec = {}, numericos = {};
    var fichas = productos.map(function (p) {
      var frases = [p.nombre].concat(p.alias).map(function (f, i) {
        return { texto: f, alias: i > 0, tokens: palabras(normaliza(f).replace(/\b\d+ ?cl\b/g, ' ')) };
      });
      var union = {};
      frases.forEach(function (f) { f.tokens.forEach(function (t) { union[t] = 1; }); });
      Object.keys(union).forEach(function (t) {
        frec[t] = (frec[t] || 0) + 1;
        if (/^\d/.test(t)) numericos[t] = 1;
      });
      return { p: p, frases: frases, union: Object.keys(union) };
    });
    var n = productos.length;
    return {
      fichas: fichas, numericos: numericos, conoce: function (t) { return !!frec[t]; },
      peso: function (t) { return frec[t] ? 0.5 + Math.log(1 + n / frec[t]) / Math.log(1 + n) : 0.8; },
      porCodigo: productos.reduce(function (o, p) { o[normaliza(p.codigo)] = p; return o; }, {})
    };
  }

  function mejorEn(t, lista) {
    var m = { s: 0, t: null };
    for (var i = 0; i < lista.length; i++) { var s = parecido(t, lista[i]); if (s > m.s) m = { s: s, t: lista[i] }; }
    return m;
  }

  // Puntúa cada producto frente a las palabras del cliente (0 a 1)
  function busca(tokens, indice) {
    if (!tokens.length) return [];
    return indice.fichas.map(function (f) {
      var total = 0, hallado = 0, corregido = false;
      tokens.forEach(function (t) {
        var w = indice.peso(t), m = mejorEn(t, f.union);
        if (!m.t && !/\d/.test(t)) {                       // palabra mal escrita: pesa como la correcta
          w = 0.8;
        } else if (m.t) w = indice.peso(m.t);
        total += w; hallado += w * m.s;
        if (m.s > 0 && m.s < 1) corregido = true;
      });
      var cubreCliente = hallado / total;
      var cubreFrase = 0, frase = '';
      f.frases.forEach(function (fr) {
        var tot = 0, ok = 0;
        fr.tokens.forEach(function (t) { var w = indice.peso(t); tot += w; ok += w * mejorEn(t, tokens).s; });
        var c = tot ? ok / tot : 0;
        if (c > cubreFrase + 0.001) { cubreFrase = c; frase = fr.texto; }
      });
      return { p: f.p, puntos: cubreCliente * (0.72 + 0.28 * cubreFrase), cubre: cubreCliente, frase: frase, corregido: corregido };
    }).sort(function (a, b) { return b.puntos - a.puntos; });
  }

  /* ---------- 4. Troceado ---------- */

  function trocea(n) {
    var trozos = [], pos = 0;
    n.split('\n').forEach(function (linea) {
      var ini = pos, fin = pos + linea.length;
      pos = fin + 1;
      if (!linea.trim()) return;
      // Prefijo de una conversación de WhatsApp exportada: "[12/1/26, 9:14] Bar Pepe:"
      var m = linea.match(/^\s*\[?\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:- )?[^:]{1,40}:\s*/);
      if (m) ini += m[0].length;
      // Cabeceras de correo
      if (/^\s*(?:de|para|asunto|enviado|fecha|cc)\s*:/.test(linea) && !/\d+ (?:cajas|uds|pares)/.test(linea)) return;
      // Viñetas y numeración: "- ", "• ", "1) "
      m = n.slice(ini, fin).match(/^\s*(?:[-*•·–—>]+\s*|\d{1,2}[.)]\s+(?=\S))/);
      if (m) ini += m[0].length;
      var cuerpo = n.slice(ini, fin);
      if (/\t/.test(cuerpo) || (cuerpo.match(/\|/g) || []).length > 1) { trozos.push({ ini: ini, fin: fin, tabla: true, linea: ini }); return; }

      var cortes = [], r, re = /[;•!?]|,|\.(?=\s|$)|:|\s[-–—]\s|\+|\n/g;
      while ((r = re.exec(cuerpo))) {
        var i = r.index, antes = cuerpo.slice(0, i), desp = cuerpo.slice(i + r[0].length);
        if (r[0] === ',' && /\d$/.test(antes) && /^\d/.test(desp)) continue;        // 2,5
        if (r[0] === ':' && /\d$/.test(antes) && /^\d\d/.test(desp)) continue;       // 12:30
        if (r[0] === '.' && ABREVIATURAS.test(antes)) continue;                     // "3 cj. crianza"
        if (r[0] === '+' && /^\s*34/.test(desp)) continue;
        cortes.push([i, i + r[0].length]);
      }
      // " y dos cajas…", " y otra de…", " mas 3…"
      var reY = new RegExp('\\s(?:y|e|mas)\\s+(?=(?:tambien |ademas |luego |un par |media docena |una docena |(?:caja|docena) y media |media caja |otr[oa]s? |' + NUM + '(?![\\/]|(?!m(?![a-z]))[a-z])))', 'g');
      while ((r = reY.exec(cuerpo))) {
        var a2 = cuerpo.slice(0, r.index);
        var d2 = cuerpo.slice(r.index + r[0].length);
        if (new RegExp('(?:' + DECENAS + ')$').test(a2) && /^(?:un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)(?![a-z])/.test(d2)) continue;
        cortes.push([r.index, r.index + r[0].length]);
      }
      // "6 botellas de fino y tinto 2 cajas"
      var reY2 = new RegExp('\\s(?:y|e)\\s+(?=[a-z][a-z ]{2,30} \\(?' + DIG + '\\s*(?:' + UNI + ')(?![a-z]))', 'g');
      while ((r = reY2.exec(cuerpo))) if (new RegExp('(?:^|[\\s(])' + NUM + '\\s').test(cuerpo.slice(0, r.index)) && !new RegExp('(?:^|\\s)' + NUM + '(?:\\s|$)').test((cuerpo.slice(r.index + r[0].length).match(/^[a-z ]+/) || [''])[0])) cortes.push([r.index, r.index + r[0].length]);
      cortes.sort(function (x, y) { return x[0] - y[0]; });
      var p0 = 0;
      cortes.concat([[cuerpo.length, cuerpo.length]]).forEach(function (c) {
        if (c[0] > p0 && cuerpo.slice(p0, c[0]).trim()) trozos.push({ ini: ini + p0, fin: ini + c[0], linea: ini });
        p0 = Math.max(p0, c[1]);
      });
    });
    return trozos;
  }

  // "3 cajas crianza 2 cajas verdejo 1 caja rosado" → tres trozos
  function separaSeguidos(trozos, n, indice) {
    var fuera = [];
    trozos.forEach(function (tr) {
      if (tr.tabla) { fuera.push(tr); return; }
      var s = n.slice(tr.ini, tr.fin), desde = 0, r;
      var re = new RegExp('(?:^|\\s)(' + NUM + ')\\s*(?:(?:' + UNI + ')(?![a-z])|de(?![a-z]))', 'g');
      while ((r = re.exec(s))) {
        var i = r.index + r[0].indexOf(r[1]);
        if (i <= desde) continue;
        var previo = s.slice(desde, i);
        var tieneCantidad = new RegExp('(?:^|\\s)' + NUM + '(?=\\s)').test(previo) && palabras(previo.replace(new RegExp('^\\s*' + NUM), ' ').replace(new RegExp('(?:^|\\s)(?:' + UNI + ')(?![a-z])', 'g'), ' ')).length > 0;
        var medida = /(?:^|[\s\d])(?:de|del|a|x|\/|talla|num|n)\s*$/.test(previo) || (/ de$/.test(r[0]) && indice.numericos[r[1]]);
        // "codo 22 10 uds": el primer número es la medida, no otra línea
        var primero = new RegExp('^\\s*(?:[a-z]+ )*?' + NUM + '\\s').exec(previo);
        if (primero && !new RegExp('^\\s*(?:y |tambien |ponme |mandame |quiero |necesito )*' + NUM).test(previo)) tieneCantidad = tieneCantidad && new RegExp(NUM + '\\s*(?:' + UNI + ')(?![a-z])').test(previo);
        if (tieneCantidad && !medida) { fuera.push({ ini: tr.ini + desde, fin: tr.ini + i, linea: tr.linea }); desde = i; }
      }
      // "4 codos del 15 6 codos del 22", "10 enchufes 5 interruptores"
      var re3 = new RegExp('\\s(' + NUM + ')\\s+([a-z]{3,})', 'g'), s0 = desde;
      while ((r = re3.exec(s))) {
        var j = r.index + 1, prev = s.slice(desde, j);
        if (j <= s0 || !new RegExp('^\\s*(?:[a-z]+\\s+){0,3}?' + NUM + '\\s+[a-z]').test(prev)) continue;
        if (/(?:^|\s)(?:de|del|a|talla|num|n|y)\s*$/.test(prev)) continue;
        var pal = palabras(r[2])[0];
        var esMedida = indice.numericos[r[1].replace(',', '.')] && (prev.match(/\d+/g) || []).length < 2;
        if (pal && indice.conoce(pal) && !esMedida && palabras(prev.replace(/\d+/g, ' ')).length) { fuera.push({ ini: tr.ini + desde, fin: tr.ini + j, linea: tr.linea }); desde = j; re3.lastIndex = j; }
      }
      fuera.push({ ini: tr.ini + desde, fin: tr.fin, linea: tr.linea });
    });
    return fuera;
  }

  /* ---------- 5. Cantidad, unidad y talla ---------- */

  function valor(t) {
    t = t.trim();
    if (/^\d/.test(t)) return parseFloat(t.replace(',', '.'));
    var y = t.split(' y ');
    return y.reduce(function (a, p) { return a + (NUMEROS[p.trim()] || 0); }, 0);
  }
  function unidadDe(t) {
    for (var k in UNIDADES) if (new RegExp('^(?:' + UNIDADES[k] + ')$').test(t.trim())) return k;
    return t.trim() === 'm' ? 'metro' : null;
  }

  function sacaCantidad(s, indice) {
    var r, U = '(' + UNI + ')(?![a-z])';
    function listo(cant, uni, fuerza, m, extra) {
      var o = { cantidad: cant, unidad: uni, fuerza: fuerza, resto: borra(s, m.index, m.index + m[0].length), ini: m.index };
      for (var k in extra || {}) o[k] = extra[k];
      return o;
    }
    var B = '(?:^|[^a-z0-9/.,])';
    function con(re) { r = new RegExp(re).exec(s); return r; }

    if (con(B + '(?:(' + NUM + ') )?docenas?(?: y media)?(?: de)?(?: ' + U + ')?')) {
      var media = /(?:^|\s)media\s*$/.test(s.slice(0, r.index + (/^\s/.test(r[0]) ? 1 : 0)));
      var c = (r[1] ? valor(r[1]) : 1) * 12;
      if (media) { c = 6; var j = s.slice(0, r.index + 1).lastIndexOf('media'); r = { 0: s.slice(j, r.index + r[0].length), index: j, 2: r[2] }; }
      else if (/ y media/.test(r[0])) c += 6;
      return listo(c, r[2] ? unidadDe(r[2]) : null, 3, r, { docena: true });
    }
    if (con(B + '(?:un )?par de (?:' + '(' + UNIDADES.caja + '|' + UNIDADES.botella + '|' + UNIDADES.rollo + '|' + UNIDADES.metro + '|' + UNIDADES.barra + '|' + UNIDADES.bote + '))(?![a-z])')) return listo(2, unidadDe(r[1]), 3, r);
    if (con(B + '(?:(' + NUM + ') )?' + U + ' y media')) return listo((r[1] ? valor(r[1]) : 1) + 0.5, unidadDe(r[2]), 3, r);
    if (con(B + 'medi[ao] ' + U)) return listo(0.5, unidadDe(r[1]), 3, r);
    if (con(B + '(' + NUM + ')\\s*(?:x\\s*)?' + U)) return listo(valor(r[1]), unidadDe(r[2]), 3, r, { parSuelto: /^un$/.test(r[1].trim()) && unidadDe(r[2]) === 'par' });
    if (con(B + '(\\d{1,4}(?:[.,]\\d)?)\\s?(m)(?![a-z0-9²])')) {
      // "20 m de tubo": solo si va delante; "cinta 20 m" sería una medida
      if (/^\s*\S*\s*$/.test(s.slice(0, r.index)) || !indice.numericos[r[1]]) return listo(valor(r[1]), 'metro', 3, r);
    }
    if (con(B + U + '\\s*[:=x-]?\\s*(\\d{1,4})(?![\\d/.,]*\\d|\\s?(?:mm|cm))')) return listo(valor(r[2]), unidadDe(r[1]), 3, r);
    if (con('(?:^|[\\s(])x\\s?(\\d{1,4})(?!\\d)')) return listo(valor(r[1]), null, 3, r);
    if (con('(?:^|\\s)(\\d{1,4})\\s?x(?=\\s|[a-z]{3})')) return listo(valor(r[1]), null, 3, r);

    var noMedida = '(?!\\s?(?:mm|cm|cl|l|a|w|v|pulgadas?|litros?)(?![a-z])|[/.,]\\d|\\s?")';
    if (con('^\\s*(?:[a-z]+\\s+){0,5}?(' + NUM + ')' + noMedida + '(?=\\s|$)')) {
      var antes = s.slice(0, r.index + r[0].length - r[1].length), limpio = palabras(antes).length === 0 && !/(?:^|\s)(?:de|del|a|te)\s*$/.test(antes);
      if (limpio) {
        var art = /^una?$|^uno$/.test(r[1].trim());
        var ini = r.index + r[0].length - r[1].length;
        return { cantidad: valor(r[1]), unidad: null, fuerza: art ? 1 : 2, articulo: art, ini: ini, resto: borra(s, ini, ini + r[1].length), hereda: /^\s+del?(?![a-z])/.test(s.slice(ini + r[1].length)) };
      }
    }
    if (con('(?:^|\\s)otr[oa]s?(?: (' + NUM + '))?(?![a-z])')) return listo(r[1] ? valor(r[1]) : 1, null, 2, r, { hereda: true });
    // Número al final o suelto que no sea una medida del catálogo ("grifo lavabo 2")
    var re = new RegExp('(^|\\s|\\(|=)(' + NUM + ')' + noMedida + '(?=\\s|\\)|$)', 'g'), ult = null;
    while ((r = re.exec(s))) {
      if (/(?:^|\s)(?:de|del|a|al|talla|num|n|nº)\s*$/.test(s.slice(0, r.index + r[1].length))) continue;
      if (/^una?$|^uno$/.test(r[2].trim()) || (/^\d/.test(r[2]) && indice.numericos[r[2]] && /^\s*\S+/.test(s.slice(0, r.index)) && s.slice(r.index + r[0].length).trim() !== '')) continue;
      ult = r;
      if (!(/^\d/.test(r[2]) && indice.numericos[r[2]])) break;
    }
    // "codo cobre 22": un único número que coincide con una medida es la medida
    if (ult && !(/^\d/.test(ult[2]) && indice.numericos[ult[2]] && (s.match(/\d+/g) || []).length === 1)) {
      var k0 = ult.index + ult[1].length;
      return { cantidad: valor(ult[2]), unidad: null, fuerza: 1, ini: k0, resto: borra(s, k0, k0 + ult[2].length) };
    }
    // Unidad sin número: "unos rollos de teflón"
    if (con(B + '(?:unos |unas |algunos |algunas |varios |varias )?' + U)) return listo(null, unidadDe(r[1]), 0, r);
    return { cantidad: null, unidad: null, fuerza: 0, resto: s };
  }

  function sacaTalla(s) {
    var r = /\b(?:del?|de la|tallas?|num|nº|n)?\s*(3[4-9]|4[0-8]) (?:al?|hasta(?: el| la)?) (?:la )?(3[4-9]|4[0-8])\b/.exec(s);
    if (r) return { talla: r[1] + '-' + r[2], rango: true, resto: borra(s, r.index, r.index + r[0].length) };
    r = /\b(?:en )?(?:tallas?|t\.?|num(?:ero)?|nº|n\.?|del|de la|en el|en la|en un)\s*(3[4-9]|4[0-8])\b(?! (?:pares|cm))/.exec(s);
    if (r) return { talla: r[1], resto: borra(s, r.index, r.index + r[0].length) };
    return { talla: null, resto: s };
  }

  /* ---------- 6. Tablas pegadas (Excel) ---------- */

  function esCabecera(celdas) {
    return celdas.filter(function (c) { return /^(?:cantidad|cant\.?|uds?\.?|unidad(?:es)?|producto|articulo|descripcion|material|modelo|talla|codigo|ref\.?|referencia|pares|concepto|formato|observaciones|precio|importe)$/.test(c.trim()); }).length >= 2;
  }
  function leeCeldas(celdas, cab, indice, conTallas) {
    var o = { cantidad: null, unidad: null, talla: null, texto: [], codigo: null };
    celdas.forEach(function (c, i) {
      c = c.trim(); if (!c) return;
      var h = (cab && cab[i] || '').trim();
      if (/^(?:precio|importe|observaciones|formato)$/.test(h)) return;
      if (indice.porCodigo[c]) { o.codigo = c; return; }
      if (/^\d+(?:[.,]\d+)?$/.test(c)) {
        var v = valor(c);
        if (/^cant|^uds?|^unidades|^pares$/.test(h)) { o.cantidad = v; if (h === 'pares') o.unidad = 'par'; return; }
        if (h === 'talla' || (!h && conTallas && v >= 34 && v <= 48 && o.talla === null && celdas.length > 2)) { o.talla = c; return; }
        if (!h && o.cantidad === null && v > 0 && v < 5000) o.cantidad = v;
        return;
      }
      if (unidadDe(c.replace(/\.$/, ''))) { o.unidad = unidadDe(c.replace(/\.$/, '')); return; }
      o.texto.push(c);
    });
    return o;
  }

  /* ---------- 7. Lectura completa ---------- */

  function leer(textoOriginal, productos, opciones) {
    opciones = opciones || {};
    var historial = opciones.historial || {};
    var texto = String(textoOriginal || '').normalize('NFC').slice(0, 6000);
    var n = normaliza(texto), indice = indexa(productos);
    var conTallas = productos.some(function (p) { return p.talla; });
    var notas = [], lineas = [], abierta = null, cab = null, ultimaUnidad = null, mencion = null;

    function anota(ini, fin) {
      var t = texto.slice(ini, fin).replace(/\s+/g, ' ').trim().replace(/^[,.;:]+|[,;:]+$/g, '').trim();
      if (t.length > 2 && !/\b(?:os|te|le) paso\b/i.test(t) && !notas.some(function (x) { return x.texto === t; })) notas.push({ texto: t, ini: ini, fin: fin });
    }

    separaSeguidos(trocea(n), n, indice).forEach(function (tr) {
      var s = n.slice(tr.ini, tr.fin);

      /* --- Fila de tabla --- */
      if (tr.tabla) {
        var celdas = s.split(/\t|\|/);
        if (esCabecera(celdas)) { cab = celdas; return; }
        var f = leeCeldas(celdas, cab, indice, conTallas), cuerpo = f.texto.join(' '), t0 = { talla: f.talla, resto: cuerpo };
        if (conTallas && !f.talla) t0 = sacaTalla(cuerpo);
        if (conTallas && !t0.talla) t0.resto = t0.resto.replace(/(^|\s)(3[4-9]|4[0-8])\s*$/, function (m, a, b) { t0.talla = b; return a; });
        if (f.cantidad === null) { var q0 = sacaCantidad(t0.resto, indice); f.cantidad = q0.cantidad; f.unidad = f.unidad || q0.unidad; t0.resto = q0.resto; }
        if (!f.codigo && !palabras(t0.resto).length) return;
        lineas.push({ ini: tr.ini, fin: tr.fin, tabla: true, codigo: f.codigo, tokens: palabras(t0.resto), cantidad: f.cantidad, unidad: f.unidad, talla: t0.talla, rango: t0.rango, fuerza: 3 });
        abierta = null; return;
      }

      /* --- Negaciones: no se piden, se avisan --- */
      if (NEGACION.test(s)) { anota(tr.ini, tr.fin); abierta = null; return; }

      /* --- Apartar fechas, teléfonos, precios… --- */
      var hayNota = false;
      AJENOS.forEach(function (a) {
        s = s.replace(a.re, function (m) { if (a.nota) hayNota = true; return espacios(m.length); });
      });

      /* --- Código de artículo escrito tal cual --- */
      var codigo = null;
      s = s.replace(/[a-z]{2}-?\d{3}\b|\b\d{4,5}\b/g, function (m) {
        var c = indice.porCodigo[m] ? m : m.replace(/^([a-z]{2})(\d)/, '$1-$2');
        if (!codigo && indice.porCodigo[c]) { codigo = c; return espacios(m.length); }
        return m;
      });

      var t = conTallas ? sacaTalla(s) : { talla: null, resto: s };
      var q = sacaCantidad(t.resto, indice);
      var tokens = palabras(q.resto);
      if (conTallas && !t.talla) {                           // "zueco blanco 38"
        tokens = tokens.filter(function (x) { if (!t.talla && /^(?:3[4-9]|4[0-8])$/.test(x)) { t.talla = x; return false; } return true; });
      }
      var res = codigo ? [{ puntos: 1 }] : busca(tokens, indice);
      var mejor = res.length ? res[0].puntos : 0;
      var hayProducto = codigo || mejor >= 0.42;
      var hayCantidad = q.cantidad !== null;

      /* --- Se corrige: "3 cajas de crianza, mejor 4" --- */
      if (abierta && hayCantidad && !hayProducto && CORRIGE.test(s) && abierta.cantidad !== null) {
        abierta.corrige = [abierta.cantidad, q.cantidad];
        abierta.cantidad = q.cantidad; if (q.unidad) abierta.unidad = q.unidad;
        abierta.fin = tr.fin; return;
      }

      /* --- Trozo sin producto --- */
      if (!hayProducto) {
        // "2 del 40": misma línea de producto, otra talla
        if (t.talla && hayCantidad && !tokens.length && abierta && abierta.tokens.length) {
          if (abierta.cantidad === null && !abierta.talla) {
            abierta.cabecera = true;
            lineas.push(abierta.cab || (abierta.cab = null) || nueva(tr, abierta, q, t));
          } else lineas.push(nueva(tr, abierta, q, t));
          var ref = abierta; abierta = lineas[lineas.length - 1]; abierta.padre = ref.padre || ref;
          return;
        }
        // "codo de 22, 10 uds" / "10 cajas: crianza"
        if (abierta && hayCantidad && !tokens.length && abierta.cantidad === null) {
          abierta.cantidad = q.cantidad; abierta.unidad = q.unidad || abierta.unidad; abierta.fin = tr.fin; return;
        }
        if (abierta && t.talla && !hayCantidad && !tokens.length && !abierta.talla) { abierta.talla = t.talla; abierta.rango = t.rango; abierta.fin = tr.fin; return; }
        // "…el crianza de la última vez. Mándame 6 cajas"
        if (hayCantidad && !tokens.length && q.unidad && !hayNota) {
          lineas.push({ ini: tr.ini, fin: tr.fin, tokens: mencion ? mencion.tokens : [], cantidad: q.cantidad, unidad: q.unidad, talla: t.talla, fuerza: 3, linea: tr.linea, suelta: true });
          abierta = lineas[lineas.length - 1]; ultimaUnidad = q.unidad; return;
        }
        // Cantidad fuerte con un producto que no está en el catálogo
        if (hayCantidad && tokens.length && (q.fuerza >= 2) && !hayNota) {
          var nl = { ini: tr.ini, fin: tr.fin, tokens: tokens, cantidad: q.cantidad, unidad: q.unidad, talla: t.talla, fuerza: q.fuerza, hereda: q.hereda, linea: tr.linea };
          lineas.push(nl); abierta = nl; if (q.unidad) ultimaUnidad = q.unidad; return;
        }
        // Se nombra un producto de pasada: lo recordamos por si la cantidad viene después
        if (!hayCantidad) tokens.forEach(function (x) { var b = busca([x], indice)[0]; if (b && b.puntos > 0.97) mencion = { tokens: [x] }; });
        if (hayNota || PARECE_NOTA.test(n.slice(tr.ini, tr.fin))) anota(tr.ini, tr.fin);
        return;
      }

      /* --- Trozo con producto pero sin cantidad: ¿completa al anterior? --- */
      if (!hayCantidad && abierta && !abierta.tabla && tokens.length && tr.linea === abierta.linea) {
        var juntos = busca(abierta.tokens.concat(tokens), indice);
        if (juntos[0].puntos >= 0.8 && juntos[0].puntos >= (busca(abierta.tokens, indice)[0] || { puntos: 0 }).puntos - 0.05) {
          abierta.tokens = abierta.tokens.concat(tokens); abierta.fin = tr.fin; if (t.talla) abierta.talla = t.talla; return;
        }
      }
      // Frases largas que solo mencionan un producto de pasada no son una línea
      if (!hayCantidad && !q.unidad && !codigo && (mejor < 0.72 || q.resto.trim().split(/\s+/).length > 7)) {
        if (hayNota) anota(tr.ini, tr.fin);
        if (mejor >= 0.42) mencion = { tokens: tokens.filter(function (x) { return !indice.fichas.every(function (f) { return f.p !== res[0].p || !mejorEn(x, f.union).s; }); }) };
        return;
      }
      // La cantidad iba justo antes: "10 uds, codo de 22"
      if (!hayCantidad && abierta && !abierta.tokens.length && !abierta.codigo && abierta.linea === tr.linea) {
        abierta.tokens = tokens; abierta.codigo = codigo; abierta.fin = tr.fin; return;
      }
      if (hayNota) {
        AJENOS.forEach(function (a) { if (a.nota) { a.re.lastIndex = 0; var m = a.re.exec(n.slice(tr.ini, tr.fin)); if (m) anota(tr.ini + m.index, tr.ini + m.index + m[0].length); a.re.lastIndex = 0; } });
      }
      var l = { ini: tr.ini, fin: tr.fin, tokens: tokens, codigo: codigo, cantidad: q.cantidad, unidad: q.unidad, talla: t.talla, rango: t.rango, fuerza: q.fuerza, parSuelto: q.parSuelto, docena: q.docena, linea: tr.linea };
      if (!q.unidad && !q.docena && ultimaUnidad && q.hereda) { l.unidad = ultimaUnidad; l.heredada = true; }
      if (q.unidad) ultimaUnidad = q.unidad;
      lineas.push(l); abierta = l;
    });

    function nueva(tr, base, q, t) {
      return { ini: tr.ini, fin: tr.fin, tokens: base.tokens, codigo: base.codigo, cantidad: q.cantidad, unidad: q.unidad || base.unidad, talla: t.talla, rango: t.rango, fuerza: 3, linea: tr.linea, contexto: base };
    }

    return {
      lineas: lineas.filter(function (l) { return !l.cabecera; }).map(function (l) { return resuelve(l, texto, indice, historial); }),
      notas: notas
    };
  }

  /* ---------- 8. Decisión: seguro, revisar o no encontrado ---------- */

  function enumera(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' o ' + l[l.length - 1]; }
  function num(v) { return String(v).replace('.', ','); }
  var PLURAL = { caja: 'cajas', botella: 'botellas', par: 'pares', unidad: 'unidades', rollo: 'rollos', metro: 'metros', barra: 'barras', bote: 'botes', kilo: 'kilos', saco: 'sacos', paquete: 'paquetes', garrafa: 'garrafas' };

  function recorta(texto, ini, fin) {
    return texto.slice(ini, fin).replace(/\t+/g, ' · ').replace(/\s+/g, ' ').replace(/( ·)+ *$/, '').replace(/^[\s,.;:·]+|[\s,;:]+$/g, '');
  }

  function resuelve(l, texto, indice, historial) {
    var orig = recorta(texto, l.ini, l.fin);
    orig = orig.replace(/^(?:ah\s+)?y\s+/i, '');
    if (l.contexto) {
      var c = l.contexto; while (c.contexto) c = c.contexto;
      orig = (nombreCliente(recorta(texto, c.ini, c.fin), c.tokens) || recorta(texto, c.ini, c.fin)) + ': ' + orig;
    }
    var o = { original: orig, ini: l.ini, fin: l.fin, cantidad: l.cantidad, unidad: l.unidad, talla: l.talla || null, producto: null, opciones: [], dudas: [], avisos: [], estado: 'seguro' };

    /* Producto */
    if (l.codigo) o.producto = indice.porCodigo[l.codigo];
    else {
      var res = busca(l.tokens, indice);
      // La unidad ayuda a decidir: "barras de cobre de 22" es tubo, no codo
      if (l.unidad && !l.heredada) {
        res.forEach(function (r) { if (r.p.unidades.indexOf(l.unidad) < 0) r.puntos *= 0.93; });
        res.sort(function (x, y) { return y.puntos - x.puntos; });
      }
      var a = res[0];
      if (!a || a.puntos < 0.5) {
        o.estado = 'no'; o.opciones = res.filter(function (r) { return r.puntos >= 0.25; }).slice(0, 3).map(function (r) { return r.p; });
        o.dudas.push({ tipo: 'producto', texto: l.tokens.length ? 'No está en el catálogo. Asígnalo a mano o quita la línea.' : 'No dice de qué producto. Asígnalo a mano o quita la línea.' });
      } else {
        var margen = a.frase && a.puntos > 0.97 ? 0.03 : 0.045;
        var iguales = res.filter(function (r) { return r.puntos >= a.puntos - margen; });
        var medidas = l.tokens.filter(function (t) { return /^\d/.test(t); });
        var medidaMala = medidas.filter(function (m) { return !iguales.some(function (r) { return fichaTiene(indice, r.p, m); }); });
        if (medidaMala.length) {
          // Mejor no proponer nada: una medida equivocada es una devolución
          o.opciones = res.filter(function (r) { return r.puntos >= a.puntos - 0.1; }).slice(0, 4).map(function (r) { return r.p; });
          o.dudas.push({ tipo: 'producto', texto: 'La medida ' + medidaMala.map(num).join(' y ') + ' no está en el catálogo. Lo más parecido: ' + enumera(o.opciones.map(function (p) { return p.corto; })) + '.' });
        } else if (iguales.length > 1) {
          var llamado = l.tokens.join(' '), previo = null;
          Object.keys(historial).forEach(function (k) {
            if (palabras(normaliza(k)).every(function (t) { return mejorEn(t, l.tokens).s > 0.8; })) {
              var p = iguales.filter(function (r) { return r.p.codigo === historial[k].codigo; })[0];
              if (p) previo = { p: p.p, veces: historial[k].veces };
            }
          });
          o.opciones = iguales.slice(0, 4).map(function (r) { return r.p; });
          if (previo) o.opciones.sort(function (x, y) { return (y === previo.p) - (x === previo.p); });
          o.producto = previo ? previo.p : o.opciones[0];
          var dice = nombreCliente(orig, l.tokens);
          o.dudas.push({
            tipo: 'producto',
            texto: '«' + (dice || llamado) + '»: ¿' + enumera(o.opciones.map(function (p) { return p.corto; })) + '?' +
              (previo ? ' Este cliente pidió ' + previo.p.corto + ' las últimas ' + previo.veces + ' veces.' : ' El texto no lo aclara.')
          });
        } else if (a.puntos < 0.74) {
          o.producto = a.p; o.opciones = res.filter(function (r) { return r.puntos > 0.3; }).slice(0, 3).map(function (r) { return r.p; });
          o.dudas.push({ tipo: 'producto', texto: 'Se parece a ' + a.p.corto + ', pero no coincide del todo. ¿Es este?' });
        } else {
          o.producto = a.p;
          if (a.corregido) o.avisos.push('Escrito con otra ortografía');
        }
      }
    }

    /* Cantidad */
    if (o.cantidad === null || !(o.cantidad > 0)) {
      o.cantidad = 1;
      o.dudas.push({ tipo: 'cantidad', texto: 'No dice cuántas. Indica la cantidad.' });
    }
    if (l.corrige) o.dudas.push({ tipo: 'cantidad', texto: 'El cliente se corrige: primero ' + num(l.corrige[0]) + ' y después ' + num(l.corrige[1]) + '. Hemos dejado ' + num(l.corrige[1]) + '.' });

    if (l.suelta && l.tokens.length) o.dudas.push({ tipo: 'producto', texto: 'El producto se menciona en otra frase. Confirma que es este.' });

    /* Unidad */
    var p = o.producto;
    if (p) {
      if (l.heredada && p.unidades.indexOf(o.unidad) < 0) o.unidad = null;
      if (o.unidad === 'par' && l.parSuelto && p.unidades.indexOf('par') < 0) { o.cantidad = 2; o.unidad = null; }
      if (o.unidad === 'unidad' && p.unidades.indexOf('unidad') < 0) o.unidad = p.unidades.indexOf('botella') >= 0 ? 'botella' : p.unidades[0];
      if (o.unidad === 'botella' && p.unidades.indexOf('bote') >= 0) o.unidad = 'bote';
      if (o.cantidad % 1 && o.unidad === 'caja' && p.porCaja) {
        var cajas = o.cantidad, bot = cajas * p.porCaja;
        if (bot % 1 === 0) {
          o.cantidad = bot; o.unidad = 'botella';
          o.dudas.push({ tipo: 'cantidad', texto: 'Pide ' + num(cajas) + ' cajas y la caja es de ' + p.porCaja + '. Son ' + bot + ' botellas.' });
        }
      }
      if (!o.unidad) {
        o.unidad = l.docena && p.unidades.indexOf('botella') >= 0 ? 'botella' : p.unidades[0];
        if (p.unidades.length > 1 && !l.docena && !p.propio) o.dudas.push({ tipo: 'unidad', texto: 'No dice si son ' + p.unidades.map(function (u) { return PLURAL[u]; }).join(' o ') + '.' });
      } else if (p.unidades.indexOf(o.unidad) < 0) {
        o.dudas.push({ tipo: 'unidad', texto: 'Lo pide por ' + PLURAL[o.unidad] + ' y se sirve por ' + PLURAL[p.unidades[0]] + '.' });
        o.unidad = p.unidades[0];
      }
      /* Talla */
      if (p.talla && !o.talla) o.dudas.push({ tipo: 'talla', texto: 'Falta la talla.' });
      if (l.rango) o.dudas.push({ tipo: 'talla', texto: 'Pide de la ' + o.talla.replace('-', ' a la ') + '. Confirma cómo se reparten.' });
      if (!p.talla) o.talla = null;
    } else if (!o.unidad) o.unidad = 'unidad';

    if (o.estado !== 'no' && o.dudas.length) o.estado = 'revisar';
    return o;
  }

  function fichaTiene(indice, p, t) {
    return indice.fichas.some(function (f) { return f.p === p && f.union.indexOf(t) >= 0; });
  }
  // Devuelve las palabras del cliente tal como las escribió
  function nombreCliente(orig, tokens) {
    var w = orig.split(/[\s·,:()]+/), es = w.map(function (x) {
      var t = palabras(normaliza(x));
      return t.length && t.every(function (y) { return tokens.indexOf(y) >= 0; });
    });
    var a = es.indexOf(true), b = es.lastIndexOf(true);
    if (a < 0) return '';
    var tramo = w.slice(a, b + 1);
    if (tramo.length > tokens.length + 2 || /·/.test(orig)) tramo = w.filter(function (x, i) { return es[i]; });
    return tramo.join(' ').toLowerCase();
  }

  var Lector = { leer: leer, normaliza: normaliza, PLURAL: PLURAL };
  if (typeof module === 'object' && module.exports) module.exports = Lector;
  else raiz.Lector = Lector;
})(typeof self !== 'undefined' ? self : this);
