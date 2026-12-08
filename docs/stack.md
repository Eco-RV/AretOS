# Stack de Aret OS

Decidido el 2026-12-08 para la Pura Vida Hackathon (Stellar). Criterio: terminar hoy un demo que funcione de punta a punta.

| # | Decisión | Elección | Por qué |
|---|---|---|---|
| 1 | Estructura | Monorepo: `apps/web`, `apps/api`, `contracts/challenge-escrow` | Web, API y contrato juntos, cada uno con su herramienta |
| 2 | Frontend | Next.js (App Router, TypeScript) | Ecosistema React para una UI pulida y rápida |
| 3 | Estilos y UI | Tailwind CSS + shadcn/ui | Base sobria y accesible, fácil de llevar al estilo propio |
| 4 | Backend | Rust con Axum (`apps/api`) | El verificador mueve dinero: Rust da estabilidad y comparte lenguaje con el contrato |
| 5 | Datos | ~~Supabase~~: fuera del MVP (decidido el 2026-12-08). Los retos viven en el contrato y los entrenos en el navegador | Para el demo no hace falta: GitHub se lee desde la API y los retos, del contrato. Supabase queda como siguiente paso para guardar entrenos y hacer login |
| 6 | Stellar | `@stellar/stellar-sdk` + Stellar Wallets Kit | El patrocinador firma desde Freighter, xBull, Albedo u otras; el cliente del contrato se arma en el navegador con `contract.Client` |
| 7 | Integraciones | GitHub GraphQL (`contributionCalendar`) desde Axum con token del servidor; sin token, el calendario público del perfil. Entrenos con registro manual | El verificador no depende de datos del navegador. Strava solo si sobra tiempo |
| 8 | Deploy | Vercel (web) + Render (API, Dockerfile) | Gratis y sin tarjeta. Render se duerme tras 15 min: despertarlo antes del demo |
| 9 | Paquetes | npm | Ya instalado y es el que Vercel usa por defecto |

## Dirección visual

- Base tomada de X: negro y blanco, minimalista, mucho espacio y tipografía limpia.
- Un único color de acento elegido por el usuario, que aparece como estelas y brillos que dan vida a la página.
- Acento inicial: turquesa `#2DD4BF`. El acento vive en una sola variable CSS (`--brand`; `--accent` lo usa shadcn para los hovers) para ofrecer otros colores después.

## Alcance ajustado

- El arranque se centra en GitHub (racha de commits) y ejercicio (entrenos de la semana).
- Quedan fuera del arranque: XP, niveles, rangos, stats y estética manhwa. Se retoman si sobra tiempo.

## Flujo de firma

- **Patrocinador:** firma `create_challenge` en el navegador con su wallet.
- **Verificador:** `apps/api` revisa el hito con GitHub y Supabase, y firma `complete` con la llave del verificador, guardada solo en el entorno del servidor.
