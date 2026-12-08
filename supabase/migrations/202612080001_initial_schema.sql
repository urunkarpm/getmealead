-- Phase 1 schema: tenant-safe builder data and server-side Meta lead intake.
create extension if not exists pgcrypto;

create table if not exists public.builders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  builder_id uuid references public.builders(id) on delete set null,
  role text not null check (role in ('admin', 'builder')),
  created_at timestamptz not null default now(),
  constraint users_builder_role_check check (
    (role = 'admin' and builder_id is null) or
    (role = 'builder' and builder_id is not null)
  )
);

create table if not exists public.campaign_map (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('meta', 'google', 'linkedin')),
  campaign_id text not null,
  form_id text not null,
  project_name text not null,
  builder_id uuid not null references public.builders(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (platform, campaign_id, form_id)
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  builder_id uuid references public.builders(id) on delete set null,
  platform text not null check (platform in ('meta', 'google', 'linkedin')),
  platform_lead_id text not null,
  name text,
  phone text,
  email text,
  project_name text,
  campaign_name text,
  ad_name text,
  raw_payload jsonb not null default '{}'::jsonb,
  status text not null default 'New',
  needs_assignment boolean not null default false,
  possible_duplicate boolean not null default false,
  duplicate_of_id uuid references public.leads(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (platform, platform_lead_id)
);

create index if not exists leads_builder_created_idx
  on public.leads (builder_id, created_at desc);
create index if not exists leads_builder_phone_created_idx
  on public.leads (builder_id, phone, created_at desc)
  where phone is not null;
create index if not exists leads_needs_assignment_idx
  on public.leads (created_at desc)
  where needs_assignment = true;

create table if not exists public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists lead_notes_lead_created_idx
  on public.lead_notes (lead_id, created_at asc);

-- Security-definer helpers avoid recursive reads of public.users inside RLS policies.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid() limit 1;
$$;

create or replace function public.current_builder_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select builder_id from public.users where id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

revoke all on function public.current_user_role() from public;
revoke all on function public.current_builder_id() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_builder_id() to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.builders enable row level security;
alter table public.users enable row level security;
alter table public.campaign_map enable row level security;
alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;

-- Builders can see their own builder profile; admins can manage all builder records.
create policy "builders_read_own_or_admin"
  on public.builders for select to authenticated
  using (id = public.current_builder_id() or public.is_admin());
create policy "builders_admin_manage"
  on public.builders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- A user can read their own membership row; admins can manage all memberships.
create policy "users_read_self_or_admin"
  on public.users for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "users_admin_manage"
  on public.users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Campaign routing is private configuration and can only be managed by admins.
create policy "campaign_map_admin_manage"
  on public.campaign_map for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The tenant boundary is enforced in PostgreSQL, not only in application queries.
create policy "leads_read_own_or_admin"
  on public.leads for select to authenticated
  using (builder_id = public.current_builder_id() or public.is_admin());
create policy "leads_admin_manage"
  on public.leads for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Notes inherit access from their parent lead. Builders may add notes as themselves.
create policy "lead_notes_read_accessible"
  on public.lead_notes for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.leads l
      where l.id = lead_id and l.builder_id = public.current_builder_id()
    )
  );
create policy "lead_notes_insert_accessible"
  on public.lead_notes for insert to authenticated
  with check (
    user_id = auth.uid() and exists (
      select 1 from public.leads l
      where l.id = lead_id
        and (l.builder_id = public.current_builder_id() or public.is_admin())
    )
  );
create policy "lead_notes_admin_manage"
  on public.lead_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Grant only the table operations needed by authenticated dashboard users.
grant select on public.builders to authenticated;
grant select on public.users to authenticated;
grant select on public.leads to authenticated;
grant select, insert on public.lead_notes to authenticated;
grant all on public.builders, public.users, public.campaign_map, public.leads, public.lead_notes to service_role;
