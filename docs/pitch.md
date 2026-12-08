# Pitch de 3 minutos: Aret OS

Guion para el video y la presentación en vivo. Tiempos aproximados; en total, unas 420 palabras habladas.

## 0:00–0:25 · El problema

> Soy Oswald, desarrollador y estudiante de Ingeniería en Sistemas. Como muchos de ustedes, vivo entre dos rachas: la de commits y la del gimnasio. GitHub ve una, la app del reloj ve la otra, y ninguna me ayuda a sostener las dos.
>
> Del otro lado hay empresas y comunidades que quieren premiar la constancia de estudiantes y devs, pero lo hacen a mano: sin transparencia y sin forma de probar quién cumplió.

## 0:25–0:40 · La solución

> **Aret** junta tu esfuerzo de la semana, código y movimiento, y lo conecta con retos patrocinados que pagan en Stellar. El premio vive en un contrato y se paga solo cuando cumplís.

## 0:40–2:20 · Demo

**1. Conectar GitHub** (pantalla "Mi semana")
> Escribo mi usuario de GitHub. Aret lee mi calendario real de contribuciones, a través de un verificador escrito en Rust, y calcula la racha. Esta línea es mi semana: código más movimiento, día por día.

**2. Registrar un entreno**
> Hoy corrí 5 km. Lo registro… y la misión del día se completa: un commit y 20 minutos de movimiento. El balance código/movimiento se actualiza al instante.

**3. Un patrocinador crea un reto** (pantalla "Retos")
> Ahora soy el patrocinador. Conecto mi wallet con Stellar Wallets Kit, defino la meta, el premio y los cupos, y firmo. El premio queda depositado en el contrato de escrow en Soroban; acá está la transacción en Stellar Expert.

**4. El verificador confirma y el contrato paga**

*Ojo:* una wallet no puede cobrar su propio reto, porque el botón no aparece y el contrato lo rechaza. Antes de este paso, tocá Desconectar, cambiá de cuenta en la wallet y volvé a conectar. También podés cobrar un reto creado con `scripts/crear-reto.cjs`. Cada dirección y cada cuenta de GitHub cobran una sola vez por reto: para el demo en vivo usá un reto que no hayas cobrado en los ensayos.

> Vuelvo como usuario y toco "Cobrar premio". El verificador revisa mi racha en GitHub y firma `complete`. El contrato me transfiere el premio menos 2.5% de comisión, que va a la tesorería de Aret. Todo on-chain: no puedo cobrar dos veces, ni fuera de plazo, ni por encima del cupo.

**5. Tarjeta para compartir** (pantalla "Tarjeta")
> Y para cerrar la semana, mi tarjeta: lista para X, con vista previa en el enlace.

## 2:20–2:45 · Por qué Stellar

> Stellar nos da pagos casi instantáneos y de costo mínimo, perfectos para premios pequeños y frecuentes. Soroban nos deja poner las reglas del reto en un contrato que nadie puede saltarse, y USDC en Stellar hace que el premio tenga valor real desde el día uno.

## 2:45–3:00 · Qué sigue y cierre

> Lo que viene: verificar entrenos con Strava, retos en USDC y un verificador con varios firmantes. El modelo de negocio es una comisión por cada premio pagado.
>
> Aret: tu excelencia, verificada en Stellar. Gracias.

## Datos para tener a mano

- Contrato en testnet: `CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH`
- 11 tests del contrato en verde (`cargo test`)
- Comisión: 2.5% (`fee_bps = 250`)
- Si preguntan por los entrenos: en el MVP son autodeclarados. El verificador solo comprueba GitHub, y Strava es el siguiente paso.

## Checklist antes de presentar

- [ ] Despertar la API de Render (abrir `/health`) 2 minutos antes.
- [ ] Wallet del patrocinador en testnet, con saldo.
- [ ] Wallet del usuario conectada y distinta de la del patrocinador.
- [ ] Borrar el almacenamiento local del navegador para arrancar el demo limpio.
- [ ] Crear un reto nuevo para el demo (`node scripts/crear-reto.cjs . "Mantené tu racha de commits activa" 50 5 7`) si los anteriores ya los cobraste en los ensayos.
- [ ] En la wallet, Freighter aparece como "Varial".
