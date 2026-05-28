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
