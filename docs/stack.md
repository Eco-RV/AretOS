# Stack de Aret OS

Decidido el 2026-12-08 para la Pura Vida Hackathon (Stellar). Criterio: terminar hoy un demo que funcione de punta a punta.

| # | Decisión | Elección | Por qué |
|---|---|---|---|
| 1 | Estructura | Monorepo: `apps/web`, `apps/api`, `contracts/challenge-escrow` | Web, API y contrato juntos, cada uno con su herramienta |
| 2 | Frontend | Next.js (App Router, TypeScript) | Ecosistema React para una UI pulida y rápida |
| 3 | Estilos y UI | Tailwind CSS + shadcn/ui | Base sobria y accesible, fácil de llevar al estilo propio |
| 4 | Backend | Rust con Axum (`apps/api`) | El verificador mueve dinero: Rust da estabilidad y comparte lenguaje con el contrato |
| 5 | Datos | ~~Supabase fuera del MVP (2026-12-08)~~ → **Supabase en la nube** (2026-12-10): auth con correo y contraseña (código al correo para confirmar y recuperar), Postgres con RLS y Storage para avatares. Esquema en `supabase/migrations/` | La app pasa de demo a red diaria para el círculo cercano: necesita cuentas, datos compartidos y permisos reales. Sin Docker local por consumo de RAM |
| 6 | Stellar | `@stellar/stellar-sdk` + Stellar Wallets Kit | El patrocinador firma desde Freighter, xBull, Albedo u otras; el cliente del contrato se arma en el navegador con `contract.Client` |
| 7 | Integraciones | GitHub GraphQL (`contributionCalendar`) desde Axum con token del servidor; sin token, el calendario público del perfil. Entrenos con registro manual | El verificador no depende de datos del navegador. Strava solo si sobra tiempo |
| 8 | Deploy | Vercel (web) + Render (API, Dockerfile) | Gratis y sin tarjeta. Render se duerme tras 15 min: despertarlo antes del demo |
| 9 | Paquetes | npm | Ya instalado y es el que Vercel usa por defecto |

## Producto desde el 2026-12-10

Aret deja de ser un demo de hackathon y pasa a ser una red personal y diaria para el círculo cercano, solo por invitación.

- **Hoy:** check-in matutino de rutinas, medicamentos (siempre privados) y cuidados, con racha del día completo y por hábito.
- **Calendario** compartido por grupos (familia, amigos) con respuestas a eventos.
- **Metas** con pasos y progreso; **Feed** con días completos, rachas, metas cumplidas, eventos y publicaciones.
- **Perfil** con acento, portada, enlaces, juegos favoritos y campos profesionales opcionales.
- **Labs** (`/labs`): lo del hackathon (Mi semana, retos en Stellar, tarjeta), congelado y funcionando.
- **Arquitectura:** Clean Architecture por módulo en `apps/web/src/modules/<módulo>/{domain,application,infrastructure,presentation}`; dominio puro probado con Vitest. Las vistas corren en el cliente y la RLS es la frontera de seguridad.
- **Diferido:** Steam, osu! y Minecraft reales, búsqueda de talento para reclutadores, descubrir gente, recordatorios push (PWA).

Detalle de la base en [supabase.md](supabase.md).

## Dirección visual

- Familia de Finance OS y Habit OS: los mismos grises en claro y oscuro, Oswald en títulos, cifras y botones, Geist en el texto.
- El color es de la gente: cada persona elige el suyo y aparece en su avatar y en su barra. La interfaz no lleva color propio (`--brand` es el tono de los botones).
- Un plan se dibuja como una llegada: la barra de cada persona que va alcanza la fecha; quien falta por responder queda a medio camino.
- Ícono "Ronda": seis puntos alrededor de uno, sobre la cuadrícula de 32 que comparte la familia (`shared/presentation/logo.tsx`).
- `/labs` conserva el tema oscuro y el turquesa de la hackathon.

## Alcance ajustado

- El arranque se centra en GitHub (racha de commits) y ejercicio (entrenos de la semana).
- Quedan fuera del arranque: XP, niveles, rangos, stats y estética manhwa. Se retoman si sobra tiempo.

## Flujo de firma

- **Patrocinador:** firma `create_challenge` en el navegador con su wallet.
- **Verificador:** `apps/api` revisa el hito con GitHub y Supabase, y firma `complete` con la llave del verificador, guardada solo en el entorno del servidor.
