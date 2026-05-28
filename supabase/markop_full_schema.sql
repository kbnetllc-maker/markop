-- MarkOp full schema + migrations
-- Run this entire file in Supabase SQL Editor on a fresh project

-- === schema.sql ===
-- Enable UUID extension
create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- Workspaces
create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_email text not null,
  industry text,
  business_description text,
  website text,
  stripe_customer_id text,
  stripe_subscription_id text,
  plan text default 'trial',
  ai_ops_used int default 0,
  ai_ops_limit int default 50,
  trial_expires_at timestamptz default (now() + interval '14 days'),
  created_at timestamptz default now()
);

-- Users → Workspaces
create table if not exists workspace_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete cascade,
  role text default 'owner',
  created_at timestamptz default now(),
  unique(user_id, workspace_id)
);

-- Leads
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  company text,
  title text,
  source text default 'manual',
  status text default 'new' check (status in ('new','contacted','qualified','proposal','closed_won','closed_lost')),
  score int default 0 check (score >= 0 and score <= 100),
  score_breakdown jsonb,
  tags text[] default '{}',
  notes text,
  last_contacted_at timestamptz,
  next_followup_at timestamptz,
  campaign_id uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Lead activity log
create table if not exists lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete cascade,
  type text not null,
  description text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- Campaigns
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  goal text not null,
  type text,
  status text default 'draft' check (status in ('draft','active','paused','completed')),
  target_audience text,
  geography text,
  budget_usd int,
  strategy jsonb,
  assets jsonb,
  follow_up_sequence jsonb,
  metrics jsonb default '{"sent":0,"opened":0,"clicked":0,"replied":0,"converted":0}'::jsonb,
  ai_recommendations jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Approval queue
create table if not exists approval_queue (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  type text not null check (type in ('email_draft','campaign_launch','follow_up','status_change')),
  title text not null,
  description text,
  payload jsonb not null default '{}'::jsonb,
  related_lead_id uuid references leads(id) on delete set null,
  related_campaign_id uuid references campaigns(id) on delete set null,
  status text default 'pending' check (status in ('pending','approved','rejected','edited')),
  approved_at timestamptz,
  approved_by uuid,
  created_at timestamptz default now()
);

-- Daily digests
create table if not exists daily_digests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  date date not null,
  content jsonb not null,
  created_at timestamptz default now(),
  unique(workspace_id, date)
);

-- Pipeline stages
create table if not exists pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  position int not null,
  color text default '#6366f1',
  created_at timestamptz default now()
);

-- Default pipeline stages function
create or replace function create_default_pipeline(p_workspace_id uuid)
returns void as $$
begin
  insert into pipeline_stages (workspace_id, name, position, color) values
    (p_workspace_id, 'New Lead', 1, '#94a3b8'),
    (p_workspace_id, 'Contacted', 2, '#60a5fa'),
    (p_workspace_id, 'Qualified', 3, '#a78bfa'),
    (p_workspace_id, 'Proposal Sent', 4, '#f59e0b'),
    (p_workspace_id, 'Closed Won', 5, '#10b981'),
    (p_workspace_id, 'Closed Lost', 6, '#f43f5e');
end;
$$ language plpgsql;

-- AI ops usage counter
create or replace function increment_ai_ops(workspace_id uuid)
returns void as $$
  update workspaces set ai_ops_used = ai_ops_used + 1 where id = workspace_id;
$$ language sql security definer;

-- Helper: get caller's workspace
create or replace function get_user_workspace_id()
returns uuid as $$
  select workspace_id from workspace_users where user_id = auth.uid() limit 1;
$$ language sql security definer;

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table workspaces enable row level security;
alter table workspace_users enable row level security;
alter table leads enable row level security;
alter table lead_activities enable row level security;
alter table campaigns enable row level security;
alter table approval_queue enable row level security;
alter table daily_digests enable row level security;
alter table pipeline_stages enable row level security;

create policy "workspace_isolation" on leads for all using (workspace_id = get_user_workspace_id());
create policy "workspace_isolation" on lead_activities for all using (workspace_id = get_user_workspace_id());
create policy "workspace_isolation" on campaigns for all using (workspace_id = get_user_workspace_id());
create policy "workspace_isolation" on approval_queue for all using (workspace_id = get_user_workspace_id());
create policy "workspace_isolation" on daily_digests for all using (workspace_id = get_user_workspace_id());
create policy "workspace_isolation" on pipeline_stages for all using (workspace_id = get_user_workspace_id());
create policy "own_membership" on workspace_users for all using (user_id = auth.uid());
create policy "own_workspace" on workspaces for all using (id = get_user_workspace_id());

-- ── Indexes ───────────────────────────────────────────────────────────────────
create index if not exists leads_workspace_score on leads(workspace_id, score desc);
create index if not exists leads_workspace_status on leads(workspace_id, status);
create index if not exists leads_next_followup on leads(workspace_id, next_followup_at) where next_followup_at is not null;
create index if not exists activities_lead_id on lead_activities(lead_id, created_at desc);
create index if not exists approval_pending on approval_queue(workspace_id, status) where status = 'pending';
create index if not exists campaigns_workspace on campaigns(workspace_id, status);

-- === migrations/001_v2_updates.sql ===
-- MarkOp v2 Migration
-- Run this after the base schema.sql

-- ─── Brand Brain columns on workspaces ───────────────────────────────────────
alter table workspaces
  add column if not exists target_customer text,
  add column if not exists products_services text,
  add column if not exists tone text,
  add column if not exists preferred_words text[] default '{}',
  add column if not exists banned_words text[] default '{}',
  add column if not exists competitors text[] default '{}',
  add column if not exists proof_points text[] default '{}',
  add column if not exists case_studies text,
  add column if not exists pricing_notes text,
  add column if not exists faqs text,
  add column if not exists objections text[] default '{}',
  add column if not exists compliance_rules text,
  add column if not exists do_not_say text[] default '{}';

-- ─── Fix approval_queue: add approved_by, broaden type constraint ─────────────
alter table approval_queue
  add column if not exists approved_by uuid references auth.users(id) on delete set null;

-- Drop the old narrow type constraint and replace with a wider one
alter table approval_queue drop constraint if exists approval_queue_type_check;
alter table approval_queue
  add constraint approval_queue_type_check check (
    type in (
      'email_draft','campaign_launch','follow_up','status_change',
      'social_post','ad_copy','lead_import','lead_score_update',
      'crm_update','campaign_plan','follow_up_task',
      'website_recommendation','budget_recommendation',
      'internal_analysis','campaign_kit'
    )
  );

-- ─── Campaign Kits ────────────────────────────────────────────────────────────
create table if not exists campaign_kits (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade not null,
  created_by uuid references auth.users(id) on delete set null,
  name text not null,
  goal text not null,
  target_customer text not null default '',
  offer text not null default '',
  channels text[] default '{}',
  tone text,
  budget_usd int,
  strategy jsonb,
  assets jsonb,
  quality_scores jsonb,
  status text default 'draft' check (status in ('draft','active','archived')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table campaign_kits enable row level security;
create policy "workspace_isolation" on campaign_kits
  for all using (workspace_id = get_user_workspace_id());
create index if not exists kits_workspace on campaign_kits(workspace_id, created_at desc);

-- ─── Audit Logs ───────────────────────────────────────────────────────────────
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  action_type text not null,
  entity_type text not null,
  entity_id uuid,
  description text not null,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

alter table audit_logs enable row level security;
create policy "workspace_isolation" on audit_logs
  for all using (workspace_id = get_user_workspace_id());
create index if not exists audit_workspace on audit_logs(workspace_id, created_at desc);

-- ─── Knowledge Items ──────────────────────────────────────────────────────────
create table if not exists knowledge_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade not null,
  title text not null,
  content text not null,
  category text default 'general',
  tags text[] default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table knowledge_items enable row level security;
create policy "workspace_isolation" on knowledge_items
  for all using (workspace_id = get_user_workspace_id());

-- ─── Saved Workflows ──────────────────────────────────────────────────────────
create table if not exists saved_workflows (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade not null,
  name text not null,
  description text not null default '',
  category text default 'general',
  prompt_template text not null,
  example_input text,
  created_at timestamptz default now()
);

alter table saved_workflows enable row level security;
create policy "workspace_isolation" on saved_workflows
  for all using (workspace_id = get_user_workspace_id());

-- ─── AI Operation Logs ────────────────────────────────────────────────────────
create table if not exists ai_operation_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  operation_type text not null,
  mode text,
  input_tokens int,
  output_tokens int,
  estimated_cost_usd numeric(10,6),
  created_at timestamptz default now()
);

alter table ai_operation_logs enable row level security;
create policy "workspace_isolation" on ai_operation_logs
  for all using (workspace_id = get_user_workspace_id());
create index if not exists ai_ops_workspace on ai_operation_logs(workspace_id, created_at desc);

-- ─── Function: insert_audit_log ───────────────────────────────────────────────
create or replace function log_audit_event(
  p_workspace_id uuid,
  p_user_id uuid,
  p_action_type text,
  p_entity_type text,
  p_entity_id uuid,
  p_description text,
  p_metadata jsonb default '{}'
) returns void as $$
  insert into audit_logs (workspace_id, user_id, action_type, entity_type, entity_id, description, metadata)
  values (p_workspace_id, p_user_id, p_action_type, p_entity_type, p_entity_id, p_description, p_metadata);
$$ language sql security definer;

-- === migrations/002_fixes.sql ===
-- MarkOp Migration 002 — Bug Fixes & Pipeline Columns
-- Run after 001_v2_updates.sql

-- ─── Add pipeline columns to leads ───────────────────────────────────────────
alter table leads
  add column if not exists pipeline_stage_id uuid references pipeline_stages(id) on delete set null,
  add column if not exists pipeline_value numeric(12,2) default 0;

create index if not exists leads_pipeline_stage on leads(workspace_id, pipeline_stage_id)
  where pipeline_stage_id is not null;

-- ─── Broaden approval_queue type constraint to include pipeline_analysis ─────
-- Drop the constraint added in 001 and replace with wider set
alter table approval_queue drop constraint if exists approval_queue_type_check;
alter table approval_queue
  add constraint approval_queue_type_check check (
    type in (
      'email_draft','campaign_launch','follow_up','status_change',
      'social_post','ad_copy','lead_import','lead_score_update',
      'crm_update','campaign_plan','follow_up_task',
      'website_recommendation','budget_recommendation',
      'internal_analysis','campaign_kit','pipeline_analysis'
    )
  );

-- === migrations/003_brand_brain_learnings.sql ===
-- MarkOp Migration 003 — Self-Improving Brand Brain (Lever 1)
-- Run after 002_fixes.sql

-- ─── Brand learnings (auto-populated from approve/reject + outcomes) ─────────
create table if not exists brand_learnings (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid references workspaces(id) on delete cascade not null,
  type            text not null check (type in (
    'approved_pattern',
    'rejected_pattern',
    'winning_offer',
    'losing_offer',
    'objection',
    'proof_point'
  )),
  signal          text not null,
  example         text,
  weight          int default 1,
  source          text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  unique (workspace_id, signal)
);

alter table brand_learnings enable row level security;
create policy "workspace_isolation" on brand_learnings
  for all using (workspace_id = get_user_workspace_id());

create index if not exists idx_brand_learnings_workspace
  on brand_learnings(workspace_id, type, weight desc);

-- ─── Brand voice score (one row per workspace) ──────────────────────────────
create table if not exists brand_voice_scores (
  workspace_id    uuid primary key references workspaces(id) on delete cascade,
  score           int default 0,
  total_learnings int default 0,
  last_calculated timestamptz default now()
);

alter table brand_voice_scores enable row level security;
create policy "workspace_isolation" on brand_voice_scores
  for all using (workspace_id = get_user_workspace_id());

-- === migrations/004_revenue_attribution.sql ===
-- MarkOp Migration 004 — Closed-Loop Revenue Attribution (Lever 2)

alter table leads
  add column if not exists deal_value_usd int default null,
  add column if not exists closed_at timestamptz default null;

create index if not exists idx_leads_closed
  on leads(workspace_id, closed_at desc)
  where status = 'closed_won';

-- Per-campaign revenue rollup (uses existing leads.campaign_id)
create or replace view campaign_revenue as
  select
    l.campaign_id,
    l.workspace_id,
    count(l.id) filter (where l.status = 'closed_won')         as deals_closed,
    coalesce(sum(l.deal_value_usd) filter (where l.status = 'closed_won'), 0)
                                                                as revenue_usd,
    count(l.id)                                                 as total_leads,
    c.name                                                      as campaign_name,
    c.created_at                                                as campaign_started_at
  from leads l
  left join campaigns c on l.campaign_id = c.id
  where l.campaign_id is not null
  group by l.campaign_id, l.workspace_id, c.name, c.created_at;

-- === migrations/005_transcript_fields.sql ===
-- MarkOp Migration 005 — Transcript-extracted lead fields (Lever 3)

alter table leads
  add column if not exists pain_points text[] default '{}',
  add column if not exists objections_raised text[] default '{}',
  add column if not exists budget_signal text default null,
  add column if not exists decision_timeline text default null,
  add column if not exists next_steps_promised text[] default '{}';

-- === migrations/006_agency_mode.sql ===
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

-- === migrations/007_competitive_intel.sql ===
-- MarkOp Migration 007 — Competitive Intelligence Feed (Lever 5)

create table if not exists competitors (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid references workspaces(id) on delete cascade not null,
  name            text not null,
  url             text not null,
  last_scraped_at timestamptz,
  last_headline   text,
  last_cta        text,
  change_detected boolean default false,
  created_at      timestamptz default now()
);

alter table competitors enable row level security;
create policy "workspace_isolation" on competitors
  for all using (workspace_id = get_user_workspace_id());

create table if not exists competitor_intel (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid references workspaces(id) on delete cascade not null,
  competitor_id     uuid references competitors(id) on delete cascade not null,
  week_of           date not null,
  headline          text,
  cta               text,
  key_messages      text[],
  changes_from_last text,
  counter_angles    text[],
  created_at        timestamptz default now()
);

alter table competitor_intel enable row level security;
create policy "workspace_isolation" on competitor_intel
  for all using (workspace_id = get_user_workspace_id());

create index if not exists idx_competitor_intel_week
  on competitor_intel(workspace_id, week_of desc);

-- Broaden approval_queue type constraint to include competitive_intel
alter table approval_queue drop constraint if exists approval_queue_type_check;
alter table approval_queue
  add constraint approval_queue_type_check check (
    type in (
      'email_draft','campaign_launch','follow_up','status_change',
      'social_post','ad_copy','lead_import','lead_score_update',
      'crm_update','campaign_plan','follow_up_task',
      'website_recommendation','budget_recommendation',
      'internal_analysis','campaign_kit','pipeline_analysis',
      'competitive_intel','hot_lead_alert','offer_variants'
    )
  );

-- === migrations/008_score_decay_hot_windows.sql ===
-- MarkOp Migration 008 — Score Decay + Hot Windows (Lever 6)

alter table leads
  add column if not exists score_decayed_at timestamptz,
  add column if not exists hot_window_detected_at timestamptz,
  add column if not exists predicted_close_date date,
  add column if not exists email_opens_24h int default 0;

create index if not exists idx_leads_hot_window
  on leads(workspace_id, hot_window_detected_at)
  where hot_window_detected_at is not null;

-- Score decay function (called daily by cron)
create or replace function apply_score_decay(cutoff_date timestamptz, penalty int)
returns void as $$
  update leads
  set
    score = greatest(0, score - penalty),
    score_decayed_at = now()
  where
    status not in ('closed_won', 'closed_lost')
    and (last_contacted_at < cutoff_date or last_contacted_at is null)
    and score > 0;
$$ language sql security definer;

-- === migrations/009_offer_variants.sql ===
-- MarkOp Migration 009 — Offer Testing Engine (Lever 7)

create table if not exists offer_variants (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid references workspaces(id) on delete cascade not null,
  campaign_id     uuid references campaigns(id) on delete cascade not null,
  framing_type    text not null check (framing_type in ('feature_led','outcome_led','risk_reversal')),
  headline        text not null,
  subheadline     text,
  email_subject   text not null,
  email_body      text not null,
  cta             text not null,
  leads_sent      int default 0,
  leads_replied   int default 0,
  leads_converted int default 0,
  revenue_attributed int default 0,
  created_at      timestamptz default now()
);

alter table offer_variants enable row level security;
create policy "workspace_isolation" on offer_variants
  for all using (workspace_id = get_user_workspace_id());

alter table leads
  add column if not exists offer_variant_id uuid references offer_variants(id) on delete set null;

create index if not exists idx_offer_variants_campaign
  on offer_variants(campaign_id, leads_converted desc);
