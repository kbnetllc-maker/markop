# MarkOp — Deployment Guide

> _Last updated: 2026-05-03_
> _Status: build is green (Next 14.2.29, TypeScript strict, 46 routes). Ready for staging deploy with the steps below._

This guide takes a fresh clone to production on Vercel + Supabase + Stripe. Estimated time: ~60 minutes for a first deploy.

---

## 1. External services to provision

| Service | What to create | Where the value goes |
|---|---|---|
| **Supabase** | New project (free tier is fine to start) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| **Anthropic** | API key, claim a workspace credit | `ANTHROPIC_API_KEY` |
| **Stripe** | 3 recurring Products (`starter`, `growth`, `scale`) + webhook endpoint | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_STARTER_PRICE_ID`, `STRIPE_GROWTH_PRICE_ID`, `STRIPE_SCALE_PRICE_ID`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |
| **Resend** | API key (you can ship without it — emails are draft-only) | `RESEND_API_KEY` |
| **Vercel** | Project linked to this repo, with the env vars below | hosting + cron |

---

## 2. Environment variables

Copy `.env.local.example` → `.env.local` for local dev. Add the same vars to Vercel → Project Settings → Environment Variables (all environments).

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>          # server-only — never expose

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Stripe
STRIPE_SECRET_KEY=sk_live_...                          # use sk_test_... for staging
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_STARTER_PRICE_ID=price_...
STRIPE_GROWTH_PRICE_ID=price_...
STRIPE_SCALE_PRICE_ID=price_...

# Email
RESEND_API_KEY=re_...
RESEND_WEBHOOK_SECRET=whsec_...   # Resend dashboard → Webhooks → signing secret

# App
NEXT_PUBLIC_APP_URL=https://yourapp.vercel.app        # used in Stripe redirect URLs
CRON_SECRET=<openssl rand -hex 32>                    # Vercel cron auth header
```

**Generate `CRON_SECRET` with:** `openssl rand -hex 32` or any 32-byte random hex.

---

## 3. Database setup

Run migrations in the Supabase SQL editor in numbered order. Each is idempotent (`if not exists`, `or replace`).

```text
supabase/schema.sql                            # baseline tables + RLS + get_user_workspace_id() + increment_ai_ops()
supabase/migrations/001_v2_updates.sql         # Brand Brain columns + campaign_kits + audit_logs
supabase/migrations/002_fixes.sql              # pipeline columns + widened approval_queue.type
supabase/migrations/003_brand_brain_learnings.sql
supabase/migrations/004_revenue_attribution.sql
supabase/migrations/005_transcript_fields.sql
supabase/migrations/006_agency_mode.sql
supabase/migrations/007_competitive_intel.sql
supabase/migrations/008_score_decay_hot_windows.sql
supabase/migrations/009_offer_variants.sql
```

**Verify after running:**
```sql
-- Should return all 9 expected tables
select table_name from information_schema.tables
where table_schema='public'
  and table_name in (
    'workspaces','workspace_users','leads','lead_activities','campaigns',
    'campaign_kits','approval_queue','audit_logs','pipeline_stages',
    'brand_learnings','brand_voice_scores','agencies','campaign_templates',
    'competitors','competitor_intel','offer_variants','daily_digests'
  ) order by table_name;

-- RLS enabled?
select tablename, rowsecurity from pg_tables
where schemaname='public' and rowsecurity=false;  -- expect zero rows

-- Required helper functions
select proname from pg_proc where proname in ('get_user_workspace_id','increment_ai_ops','apply_score_decay');
```

---

## 4. Stripe setup

In Stripe Dashboard:

1. Create three **Products** with monthly recurring **Prices**:
   - MarkOp Starter
   - MarkOp Growth
   - MarkOp Scale
2. Copy each Price ID into the matching `STRIPE_*_PRICE_ID` env var.
3. Add a **Webhook endpoint** pointing to `https://yourapp.vercel.app/api/stripe/webhook` and subscribe to:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`.

Test with `stripe trigger checkout.session.completed` in the Stripe CLI before going live.

---

## 5. Resend webhook (unlocks Hot Window + Offer Test)

Without this wiring, Hot Window detection and Offer Test open counters only fire when activities are logged manually. This webhook makes them automatic.

1. In [Resend dashboard](https://resend.com/webhooks) → **Webhooks** → **Add endpoint**.
2. URL: `https://yourapp.vercel.app/api/webhooks/resend`
3. Subscribe to events: **email.opened**, **email.delivered**.
4. Copy the **Signing secret** (starts with `whsec_`) to `RESEND_WEBHOOK_SECRET` env var.

**Test the webhook** (Resend dashboard → Webhooks → Send test event → email.opened).

The route is signature-verified with HMAC-SHA256 (no extra npm package required).
If `RESEND_WEBHOOK_SECRET` is not set, the route accepts events silently — safe for
staging but you won't get automatic activity logging.

---

## 6. Vercel cron

`vercel.json` is already configured:

```json
{
  "crons": [
    { "path": "/api/cron/daily",               "schedule": "0 7 * * *" },
    { "path": "/api/cron/score-decay",         "schedule": "0 8 * * *" },
    { "path": "/api/cron/competitive-intel",   "schedule": "0 6 * * 1" }
  ]
}
```

Vercel injects `Authorization: Bearer ${CRON_SECRET}` automatically — your job is to make sure `CRON_SECRET` is set in **Production** environment variables. Cron only runs on Vercel deployments at Pro tier+ (Hobby gets a single 1×/day cron).

**Manual cron test** (replace SECRET):
```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://yourapp.vercel.app/api/cron/daily
```

---

## 7. Deploy

```bash
git push origin main           # CI: TypeScript already green, no test infra yet
vercel --prod                  # or use git-connected auto-deploy
```

First deploy:
1. Vercel runs `next build`.
2. Confirm 46 routes show in the build output.
3. Hit the live URL → `/signup` → create a workspace → run a Command → confirm an approval lands in the Inbox.

---

## 8. Post-deploy smoke tests

Run these against the live deploy. None require coding — all clickable from the UI.

| Flow | Steps | Expected outcome |
|---|---|---|
| **Auth** | Sign up → onboarding → dashboard | Workspace row created, user can land on `/dashboard` |
| **Lead import** | `/leads/import` → upload CSV | Leads appear in `/leads`, duplicates skipped |
| **Lead score** | Lead detail → "Score with AI" | Score + breakdown saved, AI op metered |
| **Campaign Kit** | `/campaign-kits/new` → fill form → generate | Kit appears with strategy + assets, approval queued |
| **Inbox approval** | `/inbox` → approve any item | Item moves to "approved", audit log row written |
| **Brand Brain learns** | After ~3 approvals → `/brand-brain` | Voice Score rises above 0, learnings list populates |
| **Pipeline** | `/pipeline` → drag lead to "Closed Won" | DealValueModal fires, revenue lands in `/analytics` |
| **Cron (manual)** | curl `/api/cron/daily` with `CRON_SECRET` | `daily_digests` row inserted for today |

---

## 9. Production checklist

- [ ] All env vars set in Vercel **Production**, **Preview**, and **Development**
- [ ] Supabase migrations 001–009 run, RLS verified (`rowsecurity=true` on every table)
- [ ] Stripe webhook live and signing secret matches `STRIPE_WEBHOOK_SECRET`
- [ ] Stripe products created and price IDs match the `STRIPE_*_PRICE_ID` env vars
- [ ] Vercel cron schedules visible under Project → Settings → Cron Jobs (Pro+ plan)
- [ ] `CRON_SECRET` matches between Vercel env and any external monitoring you point at the cron URLs
- [ ] First end-to-end run: signup → approve → close-won → revenue visible on `/analytics`
- [ ] DNS pointed at `yourapp.vercel.app` (or your custom domain)
- [ ] Custom domain HTTPS verified
- [ ] Anthropic billing alert set (the model is metered per-workspace but not at the Anthropic key level — set a hard cap)

---

## 10. Known limitations to disclose in your onboarding copy

These are features that ship in the codebase but require external wiring before they deliver value end-to-end:

- **Hot Window detection** is fully automatic once the Resend webhook is configured (see §5). Without the webhook, it only fires from manually-logged opens via the activity UI.
- **Agency Mode** has no self-service signup yet — `agencies` rows must be inserted manually in Supabase until billing is wired. Document this in your sales flow or hide `/agency` from the sidebar (it's already conditional).
- **Competitive Intel** scrapes the raw `<title>` and `<h1>` of public marketing pages. Pages that render via client-side JS will return empty headlines. Server-rendered competitors only for now.
- **Resend integration** is wired for API key but no automatic send paths exist — everything stays as drafts in the approval queue, by design.

---

## 11. Operational runbook

| Symptom | First thing to check |
|---|---|
| User says "approvals not generating" | Check workspace's `ai_ops_used` vs `ai_ops_limit` in Supabase. Plan budget exhausted. |
| Hot Window never fires | 1) Check `RESEND_WEBHOOK_SECRET` is set. 2) Verify Resend webhook subscribed to `email.opened`. 3) Confirm activities exist: `select * from lead_activities where type='email_opened'` |
| Daily digest empty | Hit `/api/cron/daily` manually with `CRON_SECRET` and read the response — it'll log per-workspace failures |
| Stripe webhook rejecting | Webhook secret mismatch. Reissue and update `STRIPE_WEBHOOK_SECRET` |
| Competitor scrape silent | Check `competitors.last_scraped_at`. If null after Monday, URL likely tripped the SSRF guard — re-add with a public URL |
| Build fails after migration | New column references in code; verify migration ran before deploy |

---

## 12. Cost ballpark (per workspace, per month)

| Plan | AI ops/mo | Anthropic est. | Supabase | Vercel | Stripe | **Margin** |
|---|---:|---:|---:|---:|---:|---:|
| Trial | 25 | ~$1 | shared | shared | shared | n/a |
| Starter ($149) | 100 | ~$5 | $0 (under cap) | $0 | 2.9%+30¢ | ~$140 |
| Growth ($299) | 400 | ~$20 | shared | shared | fee | ~$270 |
| Scale ($499) | unlimited (soft) | ~$50 | shared | shared | fee | ~$440 |

Anthropic per-op cost (uncached): ~5K input + ~1K output at Sonnet 4.6 rates ($3/M input, $15/M output ≈ $0.03/op). **Prompt caching is now enabled** on all system prompts in `claude.ts` — warm-cache calls drop to ~$0.005/op (~83% savings). At 400 ops/mo on the Growth plan this recovers ~$10/workspace/mo in gross margin.
