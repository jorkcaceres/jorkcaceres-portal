# Radiografía de un proceso (v2.0.0)

Reemplaza al antiguo «Diagnóstico digital» de seis ejes. Analiza **un solo proceso** con la persona responsable y entrega un informe de máximo dos páginas. Los nombres técnicos se conservan: rutas `#diagnostico`, `#diagnosticos`, `#admin-diagnosticos`; tablas `digital_diagnostic*`; función `digital-diagnostic`; carpeta `diagnostic/`.

## Producto

- Dos entradas: público (`#diagnostico`, con nombre, apellido, correo, teléfono y empresa, protegido con Turnstile) y cliente autenticado (datos consultados en servidor).
- Chat de texto sobre un proceso. Sin archivos ni voz.
- La conversación se cierra sola cuando se conocen proceso, pasos y dónde se atora (o a las 12 respuestas). Tras 3 respuestas la persona puede generar el informe con lo contado.
- `#diagnosticos` es el historial privado; `#admin-diagnosticos`, la consulta administrativa. No hay comparación entre radiografías.

## Quién decide qué

- **Configuraciones** (tabla `diagnostic_settings`): la *guía de análisis* (qué preguntar, cómo reconstruir el mapa, causas, mejoras, línea base, reglas de evidencia) y la *guía de respuesta* (forma y estilo del informe). Cada sesión conserva la versión con la que empezó.
- **Código** (`model.js`, `editorial.js`, función): solo la forma de los datos y los límites. Siete datos mínimos (`INFO_ITEMS`), tres obligatorios (proceso, pasos, dónde se atora), causas y tipos de solución permitidos, esfuerzo e impacto (bajo/medio/alto), máximo de respuestas.
- Cambiar el contenido metodológico no requiere desplegar. Cambiar la estructura del informe (secciones, campos) sí: `editorial.js`, `report.js` y la función.

## Informe

Lectura principal, mapa del proceso (hasta 8 pasos con responsable, herramienta y tiempo), dónde se atora y su causa, tres mejoras (tipo de solución, esfuerzo, impacto), línea base, victoria rápida de la semana, lo que falta por medir, siguiente paso opcional y cierre. Sin ejes, puntajes ni radar. El PDF cabe en dos páginas aun con todos los campos al máximo (prueba incluida).

## Respaldo de lo dicho

Una llamada redacta el informe y otra lo revisa. El servidor comprueba que cada cita exista en los mensajes de la persona y que las cifras de los datos del proceso las haya dicho ella. Lo no dicho queda «por medir». El siguiente paso no admite precios ni ofertas. Si la validación falla, se conserva la conversación y se puede reintentar.

## Arquitectura y despliegue

- Frontend estático: `ui.js`, `report.js`, `styles.css`; PDF local con `vendor/pdf-lib.js` (1.17.1, licencia incluida).
- Función `digital-diagnostic` (`verify_jwt=false`): empaquetar `index.ts` cambiando los imports a `./model.js` y `./editorial.js`, junto con `diagnostic/model.js` y `diagnostic/editorial.js`. Mantener los tres sincronizados. Valida origen y Turnstile en el inicio público; para clientes valida el JWT, la pertenencia y el acceso activo. Las acciones posteriores requieren el secreto de sesión.
- Acciones: `start`, `message`, `wrapup`, `prepare`, `verify`, `finish`, `resume`, `feedback`.
- Secretos: `OPENAI_API_KEY` y `TURNSTILE_SECRET_KEY`; nunca en Git. Modelo `gpt-4.1-2025-04-14` (`DIAGNOSTIC_MODEL` solo tras pruebas). Responses API, salida JSON estructurada, `store:false`. `DIAGNOSTIC_ORIGIN` y `DIAGNOSTIC_DAILY_LIMIT` (25 nuevas por día) opcionales.
- Límites de actividad: 5 por correo y 25 globales al día al iniciar; 500 llamadas globales al día; 40 por sesión (32 en la conversación); máximo 18 respuestas. No garantizan el coste: configurar también el control de gasto de OpenAI.
- Base de datos sin cambios respecto de V1 (`supabase/diagnostics.sql`, `feedback.sql`, `diagnostic_settings.sql`). Los informes guardan `result.report`; los registros del formato anterior (con `axes`) no se pueden abrir y se eliminaron.

## Acceso y conservación

RLS: informes solo para el cliente asociado con acceso activo o administrador. Los navegadores no crean ni modifican informes ni leen sesiones o cuotas. El secreto de sesión vive en `sessionStorage` y su hash en servidor. Las sesiones se pueden usar 24 horas, pero ese vencimiento no borra datos; falta definir con el propietario la política de retención de conversaciones.

## Verificación

`npm test` (modelo, validación, informe, PDF y endpoint con proveedor y base simulados) y `npm run check`. `tests/access.sql` prueba RLS con ROLLBACK. `tests/browser.mjs` y `tests/live.mjs` pertenecen al modelo anterior y están desactualizados. Una simulación nunca sustituye una radiografía real de punta a punta (público con Turnstile y autenticado).
