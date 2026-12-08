# Deploy

## En línea

| Servicio | URL |
|---|---|
| Web (Vercel) | https://aret-os.vercel.app |
| API (Render) | https://aret-api.onrender.com |

Render en plan gratis se duerme sin tráfico: abrí `/health` un minuto antes de la demo.

## Contrato `challenge-escrow` (Stellar testnet)

| Dato | Valor |
|---|---|
| Contract ID | `CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH` |
| Explorador | https://stellar.expert/explorer/testnet/contract/CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH |
| Red | Testnet (`Test SDF Network ; September 2015`) |
| RPC | `https://soroban-testnet.stellar.org` |
| Comisión | 2.5% (`fee_bps = 250`) |
| Admin y tesorería | `GATMKT4BQ6ZABDJOD7ULBBHGRGLNJ4CUSGQMYMO43ORASS6IUMZRCE2S` |
| Verificador | `GB76OZD73VC3Z4S27GBAIW47B533FUASVLUKPSUXO5MJ3FMJZ6HBGF76` |
| XLM (SAC) | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

Desplegado e inicializado el 2026-12-08 con Stellar CLI 30.0.1 (soroban-sdk 30).

- Transacción de `initialize`: https://stellar.expert/explorer/testnet/tx/cda302457206bd9bf9e8e8ef8f1267de73317473b4ec8a3000d17d8d8dcb922c

## Prueba de punta a punta con XLM

1. **Crear el reto.** El patrocinador crea el reto 0, "60 dias de commits + 3 entrenos por semana", con premio de 100 XLM y 2 cupos. Deposita 200 XLM en el contrato.
   https://stellar.expert/explorer/testnet/tx/f6018976f610e26c704dc174fccb606387c28d6241f379bd2c730b944c965732
2. **Pagar al ganador.** El verificador ejecuta `complete`. El usuario recibe 97.5 XLM netos (`975000000` stroops) y la tesorería, 2.5 XLM de comisión.
   https://stellar.expert/explorer/testnet/tx/97394e70c7440f2075ac4de0bbe155a5af0363553fe076dd6df7e8a593347afe
3. **Comprobar el estado.** `get_challenge(0)` devuelve `winners: 1` e `is_winner(0, usuario)` devuelve `true`.

## Retos abiertos para el demo

- Reto #1, "Mantené tu racha de commits activa esta semana": 50 XLM por persona, 5 cupos, 7 días. Lo creó la cuenta `sponsor` con `scripts/crear-reto.cjs` (tx `6997d24ae93a9d932e2df95510e54601f4694adc1d87c8102605e9415f1ad3d7`).

- Reto #2, "Prueba del verificador en Docker": 10 XLM, 1 cupo. Se cobró desde la imagen Docker de la API con solo las variables de `render.yaml` ([tx](https://stellar.expert/explorer/testnet/tx/61346e09590e707593ae713bfbe2bb4179d13ec23da2c167446ee0c6d63da3a1)). Ya está lleno.

## Secretos

Las llaves de las cuentas de prueba y el ID del contrato están en `.env`, en la raíz del repo. Ese archivo no se sube. Las identidades del CLI viven en `.stellar/`, también fuera del repo.
