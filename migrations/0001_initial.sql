CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS builders(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),name TEXT NOT NULL,company TEXT NOT NULL,email TEXT NOT NULL UNIQUE,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users(id UUID PRIMARY KEY,builder_id UUID REFERENCES builders(id) ON DELETE CASCADE,role TEXT NOT NULL CHECK(role IN ('admin','builder')),created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS campaign_map(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),platform TEXT NOT NULL CHECK(platform IN ('meta','google','linkedin')),campaign_id TEXT,form_id TEXT,project_name TEXT NOT NULL,builder_id UUID NOT NULL REFERENCES builders(id) ON DELETE CASCADE,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS campaign_map_lookup_idx ON campaign_map(platform,campaign_id,form_id);
CREATE TABLE IF NOT EXISTS leads(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),builder_id UUID REFERENCES builders(id) ON DELETE SET NULL,platform TEXT NOT NULL CHECK(platform IN ('meta','google','linkedin')),platform_lead_id TEXT NOT NULL,name TEXT,phone TEXT,email TEXT,project_name TEXT,campaign_name TEXT,ad_name TEXT,raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,status TEXT NOT NULL DEFAULT 'New',possible_duplicate BOOLEAN NOT NULL DEFAULT FALSE,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(platform,platform_lead_id));
CREATE INDEX IF NOT EXISTS leads_builder_created_idx ON leads(builder_id,created_at DESC);
CREATE INDEX IF NOT EXISTS leads_phone_created_idx ON leads(builder_id,phone,created_at DESC);
CREATE TABLE IF NOT EXISTS lead_notes(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
-- Authenticated RLS policies will be introduced with Supabase Auth in Phase 2.
ALTER TABLE builders ENABLE ROW LEVEL SECURITY; ALTER TABLE users ENABLE ROW LEVEL SECURITY; ALTER TABLE campaign_map ENABLE ROW LEVEL SECURITY; ALTER TABLE leads ENABLE ROW LEVEL SECURITY; ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;
