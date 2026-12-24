# Samaritano: la aplicación

Es el programa que usarán tus clientes. La web (carpeta `web`) es el escaparate; esto es lo de dentro.

## Qué hace

- Tú creas una cuenta para cada empresa. Cada una solo ve lo suyo.
- La empresa sube su catálogo y sus clientes desde Excel (guardado como CSV, o copiando y pegando).
- Añade un pedido pegando el texto, o con una foto o un PDF. La IA lo lee y pone los códigos.
- Si algo no está claro, sale una duda. No se puede aprobar un pedido con dudas.
- Cuando corriges un producto, lo recuerda para ese cliente.
- Avisa si un pedido parece repetido o si la cantidad es mucho mayor de lo normal.
- Pone el precio de cada cliente: tarifa general, su descuento, sus precios especiales y las ofertas. Usa siempre el más bajo entre su precio y la oferta.
- Avisa si no llega el género, si el margen baja del 10 % o si el cliente tiene facturas vencidas.
- Deja escrita la respuesta para el cliente. Tú la revisas y la envías.
- Sugiere lo que ese cliente pide otras veces y repite su último pedido.
- Enseña qué clientes se retrasan en pedir.
- Lleva los cobros: qué te deben, qué ha vencido y el recordatorio ya escrito.
- Abre WhatsApp o el correo con cada mensaje ya escrito y apunta el día en que escribiste a cada cliente. El último toque, enviar, lo das tú.
- Prepara el almacén: todo lo del día sumado, en el orden de los pasillos, y lo que hay que pedir a cada proveedor.
- Calcula cada ruta: el orden de las paradas según las horas a las que recibe cada cliente, la hora aproximada de llegada, cómo cargar la furgoneta y el enlace de Google Maps. Hace falta poner la ubicación del almacén (en Rutas) y la de cada cliente (en su ficha).
- En cada parada se marca «Entregado» o se escribe qué ha pasado. Queda en el registro.
- Guarda el lote y la caducidad de lo que llega, avisa con 30 días y dice qué coger antes. Lo que queda de cada lote es un cálculo: supone que sale antes lo que antes caduca.
- Da sitio a cada producto según lo que sale: lo que más, cerca de la puerta. Dice dónde guardar lo que llega y qué cambios de sitio compensan.
- Hace el resumen del mes: ventas, margen, lo que más se vende y quién compra menos.
- Los pedidos aprobados se descargan en un archivo CSV para importarlos en el programa de gestión, con su precio y su día de entrega.
- En Android, si la instalas en el móvil, se puede compartir un mensaje de WhatsApp directamente a Samaritano.

## Qué falta

- La IA de Base44 se ha probado con 5 pedidos inventados (uno en foto) y leyó bien los 18 productos. [PENDIENTE] Probarla con pedidos reales y, fuera de Base44, con tu clave.
- El correo de Gmail se conecta desde Ajustes, «Conectar un Gmail». Está probado con un Gmail imitado: [PENDIENTE] probarlo con una cuenta de verdad. Otros correos (Outlook) no están conectados todavía.
- [PENDIENTE] Que WhatsApp entre solo. Hace falta tu cuenta de WhatsApp Business y darla de alta en Meta.
- Los kilómetros y las horas de las rutas se calculan en línea recta con un margen y no cuentan el tráfico. El botón de Google Maps sí da el camino real y con tráfico, y funciona también solo con la dirección del cliente. Al abrirlo, Google recibe las coordenadas de las paradas.
- La colocación cuenta un producto por hueco y no mira el peso ni el tamaño.
- [PENDIENTE] Los audios. Por ahora hay que escribir o pegar lo que dicen.
- [PENDIENTE] Adaptar el archivo de pedidos al programa de cada cliente. El de ahora es general.
- [PENDIENTE] Recuperar la contraseña por correo. Por ahora la cambias tú desde tu cuenta.

## Ponerla en marcha con Render

Necesitas tres cuentas a tu nombre: GitHub (gratis), Render (de pago) y Claude Console (de pago según uso).

1. **La clave de la IA.** Entra en https://platform.claude.com, pon saldo y crea una clave (API key). Ponle un límite de gasto mensual. No le pases la clave a nadie ni la pegues en un chat.
2. **Sube esta carpeta a GitHub**, en un repositorio privado. `render.yaml` tiene que quedar en la primera página del repositorio, no dentro de otra carpeta.
3. **En Render**, pulsa New, Blueprint, y elige ese repositorio. Te pedirá tres datos:
   - `DUENO_CORREO`: el correo con el que entrarás tú.
   - `DUENO_CLAVE`: tu contraseña, de 10 caracteres o más.
   - `ANTHROPIC_API_KEY`: la clave del paso 1.
4. Antes de aceptar, mira el precio que te enseña Render.
5. Cuando termine, abre la dirección que te da, entra con tu cuenta y crea la primera empresa.
6. En la web, abre `js/config.js` y pon esa dirección en `URL_ACCESO`. Así funcionará «Iniciar sesión».

## Para que las cuentas salgan bien

- El precio, el coste y las existencias van en la unidad del producto. Si vendes el vino por cajas de 6 a 35,40 €, pon unidad «caja», 6 unidades por caja y 35,40. Si piden 3 botellas, calcula media caja.
- Si falta el precio o la unidad, no se inventa nada: la línea sale sin precio.
- Las existencias bajan al aprobar un pedido y vuelven si lo abres otra vez. Las entradas de género se apuntan en Almacén, Recepción. No están conectadas con el programa de gestión: si también se vende por otro lado, hay que volver a subirlas.
- Las facturas se apuntan a mano o se suben desde Excel. No admite cobros a medias.

## Antes de meter datos de un cliente de verdad

- Los pedidos se envían a Anthropic, la empresa de la IA, para leerlos. El modelo que viene puesto guarda los datos 30 días. Tiene que constar en tu política de privacidad y en el contrato con cada cliente. **Revisar por un profesional antes de publicar.**
- Si el modelo rechaza un pedido por error, lo intenta otro modelo de la misma empresa. Está activado.
- Haz una prueba con 20 o 30 pedidos reales y compara el resultado a mano.

## Ajustes

| Variable | Para qué sirve |
|---|---|
| `MODELO` | Cambiar el modelo de IA. Uno más barato puede fallar más: pruébalo antes. |
| `LIMITE_DIA` | Pedidos que puede leer cada empresa al día. Si no pones nada, 300. |
| `DATOS` | Carpeta donde se guarda todo. |
| `TRAS_PROXY` | Pon `1` en Render. |

## Copias de seguridad

Cada día se guarda una copia en `/datos/copias`, y se conservan las siete últimas. Están en el mismo disco que los datos: baja una a tu ordenador de vez en cuando.

## Para quien programe

Node 22.13 o posterior. `npm install`, `npm test` para las pruebas y, para arrancar, `DUENO_CORREO=… DUENO_CLAVE=… npm start`. La entrada automática recibe `POST /entrada/<código>` con JSON: `{ "de": "teléfono o correo", "texto": "…", "archivo": "foto o PDF en base64, opcional" }`.

## Versión de Base44

La misma aplicación funciona en Base44 (https://samaritano-pedidos.base44.app/app/). La lógica es la de `lib/`; en `base44/` está lo propio de allí.

- `node base44/genera.js <carpeta>`: prepara los archivos para la app de Base44.
- `node base44/traduce.js <carpeta>`: pone en español las pantallas de cuentas.
- `npm run test:base44`: pasa las pruebas con Base44 imitado.
- Límite: 5.000 productos por empresa. La IA está apagada hasta que el dueño la enciende en cada empresa, porque gasta créditos de Base44.
