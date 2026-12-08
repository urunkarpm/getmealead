mod config;
mod meta;
mod routes;
use axum::{routing::get, Router};
use sqlx::postgres::PgPoolOptions;
use std::net::SocketAddr;
use tower_http::trace::TraceLayer;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt().with_env_filter(tracing_subscriber::EnvFilter::from_default_env()).init();
    let config = config::Config::from_env()?;
    let pool = PgPoolOptions::new().max_connections(10).connect(&config.database_url).await?;
    let host: std::net::IpAddr = std::env::var("HOST").unwrap_or_else(|_| "127.0.0.1".into()).parse()?;
    let port: u16 = std::env::var("PORT").ok().and_then(|v| v.parse().ok()).unwrap_or(8080);
    let state = routes::AppState { pool, config };
    let app = Router::new().route("/health", get(routes::health))
        .route("/api/webhooks/meta", get(meta::verify).post(meta::receive))
        .with_state(state).layer(TraceLayer::new_for_http());
    let address = SocketAddr::from((host, port));
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "GetMeALead API listening");
    axum::serve(listener, app).await?;
    Ok(())
}
