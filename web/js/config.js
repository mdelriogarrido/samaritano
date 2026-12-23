/* ==========================================================================
   CONFIGURACIÓN DE LA WEB  ·  EMPIEZA POR AQUÍ
   --------------------------------------------------------------------------
   Cambia lo que va entre comillas y guarda el archivo. La web se actualiza en
   todas las páginas. Todo lo que ponga [PENDIENTE…] hay que rellenarlo.

   OJO: Google, WhatsApp y las redes leen el título y la descripción antes de
   que se ejecute este archivo. Si cambias el nombre o el dominio, usa también
   "buscar y reemplazar en todos los archivos" con:
     Samaritano                  → el nombre nuevo
     samaritano.es             → el dominio nuevo
   (Está explicado paso a paso en LEEME.md)
   ========================================================================== */
window.CONFIG = {

  /* ---------- Negocio ---------- */
  nombre: 'Samaritano',
  titular: 'Marcos del Río', // aparece en las páginas legales
  nombreCorto: 'Marcos', // aparece en "Sobre mí"
  nif: '18086827H',
  direccion: '[PENDIENTE: dirección completa]',
  ciudad: '[PENDIENTE: ciudad]',

  /* ---------- Contacto ---------- */
  email: '[PENDIENTE: correo]',                        // ejemplo: 'hola@samaritano.es'
  telefono: '670 371 237', // ejemplo: '600 000 000'
  // Mensaje que aparece ya escrito al pulsar el botón de WhatsApp
  mensajeWhatsApp: 'Hola, he visto la web y quiero informarme sobre el piloto gratis de 30 días.',

  /* ---------- Formulario (Formspree) ----------
     1. Crea una cuenta en https://formspree.io y un formulario nuevo.
     2. Te dará una dirección como https://formspree.io/f/abcdwxyz
     3. Copia aquí solo el final: 'abcdwxyz'                                 */
  FORMSPREE_ID: '[PENDIENTE: ID de Formspree]',

  /* ---------- Acceso de clientes ----------
     Dirección de tu aplicación, cuando la tengas: 'https://app.samaritano.es'
     Mientras ponga [PENDIENTE], "Iniciar sesión" abre entrar.html, que es solo
     la pantalla: todavía no comprueba usuarios ni guarda contraseñas.        */
  URL_ACCESO: '[PENDIENTE: dirección de la aplicación]',

  /* ---------- Precios (sin IVA) ---------- */
  precioMes: 290,              // euros al mes, plan Estándar
  precioAlta: 900,             // puesta en marcha, una sola vez
  pedidosIncluidos: 600,       // [PENDIENTE] propuesta: pedidos al mes incluidos en Estándar
  diasPiloto: 30,

  /* ---------- Calculadora de ahorro ---------- */
  diasLaborablesMes: 21,
  calculadora: { pedidosDia: 25, minutosPedido: 5, costeHora: 18 },   // valores iniciales

  /* ---------- Analítica (solo se carga si el visitante acepta) ----------
     proveedor: 'plausible' o 'google'
     id: en Plausible, tu dominio ('samaritano.es'); en Google, 'G-XXXXXXXXXX'
     Mientras ponga [PENDIENTE], no se carga nada.
     Los textos legales hablan de Plausible. Si pasas a Google, cambia también
     legal/cookies.html y legal/privacidad.html                              */
  analitica: { proveedor: 'plausible', id: '[PENDIENTE: ID de analítica]' },

  /* Si cambias las cookies que usas, sube la versión: se volverá a preguntar */
  versionCookies: '1.0'
};
