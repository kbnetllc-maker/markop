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
