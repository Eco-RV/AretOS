#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env, String,
};

const PRIZE: i128 = 100_0000000; // 100 USDC (7 decimales)
const FEE_BPS: u32 = 250; // 2.5%

struct Setup<'a> {
    env: Env,
    client: ChallengeEscrowClient<'a>,
    usdc: TokenClient<'a>,
    sponsor: Address,
    treasury: Address,
}

fn setup() -> Setup<'static> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let admin = Address::generate(&env);
    let verifier = Address::generate(&env);
    let treasury = Address::generate(&env);
    let sponsor = Address::generate(&env);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let usdc = TokenClient::new(&env, &sac.address());
    StellarAssetClient::new(&env, &sac.address()).mint(&sponsor, &(PRIZE * 10));

    let contract_id = env.register(ChallengeEscrow, ());
    let client = ChallengeEscrowClient::new(&env, &contract_id);
    client.initialize(&admin, &verifier, &treasury, &FEE_BPS);

    Setup { env, client, usdc, sponsor, treasury }
}

fn create(s: &Setup, winners: u32) -> u32 {
    s.client.create_challenge(
        &s.sponsor,
        &s.usdc.address,
        &String::from_str(&s.env, "60 dias de commits + 3 entrenos por semana"),
        &PRIZE,
        &winners,
        &5_000,
    )
}

#[test]
fn crea_reto_y_deposita_premio() {
    let s = setup();
    let id = create(&s, 3);
    assert_eq!(id, 0);
    assert_eq!(s.usdc.balance(&s.client.address), PRIZE * 3);
    assert_eq!(s.usdc.balance(&s.sponsor), PRIZE * 7);
    assert_eq!(s.client.challenge_count(), 1);
}

#[test]
fn paga_al_ganador_y_cobra_comision() {
    let s = setup();
    let id = create(&s, 2);
    let user = Address::generate(&s.env);

    let payout = s.client.complete(&id, &user);
    let fee = PRIZE * FEE_BPS as i128 / 10_000;

    assert_eq!(payout, PRIZE - fee);
    assert_eq!(s.usdc.balance(&user), PRIZE - fee);
    assert_eq!(s.usdc.balance(&s.treasury), fee);
    assert!(s.client.is_winner(&id, &user));
    assert_eq!(s.client.get_challenge(&id).winners, 1);
}

#[test]
#[should_panic(expected = "Error(Contract, #10)")]
fn no_paga_dos_veces_al_mismo_usuario() {
    let s = setup();
    let id = create(&s, 2);
    let user = Address::generate(&s.env);
    s.client.complete(&id, &user);
    s.client.complete(&id, &user);
}

#[test]
#[should_panic(expected = "Error(Contract, #9)")]
fn respeta_cupo_de_ganadores() {
    let s = setup();
    let id = create(&s, 1);
    s.client.complete(&id, &Address::generate(&s.env));
    s.client.complete(&id, &Address::generate(&s.env));
}

#[test]
#[should_panic(expected = "Error(Contract, #8)")]
fn no_paga_despues_de_la_fecha_limite() {
    let s = setup();
    let id = create(&s, 1);
    s.env.ledger().set_timestamp(6_000);
    s.client.complete(&id, &Address::generate(&s.env));
}

#[test]
fn devuelve_cupos_sin_usar_al_patrocinador() {
    let s = setup();
    let id = create(&s, 3);
    s.client.complete(&id, &Address::generate(&s.env));

    s.env.ledger().set_timestamp(6_000);
    let refunded = s.client.refund(&id);

    assert_eq!(refunded, PRIZE * 2);
    assert_eq!(s.usdc.balance(&s.sponsor), PRIZE * 9);
    assert_eq!(s.usdc.balance(&s.client.address), 0);
    assert!(s.client.get_challenge(&id).refunded);
}

#[test]
#[should_panic(expected = "Error(Contract, #11)")]
fn no_devuelve_antes_de_vencer() {
    let s = setup();
    let id = create(&s, 1);
    s.client.refund(&id);
}

#[test]
#[should_panic(expected = "Error(Contract, #12)")]
fn no_devuelve_dos_veces() {
    let s = setup();
    let id = create(&s, 2);
    s.env.ledger().set_timestamp(6_000);
    s.client.refund(&id);
    s.client.refund(&id);
}

#[test]
#[should_panic(expected = "Error(Contract, #13)")]
fn el_patrocinador_no_puede_ganar_su_propio_reto() {
    let s = setup();
    let id = create(&s, 1);
    s.client.complete(&id, &s.sponsor);
}

#[test]
#[should_panic(expected = "Error(Contract, #3)")]
fn rechaza_comision_mayor_al_10_por_ciento() {
    let env = Env::default();
    env.mock_all_auths();
    let id = env.register(ChallengeEscrow, ());
    let client = ChallengeEscrowClient::new(&env, &id);
    let a = Address::generate(&env);
    client.initialize(&a, &a, &a, &1_001);
}

#[test]
#[should_panic]
fn solo_el_verificador_confirma_hitos() {
    let s = setup();
    let id = create(&s, 1);
    // Quitamos la autorizacion simulada: sin firma del verificador, falla.
    s.env.set_auths(&[]);
    s.client.complete(&id, &Address::generate(&s.env));
}
