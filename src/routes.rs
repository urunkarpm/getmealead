use axum::{http::StatusCode, Json};
use serde_json::{json, Value};
use sqlx::PgPool;
use crate::config::Config;
#[derive(Clone)]
pub struct AppState { pub pool: PgPool, pub config: Config }
pub async fn health() -> (StatusCode, Json<Value>) { (StatusCode::OK, Json(json!({"status":"ok"}))) }
