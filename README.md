# GetMeALead

A multi-builder lead intake platform. Phase 1 implements Meta Lead Ads intake; the authenticated dashboard and additional ad platforms are intentionally deferred to later approved phases.

## Stack

- Next.js App Router and TypeScript
- Supabase PostgreSQL with Row Level Security
- Tailwind CSS
- Vitest

## Local setup

1. Install Node.js 20.9+ and dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the project values.
3. Apply `supabase/migrations/202612080001_initial_schema.sql` to the Supabase project (Supabase CLI: `supabase db push`, after linking the project).
4. Run tests with `npm test`.
5. Start the app with `npm run dev`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used for webhook writes; never expose it to the browser |
| `META_VERIFY_TOKEN` | Random verification token entered in Meta's webhook configuration |
| `META_APP_SECRET` | Meta app secret used to validate `X-Hub-Signature-256` |
| `META_PAGE_ACCESS_TOKEN` | Page access token used to fetch submitted lead details |
| `META_GRAPH_API_VERSION` | Graph API version, defaults to `v22.0` |
| `DEFAULT_PHONE_COUNTRY` | ISO country code for local phone numbers, defaults to `IN` |

## Meta webhook setup

1. Deploy the application and set all environment variables in Vercel.
2. In the Meta App dashboard, configure the Page webhook callback URL as `https://YOUR_DOMAIN/api/webhooks/meta`.
3. Use the same value as `META_VERIFY_TOKEN` in Meta's verification form and subscribe to the Page `leadgen` field.
4. Ensure the Page access token has permission to retrieve leads for the Page and the app has the required Lead Ads access.
5. Add campaign routing rows to `public.campaign_map`. Each row must match the Meta campaign ID and form ID and point to the intended builder.

## Intake behavior

- GET performs the Meta webhook challenge handshake.
- POST validates the HMAC SHA-256 signature against the exact raw body before parsing.
- Each leadgen event is expanded through the Graph API using the Page access token.
- Contact fields are normalized; valid phone numbers are stored in E.164 format.
- A missing campaign mapping stores the lead with `builder_id = null` and `needs_assignment = true`.
- A same-builder, same-phone lead in the preceding 30 days is marked `possible_duplicate` and linked through `duplicate_of_id`.
- A unique constraint on `(platform, platform_lead_id)` makes webhook retries idempotent.

## Security notes

- The service-role Supabase client is server-only and used exclusively by the webhook path.
- Dashboard access must use authenticated Supabase clients so the RLS policies apply.
- Builder lead reads are scoped to their own `builder_id`; admins can read all leads.
- The database stores the Graph API lead response in `raw_payload` to support traceability, as requested. Do not log this payload or expose it to builder-facing pages.
- Keep all credentials in Vercel environment variables or local `.env.local`; never commit real values.

## Phase 1 files

- `supabase/migrations/202612080001_initial_schema.sql` — creates the core tables, indexes, helper functions, grants, and tenant-aware RLS policies.
- `src/app/api/webhooks/meta/route.ts` — handles Meta verification and signed leadgen event processing.
- `src/lib/meta/signature.ts` — verifies Meta's HMAC SHA-256 request signature.
- `src/lib/meta/graph.ts` — fetches lead fields and optional ad/campaign metadata from Graph API.
- `src/lib/leads/normalize.ts` — maps Meta form fields to normalized contact fields and E.164 phone numbers.
- `src/lib/leads/ingest.ts` — maps campaigns to builders, detects likely repeat leads, and inserts idempotently.
- `src/lib/supabase/admin.ts` — creates the server-only Supabase service-role client.
- `src/lib/env.ts` — validates required server environment variables.
- `src/**/*.test.ts` — tests signature validation, field normalization, and the duplicate window.
