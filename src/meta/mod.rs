mod signature;
use axum::{body::Bytes, extract::{Query, State}, http::{HeaderMap, StatusCode}, response::{IntoResponse, Response}, Json};
use serde::Deserialize;
use serde_json::Value;
use sqlx::Row;
use crate::routes::AppState;
#[derive(Deserialize)]
pub struct VerifyQuery {
    #[serde(rename="hub.mode")] mode: Option<String>,
    #[serde(rename="hub.verify_token")] verify_token: Option<String>,
    #[serde(rename="hub.challenge")] challenge: Option<String>,
}
pub async fn verify(State(state): State<AppState>, Query(q): Query<VerifyQuery>) -> Response {
    if q.mode.as_deref()==Some("subscribe") && q.verify_token.as_deref()==Some(state.config.meta_verify_token.as_str()) {
        return (StatusCode::OK, q.challenge.unwrap_or_default()).into_response();
    }
    StatusCode::FORBIDDEN.into_response()
}
pub async fn receive(State(state): State<AppState>, headers: HeaderMap, body: Bytes)
 -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let fail = |code, msg: &str| (code, Json(serde_json::json!({"error":msg})));
    let Some(sig)=headers.get("x-hub-signature-256").and_then(|v|v.to_str().ok()) else { return Err(fail(StatusCode::UNAUTHORIZED,"missing signature")); };
    if !signature::verify(&state.config.meta_app_secret,&body,sig) { return Err(fail(StatusCode::UNAUTHORIZED,"invalid signature")); }
    let payload: Value=serde_json::from_slice(&body).map_err(|_|fail(StatusCode::BAD_REQUEST,"invalid JSON"))?;
    let mut saved=0usize;
    for entry in payload.get("entry").and_then(Value::as_array).into_iter().flatten() {
      for change in entry.get("changes").and_then(Value::as_array).into_iter().flatten() {
        if change.get("field").and_then(Value::as_str)!=Some("leadgen") { continue; }
        let v=&change["value"];
        let Some(lead_id)=v.get("leadgen_id").and_then(Value::as_str) else { return Err(fail(StatusCode::BAD_REQUEST,"missing leadgen_id")); };
        let form_id=v.get("form_id").and_then(Value::as_str);
        let campaign_id=v.get("campaign_id").and_then(Value::as_str);
        let url=format!("https://graph.facebook.com/{}/{}",state.config.meta_graph_api_version,lead_id);
        let lead: Value=reqwest::Client::new().get(url).query(&[
          ("access_token",state.config.meta_page_access_token.as_str()),
          ("fields","id,created_time,field_data,campaign_name,ad_name")
        ]).send().await.map_err(|_|fail(StatusCode::BAD_GATEWAY,"Meta API request failed"))?
          .error_for_status().map_err(|_|fail(StatusCode::BAD_GATEWAY,"Meta API returned an error"))?
          .json().await.map_err(|_|fail(StatusCode::BAD_GATEWAY,"invalid Meta API response"))?;
        let builder: Option<uuid::Uuid>=sqlx::query("SELECT builder_id FROM campaign_map WHERE platform='meta' AND ((form_id=$1 AND $1 IS NOT NULL) OR (campaign_id=$2 AND $2 IS NOT NULL)) ORDER BY (form_id=$1) DESC NULLS LAST LIMIT 1")
          .bind(form_id).bind(campaign_id).fetch_optional(&state.pool).await
          .map_err(|_|fail(StatusCode::INTERNAL_SERVER_ERROR,"campaign lookup failed"))?
          .map(|r|r.get("builder_id"));
        let field=|key:&str| -> Option<String> { lead.get("field_data")?.as_array()?.iter().find_map(|f| {
          if f.get("name")?.as_str()?==key { f.get("values")?.as_array()?.first()?.as_str().map(str::to_owned) } else {None}
        }).or_else(||lead.get(key).and_then(Value::as_str).map(str::to_owned)) };
        let name=field("full_name").or_else(||field("name"));
        let phone=field("phone_number").map(|p| { let d:String=p.chars().filter(char::is_ascii_digit).collect(); if p.trim().starts_with('+'){format!("+{d}")}else if d.len()==10{format!("+91{d}")}else{d} });
        let email=field("email"); let project=field("project_name"); let campaign=field("campaign_name"); let ad=field("ad_name");
        let inserted=sqlx::query("INSERT INTO leads(builder_id,platform,platform_lead_id,name,phone,email,project_name,campaign_name,ad_name,raw_payload) VALUES($1,'meta',$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(platform,platform_lead_id) DO NOTHING RETURNING id")
          .bind(builder).bind(lead_id).bind(name).bind(phone.as_deref()).bind(email).bind(project).bind(campaign).bind(ad).bind(&lead)
          .fetch_optional(&state.pool).await.map_err(|_|fail(StatusCode::INTERNAL_SERVER_ERROR,"lead insert failed"))?;
        if let (Some(row),Some(b),Some(p))=(&inserted,builder,phone) {
          let id:uuid::Uuid=row.get("id");
          let dup:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM leads WHERE builder_id=$1 AND phone=$2 AND id<>$3 AND created_at>=now()-interval '30 days')")
            .bind(b).bind(p).bind(id).fetch_one(&state.pool).await.map_err(|_|fail(StatusCode::INTERNAL_SERVER_ERROR,"duplicate check failed"))?;
          if dup { sqlx::query("UPDATE leads SET possible_duplicate=TRUE WHERE id=$1").bind(id).execute(&state.pool).await.map_err(|_|fail(StatusCode::INTERNAL_SERVER_ERROR,"duplicate flag failed"))?; }
          saved+=1;
        } else if inserted.is_some() { saved+=1; }
      }
    }
    Ok((StatusCode::OK,Json(serde_json::json!({"received":true,"saved":saved}))))
}
