# Despliegue del entorno de PRUEBAS (gratuito)

Entorno con datos ficticios para revisar la app. No usar con alumnos reales:
los planes gratuitos no incluyen backups (Supabase Free) y no admiten uso
comercial (Vercel Hobby).

## 1. Supabase (plan Free)

1. Crear proyecto en https://supabase.com/dashboard, región **South America (São Paulo)**.
   Guardar la contraseña de la base de datos.
2. Authentication > Sign In / Providers > Email: desactivar **Allow new users to sign up**
   (nadie se registra solo; las cuentas nacen de invitaciones).
3. Authentication > Multi-Factor: confirmar que **TOTP** está habilitado.
4. Project Settings > API: copiar **Project URL**, **anon public key** y **service_role key**.
5. Connect (botón superior) > **Session pooler**: copiar la cadena de conexión y
   reemplazar `[YOUR-PASSWORD]` por la contraseña del paso 1.

## 2. Secretos en GitHub

Repositorio > Settings > Environments > New environment: `pruebas`. Dentro, agregar:

| Secreto | Valor |
| --- | --- |
| SUPABASE_DB_URL | Cadena del Session pooler (paso 1.5) |
| SUPABASE_URL | Project URL |
| SUPABASE_ANON_KEY | anon public key |
| SUPABASE_SERVICE_ROLE_KEY | service_role key |
| ADMIN_EMAIL | Correo con el que entrará el administrador |
| ADMIN_CLAVE | Contraseña del administrador (10+ caracteres, letras y números) |
| CLAVE_ALUMNOS_DEMO | Contraseña de los 2 alumnos ficticios con cuenta |

Luego: Actions > **Base de datos de pruebas** > Run workflow.

## 3. Vercel (plan Hobby)

1. https://vercel.com/new > importar `team-mendez` desde GitHub.
2. Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key
3. Deploy. La dirección queda como `team-mendez-xxxx.vercel.app`.

## 4. Primer ingreso

- Administrador: entrar con ADMIN_EMAIL / ADMIN_CLAVE; la app pide escanear un QR
  con una app autenticadora (Google Authenticator o similar).
- Alumnos ficticios: `alumna1@teammendez.test` y `alumno2@teammendez.test`
  con CLAVE_ALUMNOS_DEMO.
