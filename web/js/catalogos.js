/* ==========================================================================
   CATÁLOGOS Y PEDIDOS DE EJEMPLO DE LA DEMO
   --------------------------------------------------------------------------
   Todo lo que hay aquí es inventado: productos, códigos, clientes y correos.

   Cada producto tiene:
     codigo    → código del artículo en el programa de gestión
     nombre    → nombre completo
     corto     → nombre breve para las preguntas ("¿Verdejo o Viura?")
     formato   → cómo se sirve
     unidades  → unidades en que se puede pedir (la primera es la habitual)
     porCaja   → botellas por caja (solo bebidas)
     talla     → true si hace falta indicar la talla
     alias     → otras formas de llamarlo. Si dos productos comparten un alias,
                 la demo pregunta cuál de los dos es.
   ========================================================================== */
(function (raiz) {
  'use strict';

  var CB = ['caja', 'botella'];

  var CATALOGOS = {

    /* ------------------------------ VINO ------------------------------ */
    vino: {
      nombre: 'Vino',
      productos: [
        { codigo: '4010', nombre: 'Tinto Joven Rioja 75 cl', corto: 'Tinto Joven', formato: 'Caja de 12', unidades: CB, porCaja: 12, alias: ['joven', 'tinto joven', 'cosechero', 'tinto del año', 'tinto', 'rioja joven'] },
        { codigo: '4012', nombre: 'Tinto Crianza Rioja 75 cl', corto: 'Crianza Rioja', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['crianza', 'rioja crianza', 'tinto crianza', 'tinto', 'rioja'] },
        { codigo: '4015', nombre: 'Tinto Reserva Rioja 75 cl', corto: 'Reserva Rioja', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['reserva', 'tinto reserva'] },
        { codigo: '4018', nombre: 'Tinto Gran Reserva Rioja 75 cl', corto: 'Gran Reserva', formato: 'Caja de 3', unidades: CB, porCaja: 3, alias: ['gran reserva'] },
        { codigo: '4021', nombre: 'Tinto Roble Ribera del Duero 75 cl', corto: 'Ribera Roble', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['roble', 'ribera', 'ribera roble', 'ribera del duero'] },
        { codigo: '4024', nombre: 'Tinto Crianza Ribera del Duero 75 cl', corto: 'Ribera Crianza', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['ribera crianza', 'ribera', 'ribera del duero'] },
        { codigo: '4101', nombre: 'Blanco Verdejo Rueda 75 cl', corto: 'Verdejo', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['verdejo', 'rueda', 'blanco', 'blanco rueda'] },
        { codigo: '4102', nombre: 'Blanco Viura Rioja 75 cl', corto: 'Viura', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['viura', 'blanco', 'blanco rioja'] },
        { codigo: '4105', nombre: 'Blanco Albariño Rías Baixas 75 cl', corto: 'Albariño', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['albariño', 'rias baixas'] },
        { codigo: '4108', nombre: 'Blanco Semidulce 75 cl', corto: 'Semidulce', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['semidulce', 'blanco dulce', 'blanco semidulce'] },
        { codigo: '4201', nombre: 'Rosado Garnacha Navarra 75 cl', corto: 'Rosado', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['rosado', 'rosado navarra', 'clarete'] },
        { codigo: '4301', nombre: 'Cava Brut Nature 75 cl', corto: 'Cava Brut Nature', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['cava brut', 'brut nature', 'cava', 'brut'] },
        { codigo: '4303', nombre: 'Cava Semiseco 75 cl', corto: 'Cava Semiseco', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['cava semiseco', 'semiseco', 'cava', 'cava dulce'] },
        { codigo: '4401', nombre: 'Vermut Rojo 1 L', corto: 'Vermut Rojo', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['vermut', 'vermu', 'vermouth', 'vermut rojo'] },
        { codigo: '4402', nombre: 'Vermut Blanco 1 L', corto: 'Vermut Blanco', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['vermut blanco', 'vermu blanco'] },
        { codigo: '4501', nombre: 'Manzanilla Sanlúcar 75 cl', corto: 'Manzanilla', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['manzanilla'] },
        { codigo: '4502', nombre: 'Fino Jerez 75 cl', corto: 'Fino', formato: 'Caja de 6', unidades: CB, porCaja: 6, alias: ['fino', 'jerez', 'fino jerez'] },
        { codigo: '4601', nombre: 'Tinto de Mesa Bag in Box 15 L', corto: 'Tinto de Mesa 15 L', formato: 'Caja de 15 L', unidades: ['caja'], alias: ['bag in box', 'tinto de mesa', 'vino de mesa', 'vino de la casa', 'tinto cocina'] },
        { codigo: '4701', nombre: 'Cerveza Lager Tercio 33 cl', corto: 'Cerveza tercio', formato: 'Caja de 24', unidades: CB, porCaja: 24, alias: ['cerveza', 'tercio', 'cerveza tercio'] },
        { codigo: '4702', nombre: 'Tónica 20 cl', corto: 'Tónica', formato: 'Caja de 24', unidades: CB, porCaja: 24, alias: ['tonica'] },
        { codigo: '4703', nombre: 'Agua Mineral 1 L', corto: 'Agua Mineral', formato: 'Caja de 12', unidades: CB, porCaja: 12, alias: ['agua', 'agua mineral', 'agua sin gas'] }
      ],
      ejemplos: [
        {
          tipo: 'whatsapp', titulo: 'WhatsApp', cliente: 'Bar La Esquina', hora: '08:42',
          mensajes: [
            'Buenos días Marta! Para el jueves si puede ser',
            'Tres cajas del crianza de siempre, 2 de blanco y una de rosado',
            'Ah y media docena de botellas de cava, el brut',
            '6 botellas de orujo de hierbas si tenéis'
          ],
          // Lo que este cliente ha pedido antes: ayuda a resolver dudas
          historial: { blanco: { codigo: '4101', veces: 3 } }
        },
        {
          tipo: 'correo', titulo: 'Correo', cliente: 'Restaurante Casa Lola',
          de: 'cocina@casalola.example', asunto: 'Pedido semana que viene', hora: 'mar, 19:05',
          cuerpo: 'Hola,\n\nos paso lo de la semana que viene:\n\n- 4 cajas de Berdejo\n- 2 cajas de ribera\n- doce botellas de albarinyo\n- 3 cajas de tinto de mesa\n- caja y media de vermut\n\nEntregad por la puerta de atrás, por favor.\n\nUn saludo,\nLola',
          historial: { ribera: { codigo: '4021', veces: 4 } }
        },
        {
          tipo: 'pdf', titulo: 'PDF', cliente: 'Hotel Mirador', numero: 'PC-0318', fecha: '14/01/2026',
          columnas: ['Artículo', 'Cant.', 'Ud.'],
          filas: [
            ['Rioja crianza 75cl', '10', 'cajas'],
            ['Gran reserva', '2', 'cajas'],
            ['Blanco Rueda verdejo', '8', 'cajas'],
            ['Cava', '5', 'cajas'],
            ['Agua mineral 1L', '15', 'cajas'],
            ['Tónica 20cl', '6', 'cajas'],
            ['Cerveza tercio', '12', 'cajas'],
            ['Ginebra premium', '6', 'bot.']
          ],
          historial: { cava: { codigo: '4301', veces: 5 } }
        },
        {
          tipo: 'excel', titulo: 'Excel', cliente: 'Vinoteca El Tapón', archivo: 'pedido_enero.xlsx',
          columnas: ['Producto', 'Cantidad', 'Unidad'],
          filas: [
            ['Crianza rioja', '6', 'cajas'],
            ['Reserva', '3', 'cajas'],
            ['ribera crianza', '4', 'cajas'],
            ['albariño', '5', 'cajas'],
            ['blanco semidulce', '12', ''],
            ['manzanilla', '1', 'caja'],
            ['4502', '2', 'cajas']
          ],
          historial: {}
        }
      ],
      sugerencia: 'Hola! 3 cajas de crianza, 2 de verdejo y un par de botellas de manzanilla. Para el viernes, gracias'
    },

    /* ------------------------------ ALIMENTACIÓN ------------------------------ */
    alimentacion: {
      nombre: 'Alimentación',
      productos: [
        { codigo: 'AC-10', nombre: 'Aceite de oliva virgen extra 1 L', corto: 'Aceite de oliva', formato: 'Caja de 12', unidades: ['caja'], alias: ['aceite', 'aceite oliva', 'virgen extra', 'aove'] },
        { codigo: 'AC-20', nombre: 'Aceite de girasol 5 L', corto: 'Aceite de girasol', formato: 'Caja de 3 garrafas', unidades: ['caja', 'garrafa'], alias: ['aceite', 'aceite girasol', 'girasol'] },
        { codigo: 'FR-01', nombre: 'Tomate pera', corto: 'Tomate pera', formato: 'Caja de 6 kg', unidades: ['caja', 'kilo'], alias: ['tomate', 'tomate pera'] },
        { codigo: 'FR-02', nombre: 'Tomate rama', corto: 'Tomate rama', formato: 'Caja de 5 kg', unidades: ['caja', 'kilo'], alias: ['tomate', 'tomate rama', 'tomate ensalada'] },
        { codigo: 'FR-05', nombre: 'Patata lavada saco 15 kg', corto: 'Patata', formato: 'Saco de 15 kg', unidades: ['saco'], alias: ['patata', 'patatas'] },
        { codigo: 'FR-08', nombre: 'Cebolla blanca', corto: 'Cebolla', formato: 'Malla o a granel', unidades: ['kilo'], alias: ['cebolla'] },
        { codigo: 'FR-12', nombre: 'Limón', corto: 'Limón', formato: 'A granel', unidades: ['kilo'], alias: ['limon', 'limones'] },
        { codigo: 'LE-01', nombre: 'Lenteja pardina 1 kg', corto: 'Lenteja pardina', formato: 'Paquete', unidades: ['paquete'], alias: ['lenteja', 'pardina'] },
        { codigo: 'LE-02', nombre: 'Garbanzo castellano 1 kg', corto: 'Garbanzo', formato: 'Paquete', unidades: ['paquete'], alias: ['garbanzo', 'garbanzos'] },
        { codigo: 'PA-01', nombre: 'Macarrón 1 kg', corto: 'Macarrón', formato: 'Paquete', unidades: ['paquete'], alias: ['macarron', 'macarrones', 'pasta'] },
        { codigo: 'PA-02', nombre: 'Espagueti 1 kg', corto: 'Espagueti', formato: 'Paquete', unidades: ['paquete'], alias: ['espagueti', 'espaguetis', 'pasta'] },
        { codigo: 'AR-01', nombre: 'Arroz redondo saco 10 kg', corto: 'Arroz redondo', formato: 'Saco de 10 kg', unidades: ['saco'], alias: ['arroz', 'arroz redondo'] },
        { codigo: 'HA-01', nombre: 'Harina de trigo saco 25 kg', corto: 'Harina de trigo', formato: 'Saco de 25 kg', unidades: ['saco'], alias: ['harina', 'harina trigo'] },
        { codigo: 'AZ-01', nombre: 'Azúcar blanco saco 10 kg', corto: 'Azúcar', formato: 'Saco de 10 kg', unidades: ['saco'], alias: ['azucar'] },
        { codigo: 'CO-01', nombre: 'Tomate frito 2,5 kg', corto: 'Tomate frito', formato: 'Caja de 6', unidades: ['caja'], alias: ['tomate frito'] },
        { codigo: 'CO-04', nombre: 'Atún en aceite 1 kg', corto: 'Atún', formato: 'Caja de 6', unidades: ['caja'], alias: ['atun', 'atun aceite'] },
        { codigo: 'QU-01', nombre: 'Queso curado de oveja', corto: 'Queso curado', formato: 'Al peso', unidades: ['kilo'], alias: ['queso', 'queso curado', 'queso oveja'] },
        { codigo: 'QU-05', nombre: 'Queso rallado', corto: 'Queso rallado', formato: 'Al peso', unidades: ['kilo'], alias: ['queso rallado', 'rallado'] },
        { codigo: 'JA-01', nombre: 'Jamón cocido extra', corto: 'Jamón cocido', formato: 'Al peso', unidades: ['kilo'], alias: ['jamon cocido', 'jamon york', 'york'] },
        { codigo: 'LA-01', nombre: 'Leche entera 1 L', corto: 'Leche entera', formato: 'Caja de 6', unidades: ['caja'], alias: ['leche', 'leche entera'] },
        { codigo: 'LA-02', nombre: 'Leche semidesnatada 1 L', corto: 'Leche semi', formato: 'Caja de 6', unidades: ['caja'], alias: ['leche', 'leche semi', 'semidesnatada', 'semi'] },
        { codigo: 'HU-01', nombre: 'Huevo clase L', corto: 'Huevo L', formato: 'Caja de 15 docenas', unidades: ['caja'], alias: ['huevo', 'huevos'] },
        { codigo: 'CA-01', nombre: 'Café en grano natural 1 kg', corto: 'Café en grano', formato: 'Paquete', unidades: ['paquete'], alias: ['cafe', 'cafe grano'] }
      ],
      ejemplos: [
        {
          tipo: 'whatsapp', titulo: 'WhatsApp', cliente: 'Bar Los Olivos', hora: '20:14',
          mensajes: [
            'Hola buenas, para mañana a primera hora',
            '2 cajas de tomate pera, un saco de patatas y 3 kilos de cebolla',
            'También cuatro cajas de aceite',
            'y 2 kg de trufa si tienes'
          ],
          historial: { aceite: { codigo: 'AC-10', veces: 6 } }
        },
        {
          tipo: 'correo', titulo: 'Correo', cliente: 'Colegio San Blas',
          de: 'cocina@sanblas.example', asunto: 'Pedido comedor', hora: 'jue, 10:20',
          cuerpo: 'Buenos días:\n\nPara el comedor necesitamos:\n\n- 10 paquetes de macarrones\n- 6 paquetes de lentejas\n- 4 cajas de tomate frito\n- 5 kilos de queso rallado\n- 3 sacos de arroz\n- 2 cajas de yogur de soja\n\nEntregad por la cocina, por favor.\n\nGracias,\nInés',
          historial: {}
        },
        {
          tipo: 'pdf', titulo: 'PDF', cliente: 'Hotel Bahía', numero: 'PC-0207', fecha: '14/01/2026',
          columnas: ['Artículo', 'Cant.', 'Ud.'],
          filas: [
            ['Aceite de oliva virgen extra', '6', 'cajas'],
            ['Harina de trigo', '4', 'sacos'],
            ['Azúcar', '3', 'sacos'],
            ['Queso curado', '8', 'kilos'],
            ['Jamón cocido', '5', 'kilos'],
            ['Café en grano', '12', 'paquetes'],
            ['Mermelada de higo', '2', 'cajas']
          ],
          historial: {}
        },
        {
          tipo: 'excel', titulo: 'Excel', cliente: 'Supermercado La Plaza', archivo: 'reposicion_plaza.xlsx',
          columnas: ['Producto', 'Cantidad', 'Unidad'],
          filas: [
            ['Leche entera', '20', 'cajas'],
            ['Leche', '10', 'cajas'],
            ['Atun en aceite', '6', 'cajas'],
            ['garbanzos', '15', 'paquetes'],
            ['Limones', '12', 'kilos'],
            ['HU-01', '8', 'cajas']
          ],
          historial: {}
        }
      ],
      sugerencia: 'Buenas, 3 cajas de tomate pera, 2 sacos de patatas, 5 kilos de queso curado y 4 cajas de leche entera'
    },

    /* ------------------------------ CALZADO ------------------------------ */
    calzado: {
      nombre: 'Calzado',
      productos: [
        { codigo: 'SU-101', nombre: 'Suela de goma lisa negra', corto: 'Suela lisa', formato: 'Par', unidades: ['par'], talla: true, alias: ['suela goma', 'suela lisa', 'suela goma lisa', 'suela'] },
        { codigo: 'SU-102', nombre: 'Suela de goma con dibujo negra', corto: 'Suela con dibujo', formato: 'Par', unidades: ['par'], talla: true, alias: ['suela dibujo', 'suela goma', 'suela track', 'suela tacos', 'suela'] },
        { codigo: 'SU-110', nombre: 'Suela de cuero natural', corto: 'Suela de cuero', formato: 'Par', unidades: ['par'], talla: true, alias: ['suela cuero'] },
        { codigo: 'SU-120', nombre: 'Suela EVA blanca ligera', corto: 'Suela EVA', formato: 'Par', unidades: ['par'], talla: true, alias: ['suela eva', 'suela blanca', 'suela ligera'] },
        { codigo: 'PL-201', nombre: 'Plantilla de piel', corto: 'Plantilla de piel', formato: 'Par', unidades: ['par'], talla: true, alias: ['plantilla piel', 'plantilla'] },
        { codigo: 'PL-205', nombre: 'Plantilla de gel', corto: 'Plantilla de gel', formato: 'Par', unidades: ['par'], talla: true, alias: ['plantilla gel', 'plantilla'] },
        { codigo: 'TA-301', nombre: 'Tapa de tacón de goma negra', corto: 'Tapa de tacón', formato: 'Par', unidades: ['par'], alias: ['tapa', 'tapa tacon', 'tapilla', 'tapeta'] },
        { codigo: 'CO-401', nombre: 'Cordón redondo negro 90 cm', corto: 'Cordón negro 90', formato: 'Par', unidades: ['par'], alias: ['cordon negro', 'cordon negro 90', 'cordon redondo 90', 'cordon 90'] },
        { codigo: 'CO-402', nombre: 'Cordón redondo negro 120 cm', corto: 'Cordón negro 120', formato: 'Par', unidades: ['par'], alias: ['cordon negro', 'cordon negro 120', 'cordon redondo 120', 'cordon negro largo'] },
        { codigo: 'CO-405', nombre: 'Cordón plano blanco 120 cm', corto: 'Cordón blanco 120', formato: 'Par', unidades: ['par'], alias: ['cordon blanco', 'cordon plano', 'cordon blanco 120'] },
        { codigo: 'CO-410', nombre: 'Cordón encerado marrón 75 cm', corto: 'Cordón marrón 75', formato: 'Par', unidades: ['par'], alias: ['cordon marron', 'cordon encerado', 'cordon marron 75'] },
        { codigo: 'AD-501', nombre: 'Cola de contacto bote 1 L', corto: 'Cola 1 L', formato: 'Bote', unidades: ['bote'], alias: ['cola', 'cola contacto', 'pegamento', 'cola 1', 'adhesivo'] },
        { codigo: 'AD-505', nombre: 'Cola de contacto bidón 5 L', corto: 'Cola 5 L', formato: 'Bote', unidades: ['bote'], alias: ['cola', 'cola contacto', 'cola 5', 'bidon cola', 'pegamento 5'] },
        { codigo: 'HI-601', nombre: 'Hilo encerado negro 100 m', corto: 'Hilo encerado', formato: 'Rollo', unidades: ['rollo'], alias: ['hilo', 'hilo negro', 'hilo encerado', 'hilo coser'] },
        { codigo: 'CR-650', nombre: 'Cremallera metálica negra', corto: 'Cremallera', formato: 'Por metros', unidades: ['metro'], alias: ['cremallera', 'cremallera negra'] },
        { codigo: 'FO-700', nombre: 'Forro de badana beige', corto: 'Forro de badana', formato: 'Por metros', unidades: ['metro'], alias: ['forro', 'badana', 'forro badana'] },
        { codigo: 'ZA-801', nombre: 'Mocasín de piel negro', corto: 'Mocasín negro', formato: 'Par', unidades: ['par'], talla: true, alias: ['mocasin', 'mocasin negro'] },
        { codigo: 'ZA-805', nombre: 'Zapato de cordones marrón', corto: 'Zapato marrón', formato: 'Par', unidades: ['par'], talla: true, alias: ['zapato cordones', 'zapato marron', 'blucher'] },
        { codigo: 'BO-820', nombre: 'Bota de seguridad S3', corto: 'Bota de seguridad', formato: 'Par', unidades: ['par'], talla: true, alias: ['bota seguridad', 'bota trabajo', 'bota s3', 'bota obra'] },
        { codigo: 'BO-825', nombre: 'Botín elástico negro', corto: 'Botín', formato: 'Par', unidades: ['par'], talla: true, alias: ['botin', 'botin negro', 'botin elastico', 'chelsea'] },
        { codigo: 'DE-840', nombre: 'Deportiva de lona blanca', corto: 'Deportiva blanca', formato: 'Par', unidades: ['par'], talla: true, alias: ['deportiva', 'zapatilla lona', 'zapatilla blanca', 'playera', 'bamba'] },
        { codigo: 'ZU-860', nombre: 'Zueco sanitario blanco', corto: 'Zueco blanco', formato: 'Par', unidades: ['par'], talla: true, alias: ['zueco', 'zueco sanitario', 'zueco blanco', 'zueco enfermera'] }
      ],
      ejemplos: [
        {
          tipo: 'whatsapp', titulo: 'WhatsApp', cliente: 'Zapatería Paso Firme', hora: '09:17',
          mensajes: [
            'Hola! Necesito reponer mocasín negro: 2 del 40, 3 del 41, dos del 42 y 1 del 43',
            'Y 4 pares de zuecos blancos',
            'También veinte pares de cordones negros',
            'Lo antes posible porfa'
          ],
          historial: { 'cordon negro': { codigo: 'CO-401', veces: 3 } }
        },
        {
          tipo: 'correo', titulo: 'Correo', cliente: 'Reparación Rápida Centro',
          de: 'taller@reparacioncentro.example', asunto: 'Material para el taller', hora: 'lun, 08:31',
          cuerpo: 'Buenos días:\n\nNecesitamos para el taller:\n\n- 10 pares de suela de goma talla 42\n- 6 pares de suela de cuero del 41\n- 30 pares de tapas de tacon\n- dos botes de cola de contato de 5 L\n- 3 rollos de hilo encerado\n- 5 metros de velcro ancho\n\nGracias,\nTomás',
          historial: { 'suela goma': { codigo: 'SU-102', veces: 4 } }
        },
        {
          tipo: 'pdf', titulo: 'PDF', cliente: 'Suministros Laborales Norte', numero: 'OC-1127', fecha: '14/01/2026',
          columnas: ['Artículo', 'Cant.', 'Ud.'],
          filas: [
            ['Bota seguridad S3 talla 41', '6', 'pares'],
            ['Bota seguridad S3 talla 42', '10', 'pares'],
            ['Bota seguridad S3 talla 43', '8', 'pares'],
            ['Zueco sanitario blanco 38', '5', 'pares'],
            ['Plantilla de gel', '12', 'pares'],
            ['Cordón marrón 75', '20', 'pares'],
            ['Casco de obra blanco', '4', 'uds']
          ],
          historial: {}
        },
        {
          tipo: 'excel', titulo: 'Excel', cliente: 'Calzados Ribalta', archivo: 'reposicion.xlsx',
          columnas: ['Modelo', 'Talla', 'Pares'],
          filas: [
            ['Deportiva blanca', '37', '3'],
            ['Deportiva blanca', '38', '4'],
            ['Deportiva blanca', '39', '4'],
            ['Botin negro', '38', '2'],
            ['Botin negro', '39', '3'],
            ['Zapato cordones marron', '43', '2'],
            ['Suela', '42', '10']
          ],
          historial: { suela: { codigo: 'SU-101', veces: 2 } }
        }
      ],
      sugerencia: 'Buenas, mándame 5 pares de botas de seguridad del 42, 3 del 43 y un bote de cola de 1 L'
    },

    /* ------------------------------ FONTANERÍA ------------------------------ */
    fontaneria: {
      nombre: 'Fontanería',
      productos: [
        { codigo: '10115', nombre: 'Tubo de cobre 15 mm', corto: 'Tubo cobre 15', formato: 'Barra de 5 m', unidades: ['barra', 'metro'], alias: ['tubo 15', 'cobre 15', 'tubo cobre 15', 'tubo cobre'] },
        { codigo: '10118', nombre: 'Tubo de cobre 18 mm', corto: 'Tubo cobre 18', formato: 'Barra de 5 m', unidades: ['barra', 'metro'], alias: ['tubo 18', 'cobre 18', 'tubo cobre 18', 'tubo cobre'] },
        { codigo: '10122', nombre: 'Tubo de cobre 22 mm', corto: 'Tubo cobre 22', formato: 'Barra de 5 m', unidades: ['barra', 'metro'], alias: ['tubo 22', 'cobre 22', 'tubo cobre 22', 'tubo cobre'] },
        { codigo: '10215', nombre: 'Codo de cobre 90° 15 mm', corto: 'Codo 15', formato: 'Unidad', unidades: ['unidad'], alias: ['codo 15', 'codo', 'codo cobre', 'codo cobre 15'] },
        { codigo: '10218', nombre: 'Codo de cobre 90° 18 mm', corto: 'Codo 18', formato: 'Unidad', unidades: ['unidad'], alias: ['codo 18', 'codo', 'codo cobre', 'codo cobre 18'] },
        { codigo: '10222', nombre: 'Codo de cobre 90° 22 mm', corto: 'Codo 22', formato: 'Unidad', unidades: ['unidad'], alias: ['codo 22', 'codo', 'codo cobre', 'codo cobre 22'] },
        { codigo: '10322', nombre: 'Te de cobre 22 mm', corto: 'Te 22', formato: 'Unidad', unidades: ['unidad'], alias: ['te 22', 'tes', 'te cobre', 'te cobre 22'] },
        { codigo: '10415', nombre: 'Manguito de cobre 15 mm', corto: 'Manguito 15', formato: 'Unidad', unidades: ['unidad'], alias: ['manguito 15', 'manguito'] },
        { codigo: '10422', nombre: 'Manguito de cobre 22 mm', corto: 'Manguito 22', formato: 'Unidad', unidades: ['unidad'], alias: ['manguito 22', 'manguito'] },
        { codigo: '10501', nombre: 'Llave de escuadra 1/2"', corto: 'Llave de escuadra', formato: 'Unidad', unidades: ['unidad'], alias: ['llave escuadra', 'llave escuadra 1/2', 'escuadra'] },
        { codigo: '10505', nombre: 'Llave de paso de esfera 1/2"', corto: 'Llave de paso 1/2"', formato: 'Unidad', unidades: ['unidad'], alias: ['llave paso', 'llave esfera', 'llave paso 1/2', 'llave esfera 1/2', 'llave 1/2'] },
        { codigo: '10507', nombre: 'Llave de paso de esfera 3/4"', corto: 'Llave de paso 3/4"', formato: 'Unidad', unidades: ['unidad'], alias: ['llave paso', 'llave esfera', 'llave paso 3/4', 'llave esfera 3/4', 'llave 3/4'] },
        { codigo: '10601', nombre: 'Latiguillo flexible 1/2" 40 cm', corto: 'Latiguillo', formato: 'Unidad', unidades: ['unidad'], alias: ['latiguillo', 'flexible', 'latiguillo flexible', 'latiguillo 1/2'] },
        { codigo: '10640', nombre: 'Tubo de PVC 40 mm', corto: 'Tubo PVC 40', formato: 'Barra de 3 m', unidades: ['barra', 'metro'], alias: ['pvc 40', 'tubo pvc 40', 'tubo pvc', 'tubo 40', 'desagüe 40'] },
        { codigo: '10650', nombre: 'Tubo de PVC 110 mm', corto: 'Tubo PVC 110', formato: 'Barra de 3 m', unidades: ['barra', 'metro'], alias: ['pvc 110', 'tubo pvc 110', 'tubo pvc', 'tubo 110', 'bajante 110'] },
        { codigo: '10701', nombre: 'Cinta de teflón 12 m', corto: 'Teflón', formato: 'Rollo', unidades: ['rollo'], alias: ['teflon', 'cinta teflon'] },
        { codigo: '10705', nombre: 'Sifón botella lavabo 40 mm', corto: 'Sifón', formato: 'Unidad', unidades: ['unidad'], alias: ['sifon', 'sifon lavabo', 'sifon botella'] },
        { codigo: '10710', nombre: 'Grifo monomando lavabo', corto: 'Grifo de lavabo', formato: 'Unidad', unidades: ['unidad'], alias: ['grifo', 'grifo lavabo', 'monomando', 'monomando lavabo'] },
        { codigo: '20115', nombre: 'Cable unipolar 1,5 mm² azul', corto: 'Cable 1,5', formato: 'Rollo de 100 m', unidades: ['rollo', 'metro'], alias: ['cable 1,5', 'hilo 1,5', 'cable', 'cable azul'] },
        { codigo: '20125', nombre: 'Cable unipolar 2,5 mm² azul', corto: 'Cable 2,5', formato: 'Rollo de 100 m', unidades: ['rollo', 'metro'], alias: ['cable 2,5', 'hilo 2,5', 'cable', 'cable azul'] },
        { codigo: '20201', nombre: 'Enchufe schuko blanco 16 A', corto: 'Enchufe', formato: 'Unidad', unidades: ['unidad'], alias: ['enchufe', 'schuko', 'base enchufe', 'toma corriente'] },
        { codigo: '20205', nombre: 'Interruptor simple blanco', corto: 'Interruptor', formato: 'Unidad', unidades: ['unidad'], alias: ['interruptor', 'interruptor blanco', 'llave luz'] },
        { codigo: '20301', nombre: 'Magnetotérmico 16 A 2 polos', corto: 'Magnetotérmico 16 A', formato: 'Unidad', unidades: ['unidad'], alias: ['magnetotermico', 'magneto', 'automatico 16', 'magnetotermico 16', 'pia 16'] },
        { codigo: '20401', nombre: 'Bombilla LED E27 10 W', corto: 'Bombilla LED', formato: 'Unidad', unidades: ['unidad'], alias: ['bombilla', 'bombilla led', 'led e27', 'bombilla e27'] },
        { codigo: '20501', nombre: 'Cinta aislante negra 20 m', corto: 'Cinta aislante', formato: 'Rollo', unidades: ['rollo'], alias: ['cinta aislante', 'aislante', 'cinta negra'] }
      ],
      ejemplos: [
        {
          tipo: 'whatsapp', titulo: 'WhatsApp', cliente: 'Instalaciones Vega', hora: '07:26',
          mensajes: [
            'Buenas, para recoger mañana a las 8',
            '15 codos de 22 y 10 manguitos del 22',
            'cinco barras de cobre de 22',
            '2 llaves de paso',
            'y unos rollos de teflón'
          ],
          historial: { 'llave paso': { codigo: '10505', veces: 6 } }
        },
        {
          tipo: 'correo', titulo: 'Correo', cliente: 'Reformas Hermanos Gil',
          de: 'obras@hermanosgil.example', asunto: 'Material obra calle Olmo', hora: 'jue, 13:48',
          cuerpo: 'Hola, buenas:\n\nPara la obra de la calle Olmo necesitamos:\n\n3 rollos de cable de 2,5\n12 enchufes\n8 interuptores\n4 magnetotermicos de 16A\n20 metros de tubo de pvc de 110\n6 codos\n2 termos de 80 litros\n\nEntrega en obra el lunes antes de las 9.\n\nSaludos,\nÁlvaro',
          historial: { codo: { codigo: '10222', veces: 3 } }
        },
        {
          tipo: 'pdf', titulo: 'PDF', cliente: 'Clima y Agua Levante', numero: 'P-26/0042', fecha: '14/01/2026',
          columnas: ['Descripción', 'Cant.', 'Ud.'],
          filas: [
            ['Tubo cobre 15 mm', '12', 'barras'],
            ['Tubo cobre 28 mm', '4', 'barras'],
            ['Codo cobre 90 15mm', '40', 'uds'],
            ['Te cobre 22', '10', 'uds'],
            ['Llave escuadra 1/2', '24', 'uds'],
            ['Latiguillo flexible 40 cm', '24', 'uds'],
            ['Grifo monomando lavabo', '6', 'uds']
          ],
          historial: {}
        },
        {
          tipo: 'excel', titulo: 'Excel', cliente: 'Electricidad Moreno', archivo: 'material_semana3.xlsx',
          columnas: ['Material', 'Cantidad', 'Ud'],
          filas: [
            ['cable 1,5 azul', '4', 'rollos'],
            ['cable 2,5 azul', '6', 'rollos'],
            ['bombilla e27', '30', 'uds'],
            ['base enchufe', '25', 'uds'],
            ['cinta aislante', '10', 'rollos'],
            ['automatico 16', '5', 'uds'],
            ['cable', '2', 'rollos']
          ],
          historial: { cable: { codigo: '20125', veces: 4 } }
        }
      ],
      sugerencia: 'Necesito 10 codos de 15, veinte metros de tubo de 22, 3 rollos de teflón y un grifo de lavabo para mañana'
    }
  };

  if (typeof module === 'object' && module.exports) module.exports = CATALOGOS;
  else raiz.CATALOGOS = CATALOGOS;
})(typeof self !== 'undefined' ? self : this);
