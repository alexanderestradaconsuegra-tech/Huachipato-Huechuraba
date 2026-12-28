# Servidor de Hectiva

Supabase guarda las cuentas y los datos. El sitio son archivos estáticos: van en cualquier hosting o en el VPS con el `Dockerfile` de esta carpeta padre.

## Activarlo
1. **Tablas y permisos.** Supabase > SQL Editor: pega `001-base.sql` completo y pulsa Run. Se puede volver a correr sin perder datos.
2. **Sitio.** En EasyPanel, una app desde este repositorio con la ruta de compilación `/agro`, tipo Dockerfile y puerto 80, con su dominio y HTTPS.
3. **Google Cloud** (console.cloud.google.com > Google Auth Platform). Configura la pantalla de consentimiento como externa y crea un cliente OAuth de tipo aplicación web:
   - Orígenes autorizados: `https://TU-DOMINIO`
   - URI de redirección: `https://mmlrjsegcltcgwpttecp.supabase.co/auth/v1/callback`
4. **Supabase > Authentication > Sign In / Providers > Google.** Actívalo y pega ahí el Client ID y el Client Secret. El secreto no va en el código.
5. **Supabase > Authentication > URL Configuration.** Site URL: `https://TU-DOMINIO/sistema.html`. En Redirect URLs agrega la misma dirección.
6. En Google Auth Platform > Audience, publica la aplicación. Mientras esté en prueba solo entran los correos anotados como testers.

## Cómo se separan los datos
Cada registro lleva el id de su finca. Nadie puede leer ni escribir las tablas: solo se llaman funciones, y cada una comprueba si quien pide pertenece a esa finca y con qué rol. El capataz no recibe ventas, clientes ni gastos. Sí recibe el valor del día de cada persona y el costo de los insumos, porque los usa al anotar.

## Sin conexión
Cada equipo guarda su copia y sube los cambios cuando vuelve la señal. Si dos equipos anotaron a la vez, `src/sistema/fusion.js` junta los cambios y recalcula existencias. Avisa cuando se repitió un folio o se vendió de más. Quien está sin señal sigue viendo su copia, aunque le hayan quitado el acceso, hasta que se conecta.
La página tiene que estar abierta: todavía no se abre desde cero sin internet.

## Pruebas
`npm test` prueba las reglas y la fusión. El SQL se prueba en un Postgres local vacío:

    DATABASE_URL=postgres://usuario:clave@localhost:5432/base_vacia node servidor/prueba.mjs
