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