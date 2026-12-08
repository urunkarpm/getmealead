use std::env;
#[derive(Clone)]
pub struct Config {
    pub database_url: String, pub meta_app_secret: String, pub meta_verify_token: String,
    pub meta_page_access_token: String, pub meta_graph_api_version: String,
}
impl Config {
    pub fn from_env() -> Result<Self, env::VarError> {
        Ok(Self {
            database_url: env::var("DATABASE_URL")?,
            meta_app_secret: env::var("META_APP_SECRET")?,
            meta_verify_token: env::var("META_VERIFY_TOKEN")?,
            meta_page_access_token: env::var("META_PAGE_ACCESS_TOKEN")?,
            meta_graph_api_version: env::var("META_GRAPH_API_VERSION").unwrap_or_else(|_| "v22.0".into()),
        })
    }
}
