# Aret OS

Tu excelencia, verificada en Stellar: convierte tus commits y tus entrenos en una semana que se ve, y en retos patrocinados que pagan solos.

Autor: Oswald Reid Villalobos · Pura Vida Hackathon (Stellar), diciembre de 2026

**Demo:** https://aret-os.vercel.app · **API:** https://aret-api.onrender.com/health

**SOW (Instawards):** [SOW.md](SOW.md)

**Presentación:** [docs/aret-pitch.pdf](docs/aret-pitch.pdf)

![Mi semana](docs/img/mi-semana.jpg)

## Qué es

Aret es para desarrolladores y estudiantes de tecnología que también hacen deporte.

- **Mi semana:** tu racha real de GitHub y tus entrenos en una sola vista. Una estela muestra el esfuerzo de los últimos 7 días; también ves el balance código/movimiento y la misión del día (un commit y 20 minutos de movimiento).
- **Retos patrocinados:** una empresa o comunidad deposita un premio en un contrato Soroban. Cuando cumplís la meta, el verificador de Aret lo confirma con tus datos de GitHub y el contrato te paga al instante, menos una comisión de 2.5%. Para cobrar no hace falta una wallet: podés entrar con Google o email y [Cavos](https://cavos.xyz) te crea una cuenta Stellar.
- **Tarjeta:** tu semana como imagen para compartir en X, con vista previa en el enlace.

| Retos | Tarjeta |
|---|---|
| ![Retos](docs/img/retos.jpg) | ![Tarjeta](docs/img/tarjeta-og.png) |

## Contrato desplegado (testnet)

| | |
|---|---|
| Contract ID | [`CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH`](https://stellar.expert/explorer/testnet/contract/CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH) |
| Comisión | 2.5% (`fee_bps = 250`) |
| Pago de prueba | [create_challenge](https://stellar.expert/explorer/testnet/tx/f6018976f610e26c704dc174fccb606387c28d6241f379bd2c730b944c965732) → [complete](https://stellar.expert/explorer/testnet/tx/97394e70c7440f2075ac4de0bbe155a5af0363553fe076dd6df7e8a593347afe) (97.5 XLM al ganador) |

Detalle completo en [docs/deploy.md](docs/deploy.md).

## Cómo funciona

```
Navegador (Next.js)
  ├─ Stellar Wallets Kit ─ el patrocinador firma create_challenge y deposita el premio
  ├─ Cavos ─ cuenta Stellar con Google o email para cobrar, sin extensión
  └─ API del verificador (Rust, Axum)
        ├─ lee la racha en GitHub
        └─ firma complete ─► contrato challenge-escrow (Soroban) ─► paga al usuario
```

El contrato hace cumplir las reglas: solo el verificador confirma hitos, cada dirección cobra una vez por reto, no se paga después de la fecha límite ni por encima del cupo, el patrocinador no puede ganar su propio reto y recupera los cupos sin usar al vencer. La API agrega otra regla: cada cuenta de GitHub cobra una sola vez por reto.

## Estructura

| Carpeta | Qué es |
|---|---|
| `contracts/challenge-escrow` | Contrato Soroban en Rust, con 11 tests |
| `apps/api` | Verificador en Rust (Axum): racha de GitHub y firma de `complete` |
| `apps/web` | App en Next.js, Tailwind y shadcn/ui |
| `docs` | Stack, deploy, scope of work y pitch |

## Correrlo en local

Requisitos: Node 20+, Rust con el target `wasm32v1-none` y [Stellar CLI](https://developers.stellar.org/docs/tools/cli).
Cada paso se corre desde la raíz del repo.

```bash
# 1. Contrato
cd contracts/challenge-escrow
cargo test               # 11 tests
stellar contract build

# 2. API del verificador (lee el .env de la raíz)
cd apps/api
MIN_STREAK=1 cargo run   # http://localhost:8080

# 3. Web
cd apps/web
npm install
npm run dev              # http://localhost:3000
```

Variables de la API (`.env` en la raíz o en el servicio):

| Variable | Para qué |
|---|---|
| `CHALLENGE_ESCROW_ID` | ID del contrato |
| `ARET_VERIFIER_SECRET` | Llave del verificador. Nunca se sube al repo |
| `MIN_STREAK` | Racha mínima de commits para cobrar |
| `GITHUB_TOKEN` | Opcional en local y recomendado en el servidor. Sin token se lee el calendario público del perfil |
| `STELLAR_RPC_URL`, `STELLAR_NETWORK_PASSPHRASE` | Red; por defecto, testnet |

Variables de la web: `NEXT_PUBLIC_API_URL`, la URL de la API, y `NEXT_PUBLIC_CAVOS_APP_ID`, el App ID de Cavos (opcional; sin él se oculta el acceso con Google o email). En el dashboard de Cavos hay que registrar `<origen>/retos` como Callback URL y el origen como Allowed origin.

Para desplegar o volver a desplegar el contrato, seguí [contracts/challenge-escrow/README.md](contracts/challenge-escrow/README.md).

## Límites del MVP

- El verificador solo comprueba GitHub. Los entrenos son autodeclarados y se guardan en el navegador.
- Los retos del demo usan XLM de testnet. El contrato acepta cualquier token Stellar, incluido USDC.
- El verificador es un único firmante del lado del servidor.

Siguientes pasos en [docs/scope-of-work.md](docs/scope-of-work.md).
