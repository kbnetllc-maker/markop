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
