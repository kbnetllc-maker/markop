# MarkOp — Next-Sprint Value Roadmap

> _Last updated: 2026-05-03_
> _Source: web research May 2026 + gap analysis against current build_

This document is a prioritized list of additions that materially increase MarkOp's per-workspace value or stickiness, with **rough effort estimates** and **why this beats what's in the market**.

---

## What the market looks like in May 2026

- **82%** of small-business employers have invested in AI tools _(SBE Council 2026 survey)_
- Reported ROI on AI sales assistants: **$3.70 per $1 spent**, 10–15% sales lift, 20–25% marketing ROI lift _(MarketsAndMarkets 2026)_
- SMB pricing band sits at $39–$149/mo (Mailsoftly, Lindy, ActiveCampaign); mid-market $149–$499/mo (HubSpot Sales Hub, Zoho CRM premium). Our ladder ($149/$299/$499) is competitive **only if** we justify with attribution + memory.
- Top retention drivers across SaaS marketing tools: personalization, behavioral automation, **in-app onboarding/adoption**, self-serve account management, **lifecycle campaigns**, **churn-signal surfacing** _(5W PR, encharge.io, Pipedrive 2026)_

### Where MarkOp is strong vs. the market
- **Brand Brain memory** — none of the listed competitors learn from approve/reject signals at the prompt level. HubSpot's Breeze AI auto-generates, but doesn't carry your voice across generations.
- **Approval-first architecture** — no AI tool surveyed forces this discipline. Most "AI agents" auto-send; we make the user the gate.
- **Closed-loop revenue attribution + offer testing** — features Salesforce Einstein charges enterprise pricing for; we ship at $149.

### Where MarkOp is thin vs. the market
- **No in-app onboarding** — biggest SMB retention lever per every cited study. We drop users into an empty dashboard.
- **No external event ingestion** — Hot Window detection and Offer Test counters only work if email opens/replies are logged manually.
- **No churn signal surfacing** — competitor tools alert when *your* customer is at risk; we don't alert when *the workspace owner* is going stale.
- **No prompt caching** — every Claude call rebuilds the brand context. Pure cost leak.

---

## Tier 1 — Ship next sprint (5–8 hours of work, high leverage)

### A. Activation checklist on `/dashboard`
**Why:** Most retention research (Pipedrive, encharge.io, 5W PR) ranks "time to first value" as the #1 churn predictor for SMB SaaS. We have powerful features behind buttons users won't find. A 5-step checklist that lights up green as the user completes it gets them to first-approved-campaign in <10 minutes.

**Build:**
- Pull from existing tables: workspace has Brand Brain fields? lead count > 0? campaign kit exists? approval approved? close-won logged?
- 100 lines in `dashboard/page.tsx` + a small `ActivationChecklist` server component.
- No new DB.

**Expected impact:** ~30–40% lift in 14-day trial-to-paid based on industry comps.

### B. Resend webhook → email open/reply ingestion
**Why:** Hot Window detection and Offer Test conversion tracking are differentiators that **don't fire end-to-end today** without manual activity logging. Wiring Resend's webhook gives us automatic `email_opened` and `email_replied` activities, which then drive Hot Window alerts and Offer Test counters automatically. Closes the loop the user paid for.

**Build:**
- New route `POST /api/webhooks/resend` — verifies Resend signature, maps event → `lead_activities.type`, falls into the existing activity logic which already handles Hot Window + Offer Test bumps.
- ~60 lines. No DB changes.
- Document setup in DEPLOYMENT.md.

**Expected impact:** Turns 3 dormant features (Hot Windows, Offer Test, Score Decay reactivity) from "demo only" to "live every day."

### C. Prompt caching on Claude system prompts
**Why:** Every Claude call in `claude.ts` rebuilds the brand context + Brand Brain learnings as input tokens. Claude Sonnet 4.6 prompt caching cuts input cost ~90% for repeated system contexts. Brand context can be 2–4k tokens for a mature workspace. Real margin lift, zero user-visible change.

**Build:**
- Wrap the system prompt in `cache_control: { type: "ephemeral" }` per Anthropic SDK pattern.
- Touch 8 functions in `claude.ts` + `brand-brain.ts`.
- ~50 lines diff total.

**Expected impact:** Per-workspace Anthropic cost drops from ~$0.03/op → ~$0.005/op for cached calls. At 400 ops/mo on the Growth plan, savings are ~$10/workspace/mo. On 100 workspaces, that's $1k/mo gross margin recovered.

---

## Tier 2 — Sprint after (1–2 days each, sticky)

### D. Slack approval DM ("inbox in your DMs")
**Why:** Today the operator has to log in to `/inbox` to see pending approvals. Daily Slack/email DM with the 3 most urgent approvals + 1-click approve buttons is the single biggest stickiness lever for B2B SMB tools (Pipedrive, encharge.io). Compresses approval throughput by 5–10×.

**Build:** Slack OAuth flow + `/api/slack/install`, `/api/slack/approve` signed action endpoint. Reuses existing `/api/approvals` logic. ~250 lines, +1 table for `slack_installations`.

### E. Predicted close date per lead
**Why:** Zoho Zia and Salesforce Einstein charge enterprise pricing for predictive close. We have pipeline velocity data (`pipeline_stages` + `leads.pipeline_stage_id` + close dates) — we can compute per-workspace stage velocity and project a close date. Sells the Growth tier.

**Build:** A nightly cron computes avg-days-per-stage for each workspace, then writes `predicted_close_date` (column already exists in `leads`) for every active lead. UI shows it as a date next to the lead. ~150 lines, no DB changes.

### F. Self-serve plan management UI
**Why:** Today users can upgrade via Stripe Checkout but can't downgrade/cancel without contacting support. SMB churn research (Pipedrive, encharge.io) shows self-service plan management directly reduces involuntary churn.

**Build:** Add a `/api/stripe/portal` route that creates a Stripe Customer Portal session; link from Settings. Stripe does the whole UI. ~30 lines.

---

## Tier 3 — Larger plays (multi-sprint, defensible moat)

### G. Industry benchmarks in the daily brief
**Why:** "Your open rate is 28%, industry avg is 21%" is the kind of insight only a multi-tenant tool can produce. Becomes a reason to stay on MarkOp specifically — you lose the benchmark when you leave. Requires anonymized aggregation across workspaces (group by `industry`, no PII).

**Build:** Nightly aggregation cron writes to a `benchmarks` table. Daily digest reads from it. ~200 lines + 1 table + careful privacy review.

### H. "Save as Workflow" on every AI generation
**Why:** The `saved_workflows` table already exists in the schema but no UI populates it. After a user generates a great prospect brief or campaign kit, a "Save as workflow" button creates a reusable template pre-filled with their parameters. Drives repeat usage of the AI Tools page.

**Build:** A small `<SaveAsWorkflow>` button component, wired into the 4 generation routes. ~120 lines.

### I. Weekly "Your Brand Brain learned X this week" email
**Why:** Direct retention driver. Surfaces the invisible compound value the user is building. Resend is already wired — we just need the digest job.

**Build:** Weekly cron `/api/cron/weekly-brand-brain-summary` pulls new `brand_learnings` for the past 7 days per workspace, sends via Resend. ~150 lines + 1 cron entry.

---

## Tier 4 — Strategic bets (revisit after launch traction)

- **Mobile-friendly /inbox** as a PWA — approvals on the go is a huge SMB ask
- **WhatsApp inbound lead capture** — workspaces in retail/services have leads coming via WhatsApp; ingest as `leads` rows with source=`whatsapp`
- **Voice-first command bar** — speech-to-text → `/command` route; same approval flow
- **Embed widget** for the customer's own website — capture form posts → workspace leads
- **AI-generated UTM-tagged landing pages** — generate the page, host on Vercel sub-route, track conversions back to the campaign

---

## Recommended sprint sequence (next 2 weeks)

| Week | Ship | Why |
|---|---|---|
| **Week 1** | A (Activation checklist) + B (Resend webhook) + C (Prompt caching) | All three are <1 day each. Activation → trial conversion. Webhook → unlocks 3 paid features. Caching → margin recovery before scale-up. |
| **Week 2** | F (Stripe portal) + D (Slack DM) | Portal kills involuntary churn. Slack DM is the single biggest engagement multiplier per the retention research. |

That's a single 2-week sprint to close the 5 biggest gaps with the rest of the market while preserving the differentiators (Brand Brain + approval-first + revenue attribution).

---

## Sources

- [Best AI Marketing Automation Tools 2026 — Samuel J Woods](https://samueljwoods.com/ai-marketing-automation-tools/)
- [AI Marketing Automation Software: 10 Best Tools for 2026 — ZoomInfo](https://pipeline.zoominfo.com/marketing/ai-marketing-automation-software)
- [AI Workflow Automation Tools: Pricing Comparison 2026](https://www.godofprompt.ai/blog/ai-workflow-automation-tools-pricing-comparison)
- [Marketing Automation Tools: Pricing Comparison (2026) — etropo](https://www.etropo.com/marketing-tool-prices/marketing-automation)
- [10 Proven SaaS Customer Retention Strategies for B2B Growth in 2026 — SmashSend](https://smashsend.com/blog/saas-customer-retention-strategies)
- [The Ultimate Guide to Marketing Automation for Customer Retention — encharge.io](https://encharge.io/marketing-automation-for-customer-retention/)
- [5 Best Customer Retention Software Tools for SMBs — Pipedrive](https://www.pipedrive.com/en/blog/customer-retention-software)
- [SBE Council: AI Tools Small Businesses Are Using (April 2026)](https://sbecouncil.org/2026/04/25/the-ai-tools-small-businesses-are-using/)
- [18 Best AI Tools for Small Business Growth in 2026 — Salesforce](https://www.salesforce.com/artificial-intelligence/ai-for-small-business/best-ai-tools/)
- [AI Sales Assistant: Guide, Tools & Best Practices (2026) — MarketsAndMarkets](https://www.marketsandmarkets.com/AI-sales/choosing-the-right-ai-sales-assistant)
