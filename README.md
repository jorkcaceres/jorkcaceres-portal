# Portal Jorkcáceres

Portal privado de Jorkcáceres para clientes y administración, con encuestas públicas de satisfacción y la Radiografía de un proceso. Producción: <https://portal.jorkcaceres.com>.

## Qué incluye

- **Cliente:** proyectos, servicios, pagos y comprobantes, encuestas, información de la cuenta y sus radiografías.
- **Administración:** clientes y accesos, proyectos, servicios, pagos, encuestas (CSAT), panorama, radiografías, sugerencias y configuración (incluido el modelo de decisión).
- **Público:** encuesta CSAT y Radiografía de un proceso, protegidas con Cloudflare Turnstile.

La Radiografía de un proceso reemplaza al antiguo «Diagnóstico digital». Detalle y estado de la transición en `diagnostic/README.md`.

## Tecnología

Frontend estático de una sola página con rutas por `#`. Supabase aporta autenticación, base de datos con RLS, Storage privado y Edge Functions (`supabase/functions/`). Hostinger publica la rama `main` en `portal.jorkcaceres.com`.

## Trabajo y publicación

- `develop` es la rama de trabajo; las tareas salen de ella (`feat/`, `fix/`, `docs/`). `main` solo recibe entregas completas y aprobadas.
- Antes de proponer una entrega: `npm test` y `npm run check`.
- Base de datos, funciones y frontend se despliegan por separado, en ese orden.

Las reglas completas están en `CLAUDE.md`; el estándar común y la ficha del activo, en [Jorkcáceres OS](https://github.com/jorkcaceres/jorkcaceres-OS).
