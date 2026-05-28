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
