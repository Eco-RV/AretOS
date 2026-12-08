//! Racha de commits desde GitHub.
//! Con `GITHUB_TOKEN` usa la API GraphQL (contributionCalendar); sin token lee el calendario público del perfil.

use std::collections::{BTreeMap, HashMap};

use anyhow::{Context, bail};
use chrono::{Duration, NaiveDate, Utc};
use regex::Regex;
use serde::Serialize;
use serde_json::json;

#[derive(Serialize)]
pub struct DayCount {
    pub date: String,
    pub count: u32,
}

#[derive(Serialize)]
pub struct Activity {
    pub login: String,
    pub source: &'static str,
    pub streak: u32,
    pub best_streak: u32,
    pub last_7_days: Vec<DayCount>,
    pub total_year: u32,
}

pub fn valid_login(login: &str) -> bool {
    !login.is_empty()
        && login.len() <= 39
        && login.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        && !login.starts_with('-')
}

pub async fn activity(http: &reqwest::Client, login: &str) -> anyhow::Result<Activity> {
    if !valid_login(login) {
        bail!("usuario de GitHub inválido");
    }
    let (days, source) = match std::env::var("GITHUB_TOKEN").ok().filter(|t| !t.is_empty()) {
        Some(token) => match graphql(http, login, &token).await {
            Ok(days) => (days, "graphql"),
            Err(e) => {
                tracing::warn!("GraphQL falló, uso el calendario público: {e}");
                (public_calendar(http, login).await?, "public")
            }
        },
        None => (public_calendar(http, login).await?, "public"),
    };
    Ok(summarize(login, days, source))
}

async fn graphql(http: &reqwest::Client, login: &str, token: &str) -> anyhow::Result<BTreeMap<NaiveDate, u32>> {
    let query = "query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}";
    let res: serde_json::Value = http
        .post("https://api.github.com/graphql")
        .bearer_auth(token)
        .header("User-Agent", "aret-api")
        .json(&json!({ "query": query, "variables": { "login": login } }))
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    let weeks = res
        .pointer("/data/user/contributionsCollection/contributionCalendar/weeks")
        .and_then(|w| w.as_array())
        .context("GitHub no devolvió el calendario (¿existe el usuario?)")?;
    let mut days = BTreeMap::new();
    for week in weeks {
        for d in week["contributionDays"].as_array().into_iter().flatten() {
            if let (Some(date), Some(count)) = (d["date"].as_str(), d["contributionCount"].as_u64()) {
                if let Ok(date) = NaiveDate::parse_from_str(date, "%Y-%m-%d") {
                    days.insert(date, count as u32);
                }
            }
        }
    }
    Ok(days)
}

async fn public_calendar(http: &reqwest::Client, login: &str) -> anyhow::Result<BTreeMap<NaiveDate, u32>> {
    let html = http
        .get(format!("https://github.com/users/{login}/contributions"))
        .header("User-Agent", "aret-api")
        .send()
        .await?
        .error_for_status()
        .context("no se encontró el perfil de GitHub")?
        .text()
        .await?;

    let td = Regex::new(r#"<td[^>]*ContributionCalendar-day[^>]*>"#).unwrap();
    let attr = |tag: &str, name: &str| -> Option<String> {
        Regex::new(&format!(r#"{name}="([^"]*)""#)).unwrap().captures(tag).map(|c| c[1].to_string())
    };
    let tip = Regex::new(r#"<tool-tip[^>]*for="([^"]+)"[^>]*>\s*([^<]*)</tool-tip>"#).unwrap();
    let counts: HashMap<String, u32> = tip
        .captures_iter(&html)
        .map(|c| {
            let n = c[2].split_whitespace().next().and_then(|w| w.parse().ok()).unwrap_or(0);
            (c[1].to_string(), n)
        })
        .collect();

    let mut days = BTreeMap::new();
    for m in td.find_iter(&html) {
        let tag = m.as_str();
        let (Some(date), Some(level)) = (attr(tag, "data-date"), attr(tag, "data-level")) else { continue };
        let Ok(date) = NaiveDate::parse_from_str(&date, "%Y-%m-%d") else { continue };
        let level: u32 = level.parse().unwrap_or(0);
        let count = attr(tag, "id").and_then(|id| counts.get(&id).copied()).unwrap_or(level);
        days.insert(date, if level == 0 { 0 } else { count.max(1) });
    }
    if days.is_empty() {
        bail!("no se pudo leer el calendario público de GitHub");
    }
    Ok(days)
}

fn summarize(login: &str, days: BTreeMap<NaiveDate, u32>, source: &'static str) -> Activity {
    let today = days.keys().next_back().copied().unwrap_or_else(|| Utc::now().date_naive());
    let count = |d: NaiveDate| days.get(&d).copied().unwrap_or(0);

    // La racha sigue viva si hoy todavía no hay commits pero ayer sí.
    let mut cursor = if count(today) > 0 { today } else { today - Duration::days(1) };
    let mut streak = 0;
    while count(cursor) > 0 {
        streak += 1;
        cursor -= Duration::days(1);
    }

    let (mut best, mut run) = (0, 0);
    for (_, &c) in &days {
        run = if c > 0 { run + 1 } else { 0 };
        best = best.max(run);
    }

    let last_7_days = (0..7)
        .rev()
        .map(|i| {
            let d = today - Duration::days(i);
            DayCount { date: d.format("%Y-%m-%d").to_string(), count: count(d) }
        })
        .collect();

    Activity {
        login: login.to_string(),
        source,
        streak,
        best_streak: best.max(streak),
        last_7_days,
        total_year: days.values().sum(),
    }
}
