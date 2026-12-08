#![no_std]
//! Aret · Escrow de retos patrocinados
//!
//! Un patrocinador (empresa, gimnasio, marca) deposita un premio en USDC
//! para un reto, por ejemplo "60 dias de racha de commits + 3 entrenos por
//! semana". Cuando el verificador de Aret confirma que un usuario cumplio el
//! hito, el contrato le paga el premio automaticamente y retiene una
//! comision para la plataforma. Si el reto vence con cupos sin usar, el
//! patrocinador recupera lo que sobra.
//!
//! Autor: Oswald Reid Villalobos

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env, String,
};

/// Comision maxima permitida: 10% (1000 puntos basicos).
const MAX_FEE_BPS: u32 = 1_000;
const BPS_DENOMINATOR: i128 = 10_000;

// Vida de los datos en el ledger (en ledgers, ~5 s cada uno).
const DAY_IN_LEDGERS: u32 = 17_280;
const BUMP_AMOUNT: u32 = 120 * DAY_IN_LEDGERS;
const BUMP_THRESHOLD: u32 = BUMP_AMOUNT - DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidFee = 3,
    InvalidPrize = 4,
    InvalidWinners = 5,
    InvalidDeadline = 6,
    ChallengeNotFound = 7,
    ChallengeExpired = 8,
    ChallengeFull = 9,
    AlreadyWinner = 10,
    NotExpired = 11,
    NothingToRefund = 12,
    SponsorCannotWin = 13,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    /// Puede cambiar el verificador y la comision.
    pub admin: Address,
    /// Backend de Aret que confirma que un hito se cumplio.
    pub verifier: Address,
    /// Cuenta que recibe la comision de la plataforma.
    pub treasury: Address,
    /// Comision en puntos basicos (250 = 2.5%).
    pub fee_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Challenge {
    pub id: u32,
    pub sponsor: Address,
    /// Token del premio (USDC en Stellar).
    pub token: Address,
    pub title: String,
    /// Premio bruto por ganador (antes de comision).
    pub prize: i128,
    pub max_winners: u32,
    pub winners: u32,
    /// Fecha limite (timestamp Unix en segundos).
    pub deadline: u64,
    /// Ya se devolvio el sobrante al patrocinador.
    pub refunded: bool,
}

/// Evento: se creo un reto.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ChallengeCreated {
    #[topic]
    pub challenge_id: u32,
    pub sponsor: Address,
    pub prize: i128,
    pub max_winners: u32,
    pub deadline: u64,
}

/// Evento: un usuario cumplio el reto y cobro.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ChallengeWon {
    #[topic]
    pub challenge_id: u32,
    #[topic]
    pub user: Address,
    pub payout: i128,
    pub fee: i128,
}

/// Evento: el patrocinador recupero los cupos sin usar.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ChallengeRefunded {
    #[topic]
    pub challenge_id: u32,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    NextId,
    Challenge(u32),
    Winner(u32, Address),
}

#[contract]
pub struct ChallengeEscrow;

#[contractimpl]
impl ChallengeEscrow {
    /// Configura el contrato una sola vez.
    pub fn initialize(env: Env, admin: Address, verifier: Address, treasury: Address, fee_bps: u32) {
        if env.storage().instance().has(&DataKey::Config) {
            panic_with_error!(&env, Error::AlreadyInitialized);
        }
        if fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::InvalidFee);
        }
        admin.require_auth();
        let config = Config { admin, verifier, treasury, fee_bps };
        env.storage().instance().set(&DataKey::Config, &config);
        env.storage().instance().set(&DataKey::NextId, &0u32);
        bump_instance(&env);
    }

    /// El patrocinador crea un reto y deposita prize * max_winners en el contrato.
    pub fn create_challenge(
        env: Env,
        sponsor: Address,
        token: Address,
        title: String,
        prize: i128,
        max_winners: u32,
        deadline: u64,
    ) -> u32 {
        sponsor.require_auth();
        let _ = read_config(&env);

        if prize <= 0 {
            panic_with_error!(&env, Error::InvalidPrize);
        }
        if max_winners == 0 {
            panic_with_error!(&env, Error::InvalidWinners);
        }
        if deadline <= env.ledger().timestamp() {
            panic_with_error!(&env, Error::InvalidDeadline);
        }

        let total = prize
            .checked_mul(max_winners as i128)
            .unwrap_or_else(|| panic_with_error!(&env, Error::InvalidPrize));

        token::Client::new(&env, &token).transfer(&sponsor, &env.current_contract_address(), &total);

        let id: u32 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));

        let challenge = Challenge {
            id,
            sponsor: sponsor.clone(),
            token,
            title,
            prize,
            max_winners,
            winners: 0,
            deadline,
            refunded: false,
        };
        save_challenge(&env, &challenge);
        bump_instance(&env);

        ChallengeCreated { challenge_id: id, sponsor, prize, max_winners, deadline }.publish(&env);
        id
    }

    /// El verificador confirma que `user` cumplio el reto: el contrato le paga
    /// el premio neto y envia la comision a la tesoreria.
    pub fn complete(env: Env, challenge_id: u32, user: Address) -> i128 {
        let config = read_config(&env);
        config.verifier.require_auth();

        let mut challenge = read_challenge(&env, challenge_id);
        if env.ledger().timestamp() > challenge.deadline {
            panic_with_error!(&env, Error::ChallengeExpired);
        }
        if challenge.winners >= challenge.max_winners {
            panic_with_error!(&env, Error::ChallengeFull);
        }
        if user == challenge.sponsor {
            panic_with_error!(&env, Error::SponsorCannotWin);
        }
        let winner_key = DataKey::Winner(challenge_id, user.clone());
        if env.storage().persistent().has(&winner_key) {
            panic_with_error!(&env, Error::AlreadyWinner);
        }

        let fee = challenge.prize * config.fee_bps as i128 / BPS_DENOMINATOR;
        let payout = challenge.prize - fee;

        let token_client = token::Client::new(&env, &challenge.token);
        let contract = env.current_contract_address();
        token_client.transfer(&contract, &user, &payout);
        if fee > 0 {
            token_client.transfer(&contract, &config.treasury, &fee);
        }

        challenge.winners += 1;
        save_challenge(&env, &challenge);
        env.storage().persistent().set(&winner_key, &true);
        env.storage()
            .persistent()
            .extend_ttl(&winner_key, BUMP_THRESHOLD, BUMP_AMOUNT);
        bump_instance(&env);

        ChallengeWon { challenge_id, user, payout, fee }.publish(&env);
        payout
    }

    /// Despues de la fecha limite, el patrocinador recupera los cupos sin usar.
    pub fn refund(env: Env, challenge_id: u32) -> i128 {
        let mut challenge = read_challenge(&env, challenge_id);
        challenge.sponsor.require_auth();

        if env.ledger().timestamp() <= challenge.deadline {
            panic_with_error!(&env, Error::NotExpired);
        }
        let remaining = challenge.prize * (challenge.max_winners - challenge.winners) as i128;
        if challenge.refunded || remaining == 0 {
            panic_with_error!(&env, Error::NothingToRefund);
        }

        token::Client::new(&env, &challenge.token).transfer(
            &env.current_contract_address(),
            &challenge.sponsor,
            &remaining,
        );
        challenge.refunded = true;
        save_challenge(&env, &challenge);
        bump_instance(&env);

        ChallengeRefunded { challenge_id, amount: remaining }.publish(&env);
        remaining
    }

    /// El admin cambia el verificador o la comision.
    pub fn update_config(env: Env, verifier: Address, treasury: Address, fee_bps: u32) {
        let mut config = read_config(&env);
        config.admin.require_auth();
        if fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::InvalidFee);
        }
        config.verifier = verifier;
        config.treasury = treasury;
        config.fee_bps = fee_bps;
        env.storage().instance().set(&DataKey::Config, &config);
        bump_instance(&env);
    }

    // ---------- Lecturas ----------

    pub fn get_challenge(env: Env, challenge_id: u32) -> Challenge {
        read_challenge(&env, challenge_id)
    }

    pub fn is_winner(env: Env, challenge_id: u32, user: Address) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Winner(challenge_id, user))
    }

    pub fn get_config(env: Env) -> Config {
        read_config(&env)
    }

    pub fn challenge_count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::NextId).unwrap_or(0)
    }
}

// ---------- Ayudantes ----------

fn read_config(env: &Env) -> Config {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

fn read_challenge(env: &Env, id: u32) -> Challenge {
    let key = DataKey::Challenge(id);
    let challenge: Challenge = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| panic_with_error!(env, Error::ChallengeNotFound));
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_AMOUNT);
    challenge
}

fn save_challenge(env: &Env, challenge: &Challenge) {
    let key = DataKey::Challenge(challenge.id);
    env.storage().persistent().set(&key, challenge);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_AMOUNT);
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(BUMP_THRESHOLD, BUMP_AMOUNT);
}

#[cfg(test)]
mod test;
