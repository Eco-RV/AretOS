# Scope of Work: Aret OS

**Proyecto:** Aret OS
**Autor:** Oswald Reid Villalobos
**Evento:** Pura Vida Hackathon (Stellar), entrega del 2026-12-08
**Repositorio:** https://github.com/Eco-RV/aret-os

## 1. Resumen

Aret OS es una app para desarrolladores y estudiantes de tecnología que también hacen deporte. Junta en una sola vista lo que hacen en la semana: la racha de commits en GitHub y los entrenos. Además conecta ese esfuerzo con retos patrocinados que pagan premios en Stellar.

Un patrocinador (una empresa, una comunidad o una universidad) deposita el premio en un contrato Soroban. Cuando un usuario cumple la meta, el verificador de Aret la confirma con datos de GitHub y el contrato le paga al instante, sin intermediarios ni pagos manuales.

## 2. Problema

- Quien programa y entrena no tiene un lugar donde ver las dos cosas juntas. GitHub muestra código, las apps de deporte muestran movimiento, y ninguna ayuda a sostener el balance.
- Las empresas y comunidades que quieren premiar la constancia de estudiantes y desarrolladores pagan a mano y sin transparencia: cuesta probar que el premio existe y que se pagó a quien correspondía.

## 3. Objetivos

1. Mostrar en una pantalla clara la semana del usuario: racha de commits, entrenos, balance código/movimiento y misión del día.
2. Permitir que un patrocinador cree un reto con premio y lo deposite en un contrato de escrow en Stellar, firmando con su propia wallet.
3. Pagar automáticamente al usuario que cumple la meta, con la confirmación de un verificador y comisión transparente para la plataforma.
4. Darle al usuario una tarjeta de su semana para compartir en redes.

## 4. Alcance del MVP (entregado)

| Módulo | Qué incluye | Estado |
|---|---|---|
| Contrato `challenge-escrow` (Soroban, Rust) | `initialize`, `create_challenge`, `complete`, `refund`, `update_config` y lecturas. 11 tests. Desplegado en testnet con comisión de 2.5% | Hecho |
| API del verificador (Rust, Axum) | Racha real de GitHub (GraphQL o calendario público), cobro protegido (racha mínima, un cobro por cuenta de GitHub) y firma de `complete` como verificador | Hecho |
| Web "Mi semana" (Next.js) | Estela de esfuerzo de 7 días, racha, balance, misión del día y actividad | Hecho |
| Registro de entrenos | Tipo, minutos y detalle; actualiza la misión y la estela al instante | Hecho (se guarda en el navegador) |
| Scripts | `scripts/crear-reto.cjs` crea retos de prueba sin wallet | Hecho |
| Retos | Listar desde el contrato, crear y depositar con Stellar Wallets Kit, cobrar a través del verificador | Hecho. Probado con el SDK y la API; falta probarlo con una wallet de navegador |
| Cuenta sin extensión (Cavos) | Entrar con Google o email crea una cuenta Stellar en testnet; el premio se cobra a esa dirección | Hecho. Probado: login, cuenta creada y premio del reto #1 cobrado |
| Tarjeta compartible | Imagen generada con la semana del usuario, descarga, compartir en X y enlace con vista previa | Hecho |

## 5. Fuera del alcance (siguientes etapas)

- Verificar entrenos con Strava, Garmin o Apple Health. En el MVP los entrenos son autodeclarados y el verificador solo comprueba GitHub.
- Login con GitHub y almacenamiento en base de datos (Supabase).
- Retos en USDC con trustline guiada. El MVP usa XLM de testnet por rapidez, y el contrato ya acepta cualquier token Stellar.
- Niveles, XP y rangos; colecciones, eventos y comunidades.
- Despliegue en mainnet, auditoría del contrato y verificador descentralizado (varios firmantes u oráculo).

## 6. Arquitectura

```
Navegador (Next.js)
  ├─ Mi semana, Retos, Tarjeta
  ├─ Stellar Wallets Kit ─ firma create_challenge (patrocinador)
  └─ fetch ─────────────► API del verificador (Rust, Axum)
                              ├─ GitHub (racha)
                              └─ Stellar CLI ─ firma complete (verificador)
                                          │
                                          ▼
                        Contrato challenge-escrow (Soroban, testnet)
                          deposita el premio, paga al ganador, cobra la comisión
```

## 7. Plan de trabajo (2026-12-08)

| Hora | Entregable |
|---|---|
| 10:00 | Repositorio público, contrato con 11 tests en verde |
| 10:15 | Stack decidido; contrato desplegado e inicializado en testnet; reto de prueba pagado |
| 10:20 | Pantalla "Mi semana" |
| 10:25 | Registro de entrenos y misión del día |
| 10:30 | API del verificador y retos de punta a punta |
| 10:40 | Tarjeta compartible |
| Antes de las 17:00 | Deploy (Vercel + Render), README, pitch y video del demo |

## 8. Criterios de aceptación

- Un usuario conecta su GitHub y ve su racha real.
- Registrar un entreno de 20 minutos o más completa la misión del día.
- Un patrocinador crea un reto desde la web y el premio aparece depositado en el contrato.
- El usuario cobra el premio desde la web y la transacción se ve en Stellar Expert.
- La tarjeta se genera y se puede compartir con vista previa.

## 9. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| El verificador es un único firmante | La llave vive solo en el servidor; el contrato limita qué puede hacer (no paga dos veces, ni fuera de plazo, ni sobre el cupo). Siguiente etapa: multisig u oráculo |
| Entrenos autodeclarados | Se dice abiertamente en el demo; la integración con Strava es la siguiente etapa |
| El plan gratuito de Render duerme la API | Despertarla antes del demo; la web muestra un mensaje claro y permite reintentar |
