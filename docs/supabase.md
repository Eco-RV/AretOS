# Supabase de Aret

Aret usa un proyecto de Supabase en la nube (no hay Docker local). El esquema vive en `supabase/migrations/` y se aplica con la CLI, que está como devDependency en la raíz (`npx supabase …`).

## Puesta en marcha (una vez)

1. Crear el proyecto en [supabase.com](https://supabase.com/dashboard) (región más cercana: `us-east-1`). Guardar la contraseña de la base en tu gestor.
2. En la raíz del repo:
   ```bash
   npx supabase login          # abre el navegador
   npx supabase link --project-ref <ref-del-proyecto>
   npx supabase db push --remote --dry-run   # muestra lo que falta aplicar
   npx supabase db push --remote             # aplica las 11 migraciones
   ```
   Sin `--remote`, la CLI apunta a la base local.
   Alternativa sin CLI: pegar cada archivo de `supabase/migrations/` en orden en el SQL Editor.
3. **Authentication → URL Configuration**: Site URL `http://localhost:3000` (y luego el dominio de Vercel); Redirect URLs `http://localhost:3000/**` y `https://<dominio>/**`.
4. **Correo (bloquea las invitaciones), en este orden:** en el plan gratis, un proyecto nuevo no deja editar las plantillas hasta tener SMTP propio.
   - El SMTP por defecto de Supabase solo entrega a correos del equipo del proyecto y con un límite muy bajo por hora. Para que lleguen los códigos a familia y amigos hace falta **SMTP propio** (Authentication → Emails → SMTP Settings; p. ej. Gmail con una contraseña de aplicación, o Resend con un dominio verificado) y subir el límite en Rate Limits. Si `/entrar` dice "Error sending confirmation email", revisá primero esa contraseña: va sin espacios.
   - **Email templates:** pegar `supabase/templates/codigo.html` (lleva `{{ .Token }}`) en **Magic link** y en **Confirm signup** (una cuenta nueva puede recibir la segunda), para que el correo traiga el código de 6 dígitos que pide `/entrar`.
5. En `apps/web/.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable o anon key>
   ```
   Las mismas dos variables van en Vercel, después del paso 6.
6. **Entrar primero vos, en local y antes de poner las variables en Vercel.** El primer correo que se registra funda la red, sea de quien sea. `/entrar` igual pide un código: tocá "Tengo una invitación" y escribí cualquier cosa (p. ej. `FUNDADOR`); para la primera cuenta no se valida. Desde ahí todo registro exige una invitación (Ajustes → Invitaciones).

## Modelo

| Tabla | Para qué | Quién ve |
|---|---|---|
| `profiles` | Perfil, acento, portada, enlaces, ganchos de talento | Toda la red (es cerrada) |
| `invites` | Códigos de invitación; con `group_id`, también suman a ese grupo | Quien los creó |
| `groups`, `group_members` | Familia, amigos | Miembros del grupo; lo edita su dueño, y al sacar a alguien el código cambia |
| `habits`, `checkins` | Rutinas, medicamentos, cuidados y su check diario | Según `visibility`; **medicamentos siempre privados** (constraint) |
| `events`, `event_rsvps` | Calendario compartido | `private`, `group`, `circle` o `members` |
| `goals`, `goal_steps` | Metas con pasos | Según `visibility` |
| `favorite_games`, `linked_accounts` | Juegos y cuentas (Steam, osu!, Minecraft…) | Toda la red; `verified` solo lo pone el servidor |
| `activity`, `reactions` | Feed; una publicación puede llevar una foto (`photo_path`) | `circle` o `members` |
| `comments` | Comentarios del feed; los borra quien comentó o quien publicó | Quien puede ver la publicación |
| `trips`, `trip_members`, `trip_costs` | Paseos, quién va y gastos estimados | Miembros del grupo |
| `trip_savings` | Lo que lleva ahorrado cada quien, anotado a mano | **Solo esa persona** |
| `trip_progress` | Último avance del grupo mostrado | Nadie: sale por `trip_group_progress()` |
| `trip_ideas`, `trip_idea_votes` | Itinerario: ideas, votos, día y orden, o descarte con motivo | Miembros del grupo |
| `group_funds` | Fondo del grupo: uno por grupo, con quién guarda la plata | Miembros del grupo |
| `fund_entries` | Aportes, devoluciones y gastos del fondo; no se editan ni se borran, se anulan con motivo | Cada quien lo suyo; los gastos, el grupo; todo, **solo quien guarda la plata** |
| Bucket `post-photos` | Fotos del feed, privado | Quien puede ver la publicación |

Visibilidad: `private` (solo yo), `circle` (quien comparte algún grupo conmigo), `members` (toda la red). La RLS la hace cumplir con helpers `security definer` (`is_group_member`, `shares_group_with`, `can_see`) para no recursar sobre `group_members`.

## Privacidad

`profiles` es legible por toda la red, incluidos `headline`, `skills` y `open_to_work`. Si la búsqueda de talento llega a abrirse a reclutadores externos, esos campos deben pasar a una tabla aparte con su propia política.

Las fotos del feed se reducen y se vuelven a codificar en el navegador antes de subirlas, así que no llevan la ubicación del teléfono. Se muestran con enlaces firmados de una hora: quien tenga uno puede abrir la foto hasta que venza.

Un comentario lo ve todo el que puede ver la publicación, aunque no comparta grupo con quien comentó.

Aret no guarda ni mueve plata. Del ahorro de un paseo, el grupo recibe solo un porcentaje: de 10 en 10, calculado una vez al día y nada más si ahorran 3 o más personas. Con 2, el total dejaría despejar lo del otro; en vivo, bastaría mover el monto propio o un gasto para despejar la suma de los demás.

Del fondo, el grupo recibe el total por `fund_totals()`, sin quién ni cuándo. El total cambia con cada aporte: en un grupo chico, mirarlo antes y después permite deducir uno. La pantalla lo avisa. Un grupo con movimientos en su fondo no se puede borrar.

Las publicaciones de un paseo (`activity.trip_id`) las ve solo su grupo y no salen en el feed general.

**Invitar** en un grupo, un paseo o un plan da un solo enlace (`/unirme/<código>`): crea la cuenta si hace falta, suma al grupo y lleva al paseo. Dura 14 días y sirve para 20 personas; se cierra si cambia el código del grupo o si sacan a alguien. Una cuenta nueva entra al grupo al confirmar el correo: en Authentication → Providers → Email, dejar **Confirm email** encendido.

El enlace de un plan (`/planes/<id>`) no lleva título, fecha ni lugar. Sin sesión manda a `/entrar`; sin acceso dice lo mismo que si el plan no existiera.

## Ingreso

- **Correo y contraseña** (mínimo 8 caracteres). El alta manda un código una sola vez, para confirmar el correo; después se entra sin esperar nada.
- **Olvidé mi contraseña** y **Entrar con un código** usan la plantilla *Magic link*; el alta usa *Confirm signup*. La plantilla *Reset password* no se usa.
- La contraseña que vale es la que escribió quien confirmó el correo: si alguien registró antes un correo ajeno, la suya deja de servir.
- En Ajustes, **Poner o cambiar** contraseña: así la suman las cuentas creadas solo con código.
- En Supabase conviene subir el mínimo a 8 (Authentication → Providers → Email); si no, solo lo exige la pantalla.

## Permisos

Los proyectos nuevos de Supabase no exponen solas las tablas de `public` ([cambio de 2026](https://supabase.com/changelog/45329)). La migración 4 da los permisos tabla por tabla a `authenticated` y ninguno a `anon`. **Toda tabla nueva necesita su `grant` además de su RLS.**

## Pruebas de RLS

`npm test` en `apps/web` aplica las migraciones en un Postgres en memoria (PGlite) y prueba registro, medicamentos, eventos, feed, fotos, comentarios, metas, grupos y `verified` (`src/shared/infrastructure/supabase/rls.test.ts`). `auth` y `storage` son dobles mínimos.

Pendiente en el proyecto real, con dos cuentas: registrarse sin código falla; A no ve medicamentos de B; A ve los eventos de un grupo compartido y no los privados; subir un avatar; publicar una foto a un grupo y confirmar que quien no está en él no la abre; abrir el enlace de un plan sin acceso.
