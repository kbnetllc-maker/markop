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
  plan text default ''trial'',
  ai_ops_used int default 0,
  ai_ops_limit int default 50,
  trial_expires_at timestamptz default (now() + interval ''14 days''),
  created_at timestamptz default now()
);

-- Users → Workspaces
create table if not exists workspace_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete cascade,
  role text default ''owner'',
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
  source text default ''manual'',
  status text default ''new'' check (status in (''new'',''contacted'',''qualified'',''proposal'',''closed_won'',''closed_lost'')),
  score int default 0 check (score >= 0 and score <= 100),
  score_breakdown jsonb,
  tags text[] default ''{}'',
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
  metadata jsonb default ''{}''::jsonb,
  created_at timestamptz default now()
);

-- Campaigns
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  goal text not null,
  type text,
  status text default ''draft'' check (status in (''draft'',''active'',''paused'',''completed'')),
  target_audience text,
  geography text,
  budget_usd int,
  strategy jsonb,
  assets jsonb,
  follow_up_sequence jsonb,
  metrics jsonb default ''{"sent":0,"opened":0,"clicked":0,"replied":0,"converted":0}''::jsonb,
  ai_recommendations jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Approval queue
create table if not exists approval_queue (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  type text not null check (type in (''email_draft'',''campaign_launch'',''follow_up'',''status_change'')),
  title text not null,
  description text,
  payload jsonb not null default ''{}''::jsonb,
  related_lead_id uuid references leads(id) on delete set null,
  related_campaign_id uuid references campaigns(id) on delete set null,
  status text default ''pending'' check (status in (''pending'',''approved'',''rejected'',''edited'')),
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
  color text default ''#6366f1'',
  created_at timestamptz default now()
);

-- Default pipeline stages function
create or replace function create_default_pipeline(p_workspace_id uuid)
returns void as $$
begin
  insert into pipeline_stages (workspace_id, name, position, color) values
    (p_workspace_id, ''New Lead'', 1, ''#94a3b8''),
    (p_workspace_id, ''Contacted'', 2, ''#60a5fa''),
    (p_workspace_id, ''Qualified'', 3, ''#a78bfa''),
    (p_workspace_id, ''Proposal Sent'', 4, ''#f59e0b''),
    (p_workspace_id, ''Closed Won'', 5, ''#10b981''),
    (p_workspace_id, ''Closed Lost'', 6, ''#f43f5e'');
end;
$$ language plpgsql;

-- AI ops usage counter
create or replace function increment_ai_ops(workspace_id uuid)
returns void as $$
  update workspaces set ai_ops_used = ai_ops_used + 1 where id = workspace_id;
$$ language sql security definer;

-- Helper: get caller''s workspace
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
create index if not exists approval_pending on approval_queue(workspace_id, status) where status = ''pending'';
create index if not exists campaigns_workspace on campaigns(workspace_id, status);