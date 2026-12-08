mod escrow;
mod github;

use std::{
    collections::HashSet,
    sync::{Arc, Mutex},
};

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde::Deserialize;
use serde_json::json;
use tower_http::cors::CorsLayer;

struct AppState {
    http: reqwest::Client,
    escrow: escrow::Escrow,
    min_streak: u32,
    /// Un login de GitHub cobra una sola vez por reto (el contrato ya impide repetir dirección).
    claimed: Mutex<HashSet<(u32, String)>>,
}

struct ApiError(StatusCode, String);

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // En local lee el .env de la raíz del repo; en Render usa las variables del servicio.
    dotenvy::dotenv().ok();
    dotenvy::from_filename("../../.env").ok();
    tracing_subscriber::fmt::init();

    let state = Arc::new(AppState {
        http: reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).build()?,
        escrow: escrow::Escrow::from_env()?,
        min_streak: std::env::var("MIN_STREAK").ok().and_then(|v| v.parse().ok()).unwrap_or(7),
        claimed: Mutex::new(HashSet::new()),
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/github/{login}", get(github_activity))
        .route("/claim", post(claim))
        .layer(CorsLayer::permissive())
        .with_state(state);

    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await?;
    tracing::info!("aret-api escuchando en :{port}");
    axum::serve(listener, app).await?;
    Ok(())
}

async fn health(State(s): State<Arc<AppState>>) -> Json<serde_json::Value> {
    Json(json!({ "ok": true, "contract": s.escrow.contract_id, "min_streak": s.min_streak }))
}

async fn github_activity(State(s): State<Arc<AppState>>, Path(login): Path<String>) -> Result<Json<github::Activity>, ApiError> {
    github::activity(&s.http, &login)
        .await
        .map(Json)
        .map_err(|e| ApiError(StatusCode::BAD_GATEWAY, e.to_string()))
}

#[derive(Deserialize)]
struct ClaimRequest {
    challenge_id: u32,
    user: String,
    github: String,
}

/// El verificador revisa el hito con datos de GitHub y, si se cumple, firma `complete` en el contrato.
async fn claim(State(s): State<Arc<AppState>>, Json(req): Json<ClaimRequest>) -> Result<Json<serde_json::Value>, ApiError> {
    if !escrow::valid_address(&req.user) {
        return Err(ApiError(StatusCode::BAD_REQUEST, "Dirección de Stellar inválida.".into()));
    }
    let activity = github::activity(&s.http, &req.github)
        .await
        .map_err(|e| ApiError(StatusCode::BAD_GATEWAY, e.to_string()))?;

    if activity.streak < s.min_streak {
        return Err(ApiError(
            StatusCode::UNPROCESSABLE_ENTITY,
            format!(
                "Tu racha es de {} {}; el reto pide {} seguidos.",
                activity.streak,
                if activity.streak == 1 { "día" } else { "días" },
                s.min_streak
            ),
        ));
    }

    let key = (req.challenge_id, activity.login.to_lowercase());
    if !s.claimed.lock().unwrap().insert(key.clone()) {
        return Err(ApiError(StatusCode::CONFLICT, "Esta cuenta de GitHub ya cobró este reto.".into()));
    }

    let payout = match s.escrow.complete(req.challenge_id, &req.user).await {
        Ok(p) => p,
        Err(e) => {
            s.claimed.lock().unwrap().remove(&key);
            return Err(ApiError(StatusCode::CONFLICT, e.to_string()));
        }
    };

    Ok(Json(json!({ "verified": { "github": activity.login, "streak": activity.streak }, "payout": payout })))
}
