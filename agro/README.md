# Brota

Landing y sistema de gestión agrícola: siembras, labores, carencias, cosecha por lote, ventas, cobranza y margen por cuartel.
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
- "Pasar a jornadas" anota un día por persona, repartido por horas entre cuarteles. No calcula horas extra ni descuentos.
- **No es un registro legal de asistencia.** En Chile los sistemas electrónicos se certifican y se autorizan ante la Dirección del Trabajo (Resolución Exenta 38 de 2024).
- El QR se puede fotografiar y prestar: identifica la credencial, no a la persona.

## Límites actuales

- Los datos viven en `localStorage` de cada navegador (clave `campo:v1`). No hay cuentas, roles, multiempresa ni sincronización.
- Los días de carencia de la demo son de ejemplo. El plazo real sale de la etiqueta autorizada de cada producto.
- WhatsApp se abre con enlaces `wa.me`; no hay envío automático.
- Campos, personas, clientes y cifras son inventados.

## Fotos

Pexels (licencia Pexels). El número es el id de la foto: `https://www.pexels.com/photo/<id>/`. Con los originales guardados como `px-<id>.jpg`:

    python3 herramientas/fotos.py <carpeta>     # requiere numpy y Pillow

Las de las tarjetas de producto (`tarjeta-maiz`, `tarjeta-cafe`, `tarjeta-cana`) no son de Pexels: se generaron con IA y se recortaron a 1000×1389.

| Uso | Id |
| --- | --- |
| Trazabilidad | 732547 |
| Cierre | 15256032 |
| Sombra de hojas | 5797992 |
| Hortalizas, frutales, cereales, viñas, viveros | 3040700, 574919, 265216, 442116, 1105019 |

Las capas del hero vienen del concepto original.
