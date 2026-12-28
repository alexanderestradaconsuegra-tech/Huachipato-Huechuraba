# Hectiva

Landing y sistema de gestión agrícola: siembras, labores, carencias, cosecha por lote, ventas, cobranza y margen por parcela.
Vite sin framework. Proyecto independiente del sitio que vive en la raíz del repositorio.

## Uso

    npm install
    npm run dev       # desarrollo
    npm test          # reglas del negocio
    npm run build     # dist/ estático, sirve en cualquier hosting o subcarpeta

`index.html` es la landing y `sistema.html` el sistema.

## Cambiar nombre, lema y formulario

Todo está en `marca.config.js`. `webhookDemo` recibe un POST JSON `{ correo, origen }` (por ejemplo, un webhook de n8n con CORS habilitado para el dominio). Vacío, el formulario avisa que está en modo demostración y no envía nada.

## Estructura

| Ruta | Qué hay |
| --- | --- |
| `src/sections/`, `src/motion/` | Secciones y movimiento de la landing |
| `src/sistema/nucleo.js` | Reglas puras: carencia, lotes, FIFO, costos, resultado. Sin DOM, se puede mover a un backend |
| `src/sistema/panel.js` | Tarjetas del panel. Una tarjeta nueva es una entrada más en `TARJETAS` |
| `src/sistema/vistas.js`, `formularios.js` | Módulos y formularios |
| `src/sistema/demo.js` | Temporada de ejemplo, con fechas relativas a hoy |
| `pruebas/` | Pruebas del núcleo |

## Asistencia

`#/marcar` es la pantalla del portón: la primera lectura marca la entrada y la siguiente, la salida. Lee el QR con la cámara (pide HTTPS o `localhost`) o recibe el código de cualquier lector USB o Bluetooth que escriba como teclado y termine con Enter, también los de pulseras RFID/NFC. Las reglas están en `src/sistema/asistencia.js` y la pantalla en `src/sistema/punto.js`.

- Una segunda lectura antes de 2 minutos se ignora. Una entrada con más de 16 horas se trata como salida olvidada y se corrige con motivo.
- "Pasar a jornadas" anota un día por persona, repartido por horas entre parcelas. No calcula horas extra ni descuentos.
- **No es un registro legal de asistencia.** Cada país tiene sus reglas. En Chile, por ejemplo, los sistemas electrónicos se certifican y se autorizan ante la Dirección del Trabajo (Resolución Exenta 38 de 2024).
- El QR se puede fotografiar y prestar: identifica la credencial, no a la persona.

## País y moneda

`src/sistema/pais.js` define 17 países y 15 monedas. El país cambia el formato de los números, el separador del CSV y el prefijo de WhatsApp; la moneda se elige aparte. Cada finca lleva una sola moneda y cambiarla no convierte lo ya anotado.

`sistema.html?pais=MX` abre el ejemplo en la moneda de ese país. No pisa datos propios ni un ejemplo que ya se modificó. `ref` solo escala los montos de ejemplo: no es un tipo de cambio.

En el código la parcela se llama `cuartel` (tablas, rutas y formularios); el texto visible dice "parcela".

## Límites actuales

- Superficie en hectáreas y peso en kilos. Faltan manzana, cuadra, quintal, arroba y tonelada.
- No emite facturas electrónicas ni calcula leyes laborales de ningún país.
- Solo español.

- Sin cuenta, los datos viven en `localStorage` (clave `campo:v1`). Con cuenta se guardan en Supabase, separados por finca y con roles: ver `servidor/LEEME.md`. Hasta activar Google allí, el botón de entrar avisa que no está disponible.
- Los días de carencia de la demo son de ejemplo. El plazo real sale de la etiqueta autorizada de cada producto.
- WhatsApp se abre con enlaces `wa.me`; no hay envío automático.
- Campos, personas, clientes y cifras son inventados.

## Fotos

Pexels (licencia Pexels). El número es el id de la foto: `https://www.pexels.com/photo/<id>/`. Con los originales guardados como `px-<id>.jpg`:

    python3 herramientas/fotos.py <carpeta>     # requiere numpy y Pillow

Las de las tarjetas de producto (`tarjeta-maiz`, `tarjeta-cafe`, `tarjeta-cana`) y las de cultivo `cultivo-cafe`, `cultivo-cana` y `cultivo-arroz` no son de Pexels: se generaron con IA y se recortaron a 1000×1389.

| Uso | Id |
| --- | --- |
| Trazabilidad | 732547 |
| Cierre | 15256032 |
| Sombra de hojas | 5797992 |
| Hortalizas, frutales | 3040700, 574919 |

Las capas del hero vienen del concepto original.
