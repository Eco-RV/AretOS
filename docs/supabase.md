# Supabase de Aret

Aret usa un proyecto de Supabase en la nube (no hay Docker local). El esquema vive en `supabase/migrations/` y se aplica con la CLI, que está como devDependency en la raíz (`npx supabase …`).

## Puesta en marcha (una vez)

1. Crear el proyecto en [supabase.com](https://supabase.com/dashboard) (región más cercana: `us-east-1`). Guardar la contraseña de la base en tu gestor.
2. En la raíz del repo:
   ```bash
   npx supabase login          # abre el navegador
   npx supabase link --project-ref <ref-del-proyecto>
   npx supabase db push        # aplica las 3 migraciones
   ```
   Alternativa sin CLI: pegar cada archivo de `supabase/migrations/` en orden en el SQL Editor.
3. **Authentication → URL Configuration**: Site URL `http://localhost:3000` (y luego el dominio de Vercel); Redirect URLs `http://localhost:3000/**` y `https://<dominio>/**`.
4. **Correo (bloquea las invitaciones):**
   - El SMTP por defecto de Supabase solo entrega a correos del equipo del proyecto y con un límite muy bajo por hora. Para que lleguen los códigos a familia y amigos hace falta **SMTP propio** (Authentication → Emails → SMTP Settings; p. ej. Resend, plan gratis) y subir el límite en Rate Limits.
   - **Email templates:** agregar `{{ .Token }}` en **Magic link** y en **Confirm signup** (una cuenta nueva puede recibir la segunda), para que el correo traiga el código de 6 dígitos que pide `/entrar`.
5. En `apps/web/.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable o anon key>
   ```
   Las mismas dos variables van en Vercel.
6. **Entrar primero vos.** El primer usuario de la instancia funda la red y no necesita código; desde ahí todo registro exige una invitación (Ajustes → Invitaciones).

## Modelo

| Tabla | Para qué | Quién ve |
|---|---|---|
| `profiles` | Perfil, acento, portada, enlaces, ganchos de talento | Toda la red (es cerrada) |
| `invites` | Códigos de invitación | Quien los creó |
| `groups`, `group_members` | Familia, amigos | Miembros del grupo |
| `habits`, `checkins` | Rutinas, medicamentos, cuidados y su check diario | Según `visibility`; **medicamentos siempre privados** (constraint) |
| `events`, `event_rsvps` | Calendario compartido | `private`, `group`, `circle` o `members` |
| `goals`, `goal_steps` | Metas con pasos | Según `visibility` |
| `favorite_games`, `linked_accounts` | Juegos y cuentas (Steam, osu!, Minecraft…) | Toda la red; `verified` solo lo pone el servidor |
| `activity`, `reactions` | Feed | `circle` o `members` |

Visibilidad: `private` (solo yo), `circle` (quien comparte algún grupo conmigo), `members` (toda la red). La RLS la hace cumplir con helpers `security definer` (`is_group_member`, `shares_group_with`, `can_see`) para no recursar sobre `group_members`.

## Privacidad

`profiles` es legible por toda la red, incluidos `headline`, `skills` y `open_to_work`. Si la búsqueda de talento llega a abrirse a reclutadores externos, esos campos deben pasar a una tabla aparte con su propia política.

## Pruebas de RLS pendientes

Con dos cuentas: A no ve medicamentos de B; A ve eventos de un grupo compartido y no los privados; registrarse sin código falla; un miembro no puede marcar `verified` en `linked_accounts`.
