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
