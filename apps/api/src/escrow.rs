//! Firma `complete` como verificador del contrato de escrow.
//! v1: usa Stellar CLI, que simula, firma, envía y espera la transacción.
//! La llave del verificador llega por variable de entorno y nunca sale del servidor.

use anyhow::{Context, bail};
use regex::Regex;
use serde::Serialize;
use tokio::process::Command;

pub struct Escrow {
    pub contract_id: String,
    pub rpc_url: String,
    pub passphrase: String,
    verifier_secret: String,
    stellar_bin: String,
}

#[derive(Serialize)]
pub struct Payout {
    pub challenge_id: u32,
    pub user: String,
    pub payout: String,
    pub tx_hash: Option<String>,
    pub explorer: Option<String>,
}

pub fn valid_address(a: &str) -> bool {
    a.len() == 56 && a.starts_with('G') && a.chars().all(|c| c.is_ascii_uppercase() || ('2'..='7').contains(&c))
}

impl Escrow {
    pub fn from_env() -> anyhow::Result<Self> {
        let var = |k: &str| std::env::var(k).with_context(|| format!("falta la variable {k}"));
        Ok(Self {
            contract_id: var("CHALLENGE_ESCROW_ID")?,
            rpc_url: std::env::var("STELLAR_RPC_URL").unwrap_or_else(|_| "https://soroban-testnet.stellar.org".into()),
            passphrase: std::env::var("STELLAR_NETWORK_PASSPHRASE")
                .unwrap_or_else(|_| "Test SDF Network ; September 2015".into()),
            verifier_secret: var("ARET_VERIFIER_SECRET")?,
            stellar_bin: std::env::var("STELLAR_BIN").unwrap_or_else(|_| "stellar".into()),
        })
    }

    pub async fn complete(&self, challenge_id: u32, user: &str) -> anyhow::Result<Payout> {
        if !valid_address(user) {
            bail!("dirección de Stellar inválida");
        }
        let out = Command::new(&self.stellar_bin)
            .args(["contract", "invoke", "--id", &self.contract_id, "--send", "yes", "--", "complete"])
            .args(["--challenge_id", &challenge_id.to_string(), "--user", user])
            .env("STELLAR_ACCOUNT", &self.verifier_secret)
            .env("STELLAR_RPC_URL", &self.rpc_url)
            .env("STELLAR_NETWORK_PASSPHRASE", &self.passphrase)
            .env("STELLAR_NO_UPDATE_CHECK", "1")
            .kill_on_drop(true)
            .output()
            .await
            .context("no se pudo ejecutar Stellar CLI")?;

        let stdout = String::from_utf8_lossy(&out.stdout);
        let stderr = String::from_utf8_lossy(&out.stderr);
        if !out.status.success() {
            bail!(contract_error(&stderr));
        }

        let tx_hash = Regex::new(r"tx/([0-9a-f]{64})").unwrap().captures(&stderr).map(|c| c[1].to_string());
        Ok(Payout {
            challenge_id,
            user: user.to_string(),
            payout: stdout.trim().trim_matches('"').to_string(),
            explorer: tx_hash.as_ref().map(|h| format!("https://stellar.expert/explorer/testnet/tx/{h}")),
            tx_hash,
        })
    }
}

/// Traduce los errores del contrato (`Error(Contract, #N)`) a un mensaje claro.
fn contract_error(stderr: &str) -> String {
    let code = Regex::new(r"Error\(Contract, #(\d+)\)")
        .unwrap()
        .captures(stderr)
        .and_then(|c| c[1].parse::<u32>().ok());
    match code {
        Some(7) => "El reto no existe.".into(),
        Some(8) => "El reto ya venció.".into(),
        Some(9) => "El reto ya no tiene cupos.".into(),
        Some(10) => "Ya cobraste este reto.".into(),
        Some(13) => "El patrocinador no puede ganar su propio reto.".into(),
        Some(n) => format!("El contrato rechazó el pago (error {n})."),
        None => {
            tracing::error!("stellar cli: {stderr}");
            "No se pudo enviar la transacción a Stellar.".into()
        }
    }
}
