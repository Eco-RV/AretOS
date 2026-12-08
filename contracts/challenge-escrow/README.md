# Aret · Escrow de retos patrocinados

Contrato Soroban que guarda el premio de un reto y lo paga solo cuando el verificador de Aret confirma que el usuario cumplió el hito.

Autor: Oswald Reid Villalobos

## Cómo funciona

1. **`create_challenge`**: el patrocinador deposita `premio × cupos` en el contrato.
2. **`complete`**: el verificador de Aret confirma el hito; el usuario recibe el premio menos la comisión y la comisión va a la tesorería.
3. **`refund`**: después de la fecha límite, el patrocinador recupera los cupos sin usar.

Reglas que el contrato hace cumplir:

- Solo el verificador puede confirmar hitos.
- Cada usuario cobra una sola vez por reto.
- No se paga después de la fecha límite ni por encima del cupo.
- El patrocinador no puede ganar su propio reto.
- La comisión máxima es 10% (`fee_bps` ≤ 1000).

## Funciones

| Función | Quién firma | Qué hace |
| --- | --- | --- |
| `initialize(admin, verifier, treasury, fee_bps)` | admin | Configura el contrato una vez |
| `create_challenge(sponsor, token, title, prize, max_winners, deadline)` | sponsor | Crea el reto y deposita el premio; devuelve el id |
| `complete(challenge_id, user)` | verifier | Paga al ganador; devuelve el monto neto |
| `refund(challenge_id)` | sponsor | Devuelve los cupos sin usar tras vencer |
| `update_config(verifier, treasury, fee_bps)` | admin | Cambia verificador, tesorería o comisión |
| `get_challenge`, `is_winner`, `get_config`, `challenge_count` | nadie | Lecturas |

`deadline` es un timestamp Unix en segundos. Los montos usan 7 decimales: 100 USDC = `1000000000`.

## Tests

```bash
cargo test
```

11 tests: creación y depósito, pago con comisión, doble cobro, cupo lleno, reto vencido, devolución, devolución antes de tiempo, doble devolución, patrocinador ganador, comisión inválida y verificador no autorizado.

## Desplegar en testnet

Requiere [Stellar CLI](https://developers.stellar.org/docs/tools/cli) y el target `wasm32v1-none` (`rustup target add wasm32v1-none`).

```bash
# 1. Compilar
stellar contract build

# 2. Crear y fondear cuentas de prueba
stellar keys generate aret-admin --network testnet --fund
stellar keys generate aret-verifier --network testnet --fund
stellar keys generate sponsor --network testnet --fund
stellar keys generate usuario --network testnet --fund

# 3. Desplegar
stellar contract deploy \
  --wasm target/wasm32v1-none/release/challenge_escrow.wasm \
  --source aret-admin --network testnet --alias challenge_escrow

# 4. Inicializar (comisión 2.5%)
stellar contract invoke --id challenge_escrow --source aret-admin --network testnet -- \
  initialize \
  --admin $(stellar keys address aret-admin) \
  --verifier $(stellar keys address aret-verifier) \
  --treasury $(stellar keys address aret-admin) \
  --fee_bps 250
```

### Probar un reto con XLM (lo más rápido para el demo)

```bash
XLM=$(stellar contract id asset --asset native --network testnet)

# Fecha límite: dentro de 7 días
DEADLINE=$(( $(date +%s) + 7*24*3600 ))

# El patrocinador crea un reto de 100 XLM para 2 ganadores
stellar contract invoke --id challenge_escrow --source sponsor --network testnet -- \
  create_challenge \
  --sponsor $(stellar keys address sponsor) \
  --token $XLM \
  --title "60 dias de commits + 3 entrenos por semana" \
  --prize 1000000000 \
  --max_winners 2 \
  --deadline $DEADLINE

# El verificador confirma que el usuario cumplió: el contrato le paga
stellar contract invoke --id challenge_escrow --source aret-verifier --network testnet -- \
  complete --challenge_id 0 --user $(stellar keys address usuario)

# Ver el estado del reto
stellar contract invoke --id challenge_escrow --network testnet -- \
  get_challenge --challenge_id 0
```

Para usar USDC de testnet, cambiá `--token` por el contrato del asset USDC de testnet; el usuario y el patrocinador necesitan trustline y saldo de USDC.
