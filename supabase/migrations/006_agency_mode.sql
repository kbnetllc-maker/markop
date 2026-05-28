-- MarkOp Migration 006 — Agency Mode (Lever 4)

create table if not exists agencies (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  owner_user_id   uuid references auth.users(id) on delete cascade,
  logo_url        text,
  brand_color     text default '#6366f1',
  custom_domain   text,
  stripe_customer_id text,
  stripe_subscription_id text,
  plan            text default 'agency',
  created_at      timestamptz default now()
);

alter table workspaces
  add column if not exists agency_id uuid references agencies(id) on delete set null,
  add column if not exists client_name text;

create table if not exists campaign_templates (
  id              uuid primary key default gen_random_uuid(),
  agency_id       uuid references agencies(id) on delete cascade not null,
  name            text not null,
  industry        text,
  description     text,
  strategy        jsonb,
  assets          jsonb,
  follow_up_sequence jsonb,
  use_count       int default 0,
  created_at      timestamptz default now()
);

alter table agencies enable row level security;
alter table campaign_templates enable row level security;

create policy "agency_owner_only" on agencies
  for all using (owner_user_id = auth.uid());

create policy "agency_templates_owner" on campaign_templates
  for all using (
    agency_id in (select id from agencies where owner_user_id = auth.uid())
  );

create index if not exists idx_workspaces_agency on workspaces(agency_id);
