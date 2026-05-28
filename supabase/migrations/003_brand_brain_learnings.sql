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
