# GetMeALead

Rust-first lead intake and builder lead-management platform.

## Phase 1 — Meta lead intake
Axum + Tokio HTTP service, SQLx/PostgreSQL, Meta webhook challenge verification, HMAC-SHA256 request validation, Graph API lead retrieval, campaign/form routing, idempotent inserts, and 30-day repeat-phone flagging. Unmapped leads remain unassigned for administrator review.

## Run locally
1. Apply `migrations/0001_initial.sql` to PostgreSQL.
2. Copy `.env.example` to `.env` and configure database and Meta credentials.
3. Run `cargo test`, then `cargo run`.

Configure Meta callback as `/api/webhooks/meta`, subscribe the Page to `leadgen`, and use `META_VERIFY_TOKEN`. Never commit real credentials. The Leptos dashboard is planned for Phase 2.
