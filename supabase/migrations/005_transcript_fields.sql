-- MarkOp Migration 005 — Transcript-extracted lead fields (Lever 3)

alter table leads
  add column if not exists pain_points text[] default '{}',
  add column if not exists objections_raised text[] default '{}',
  add column if not exists budget_signal text default null,
  add column if not exists decision_timeline text default null,
  add column if not exists next_steps_promised text[] default '{}';
