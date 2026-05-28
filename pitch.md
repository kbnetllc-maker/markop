# MarkOp — The AI Marketing Operating System

> _Last updated: 2026-05-27 (Tier 1 value sprint: prompt caching, Resend webhook, activation checklist)_

MarkOp is a self-driving marketing operator for small and mid-sized businesses. You tell it your goal in plain English, and it builds the campaign, scores your leads, drafts the follow-ups, watches your pipeline for leaks, and queues every external action for your one-click approval. The longer you use it, the more it sounds like you. Nothing goes out without your sign-off. No paid third-party integrations required.

---

## The pitch in one sentence

**MarkOp is the marketing team you can't afford — a Claude-powered operator that turns "I need 20 new clients in 30 days" into a complete, approval-gated campaign that learns your voice, attributes revenue back to itself, and gets sharper every week.**

---

## Why MarkOp exists

Small businesses don't need another dashboard. They need someone who:

- Understands their business and brand voice — and gets better at it the longer you use the tool
- Builds campaigns without weeks of agency back-and-forth
- Scores and ranks leads so they call the right ones first
- Writes the follow-up emails they keep forgetting to send
- Spots stuck deals before they die in the pipeline
- Tells them how much revenue the system actually generated this quarter
- Watches their competitors and tells them when to counter
- Hands over a daily brief with the three things that actually matter today

Founders, owner-operators, and lean ops teams. Everyone else gets fluff. MarkOp gives them an operator.

---

## Product surface

### 1. Command Center — natural-language operator
Type a goal. MarkOp returns a complete campaign plan: target persona, channel mix, timeline, KPIs, ad copy, email bodies, subject lines, CTAs, landing-page headlines, and a follow-up sequence. Six **Operator Modes** shape its lens:

| Mode | Focus |
|------|-------|
| **Strategist** | Campaign strategy, ICP, offer positioning, funnels |
| **Prospector** | Lead scoring, segmentation, prospect briefs |
| **Closer** | Follow-ups, objection handling, call scripts |
| **Content** | Social, ads, email, landing copy |
| **Analyst** | Pipeline leak detection, performance analysis |
| **Admin** | CRM cleanup, tagging, deduplication |

### 2. Campaign Kits — full marketing package, generated
One form → a complete kit:
- Strategy doc (goal, target customer, offer, core message, channels, KPIs, risks, assumptions)
- Email sequence with day-by-day cadence and purpose tags
- Social posts
- Ad copy variations (headline + body + CTA + platform)
- Landing page (headline, subhead, body sections, CTA, social proof)
- Cold-call opener and follow-up plan
- **Quality scores** for each asset (clarity, specificity, audience fit, offer strength, CTA strength, brand fit) with the weakest area called out and a recommended fix

### 3. Leads — score, segment, act
- CSV import with auto column-mapping (name, email, phone, company, title, source, notes), de-dupe by email
- AI lead scoring using recency, engagement, and fit — with a per-component breakdown and reasoning
- **Score decay** — leads silently lose points over time without contact (-5 at 7 days, -10 more at 14, -15 more at 30) so your priority list stays accurate
- **Hot Window detection** — 2+ email opens in 24 hours auto-boosts the score by 15, flags the lead with a 🔥 badge for 48 hours, and queues a "reach out now" alert in the inbox
- Per-lead activity timeline
- One-click "Draft Follow-Up" that produces a personalized email and queues it for approval
- One-click "Mark Closed Won" that prompts for deal value, drives revenue attribution, and feeds the win signal into Brand Brain

### 4. Pipeline — Kanban + leak detection
- Drag-style stages with deal value rollups
- **Leak detector** scans every stage for stuck leads, calculates avg/oldest days, and returns severity-ranked recommendations
- 🔥 Hot Window badges surface on stage cards
- Detected leaks flow into the Approval Inbox as a `pipeline_analysis` item

### 5. Inbox — approval-first architecture
**Nothing leaves MarkOp without you saying yes.** Every AI-generated action — email drafts, campaign launches, follow-ups, social posts, ad copy, lead imports, score updates, CRM updates, pipeline analyses, full campaign kits, hot-lead alerts, competitive intel updates, offer-test variants — sits in an `approval_queue` with:
- Reasoning ("why MarkOp suggests this")
- Expected outcome
- Risk level (low/medium/high)
- Approve / Reject buttons
- Filterable views (all / pending / approved / rejected)
- **Audit log** entry on every approve/reject for compliance
- **Brand Brain learning** fires on every action — the system gets smarter with each click

### 6. Daily Brief
Cached daily digest covering: top-of-mind summary, hot leads with reasons, pipeline leaks, campaign recommendations, priority actions ranked by urgency, and a suggested next command. Hot Window leads are surfaced **above** all other leads, regardless of base score, because their action window is time-limited.

### 7. Campaigns & Analytics
Campaign records with strategy, assets, follow-up sequence, metrics (sent / opened / clicked / replied / converted), and AI-generated performance analysis with offer and messaging feedback.

**Revenue Attribution** turns Analytics from a vanity dashboard into the retention conversation:
- Total revenue tracked across all closed-won deals
- This-quarter revenue with quarter-start date
- Plan ROI ratio ("$8 generated per $1 spent on MarkOp")
- Top campaigns ranked by attributed revenue (`campaign_revenue` view)

### 8. Offer Testing Engine
Click "Generate 3 Offer Framings" on any campaign. MarkOp produces three variants:
- **Feature-led** — what they get
- **Outcome-led** — the result they'll achieve
- **Risk-reversal** — removing fear of loss

It tracks conversion per variant, declares a winner once each has ≥5 leads, surfaces an insight ("Risk-reversal converts 3.2× better for this audience"), and writes the winning framing back into Brand Brain so future generations lean on it.

### 9. Voice & Transcript Ingestion
Paste a sales call transcript on any lead. In one round trip, MarkOp:
- Extracts pain points, objections, budget signal, decision timeline, and next steps promised
- Updates the lead record with structured fields
- Recalculates the score with reasoning
- Drafts a personalized follow-up email referencing what was actually said — queued for approval
- Adds the objections to Brand Brain so future drafts pre-empt them
- Adds the proof points that resonated to Brand Brain so future drafts repeat them

One paste = full CRM update + queued follow-up + smarter Brand Brain.

### 10. Competitive Intelligence Feed
Add competitor URLs in Brand Brain. Every Monday a cron scrapes their public pages, detects when their headline or messaging changes, and asks Claude to:
- Extract their key messages
- Generate 3 counter-positioning angles
- Identify positioning gaps you could own

Changes queue into the Inbox as `competitive_intel` items. Counter-angles are ready to drop into your next campaign.

### 11. Agency Mode
For agencies running MarkOp on behalf of multiple clients:
- One agency account sits above N client workspaces (`agencies` table, `workspaces.agency_id`)
- Agency Dashboard at `/agency` lists all client workspaces with leads / pending approvals / AI ops at a glance
- One-click client report generation — Claude writes a 30-day or 90-day narrative report covering new leads, deals closed, revenue tracked, and active campaigns
- Reusable Campaign Templates across client workspaces

### 12. AI Tools — workflow library
Standalone utilities like the **Prospect Brief** generator: paste a target → get pain points, suggested offer angle, first cold email, likely objections, and a follow-up plan.

### 13. Brand Brain — Self-Improving Memory
Workspace-level memory injected into every AI prompt:
- Target customer, products/services, tone
- Preferred / banned words, do-not-say list
- Competitors, proof points, case studies
- Pricing notes, FAQs, common objections
- Compliance rules

**The new layer: it learns automatically.** Every approve/reject, every closed deal, every transcript paste flows through the `brand_learnings` extractor. Claude analyzes the signal and saves 1-3 reusable patterns:
- `approved_pattern` — a style/length/tone rule you said yes to
- `rejected_pattern` — a phrase you edited away (avoid in future)
- `winning_offer` / `losing_offer` — offer framings tied to closed/lost deals
- `objection` / `proof_point` — what prospects say in real calls

Each signal carries a `weight` that increments every time the pattern repeats. Top 10 learnings are injected into every generation prompt as DO/AVOID rules. A **Voice Score** card on `/brand-brain` shows your accumulated learnings as a 0-100 number with a progress bar — visible retention pressure.

---

## Architecture

| Layer | Tech |
|-------|------|
| **Frontend** | Next.js 14 App Router, React 18, TypeScript, Tailwind + design-token CSS |
| **Backend** | Next.js Route Handlers, Zod input validation, Server Components for data |
| **Database** | Supabase Postgres with Row Level Security (RLS) and a `get_user_workspace_id()` helper enforcing workspace isolation on every query |
| **AI** | Anthropic Claude Sonnet 4.6 via `@anthropic-ai/sdk` |
| **Auth** | Supabase Auth (SSR client) |
| **Billing** | Stripe Checkout + webhook |
| **Email** | Resend (drafts only — never auto-sent) |
| **Charts** | Recharts |
| **Cron** | Vercel cron — `/api/cron/daily` (07:00), `/api/cron/score-decay` (08:00), `/api/cron/competitive-intel` (Mon 06:00) |

### Multi-tenant safety
- Every API route resolves the user's workspace before any data access
- Every query is filtered by `workspace_id`
- Every approval action verifies workspace membership before mutation
- Every approve/reject writes an `audit_logs` row
- AI ops are metered against `ai_ops_used` / `ai_ops_limit` per workspace plan tier
- Agency-owned tables (`agencies`, `campaign_templates`) gated by `owner_user_id = auth.uid()` policies
- Cron routes verify `CRON_SECRET` bearer token before any work

### Plans
`trial`, `starter` ($79/mo), `growth` ($179/mo), `scale` ($349/mo). Each tier has its own AI op budget. Scale tier bypasses the limit. Plan ROI is shown directly on the Analytics page so the value conversation writes itself.

---

## What makes MarkOp different

1. **Approval-first by design.** Not "AI agents going rogue" — a queue of pre-drafted, reasoned, risk-tagged actions you ship with one click.
2. **Self-improving Brand Brain.** Every approve/reject, every closed deal, every transcript makes the system better at sounding like you. Visible Voice Score creates retention pressure.
3. **Closed-loop revenue attribution.** Mark a deal won, enter the value, and the system can show you "$X tracked this quarter, Y:1 ROI on your plan." The retention conversation changes from "does this save me time" to "this generated $X."
4. **Quality scoring built in.** Campaign assets are scored, not just generated. Weak spots are surfaced before you ship.
5. **Operator modes, not generic chat.** The right lens for the job — strategist for planning, closer for follow-ups, analyst for pipeline review.
6. **Score decay + hot windows.** Your priority list stays honest automatically. A lead opening your email twice in a day surfaces above your highest-score-but-cold prospect.
7. **Offer testing as a first-class feature.** Generate Feature-led, Outcome-led, and Risk-reversal variants in one click. Track which converts. Auto-write the winner to Brand Brain.
8. **One-paste CRM updates.** Drop in a transcript → get structured pain points, objections, scoring, follow-up draft, and Brand Brain updates in one round trip.
9. **Competitive intel on autopilot.** Add a URL once. Every Monday MarkOp tells you if and how your competitor moved.
10. **Agency mode that actually scales.** One sale = many workspaces. Built-in client reporting, white-label hooks, reusable templates.
11. **Free-tool first.** No SendGrid, no Apollo, no Outreach. Bring a CSV and an Anthropic key.
12. **Full audit trail.** Every AI op logged, every approval logged, every workspace metered.

---

## Status (2026-05-27)

**Tier 1 value sprint shipped: prompt caching + Resend webhook + activation checklist.**

### Migrations 003–009
- `003_brand_brain_learnings.sql` — `brand_learnings`, `brand_voice_scores`
- `004_revenue_attribution.sql` — `leads.deal_value_usd`, `leads.closed_at`, `campaign_revenue` view
- `005_transcript_fields.sql` — pain_points, objections_raised, budget_signal, decision_timeline, next_steps_promised
- `006_agency_mode.sql` — `agencies`, `workspaces.agency_id`, `campaign_templates`
- `007_competitive_intel.sql` — `competitors`, `competitor_intel`, broadened approval_queue type constraint
- `008_score_decay_hot_windows.sql` — score_decayed_at, hot_window_detected_at, predicted_close_date, email_opens_24h, `apply_score_decay()` SQL function
- `009_offer_variants.sql` — `offer_variants`, `leads.offer_variant_id`

### New routes
- `POST /api/brand-brain/learn` — extract patterns from approve/reject + outcomes
- `POST /api/leads/close` — mark closed_won/lost with deal value, fires Brand Brain learning
- `POST /api/leads/[id]/transcript` — full transcript ingestion pipeline
- `POST /api/leads/activity` — log activity, triggers hot-window detection on `email_opened`
- `GET /api/analytics/revenue` — totals + quarter + ROI + top campaigns
- `GET /api/agency/workspaces` — agency client list with rollups
- `POST /api/agency/report` — generate 30/90-day client report
- `GET /POST /DELETE /api/competitors` — competitor management
- `GET /api/cron/competitive-intel` — Monday weekly scrape + counter-messaging
- `GET /api/cron/score-decay` — daily decay + hot-window cleanup
- `POST /api/campaigns/[id]/offer-test` — generate 3 framings
- `GET /api/campaigns/[id]/offer-results` — variants + winner + insight, auto-writes winner to Brand Brain

### New pages / components
- `/brand-brain` — Voice Score card, learnings split into DO / AVOID columns, Competitors monitoring section
- `/agency` — Agency Dashboard (gated to agency owners)
- `<DealValueModal>` + `<CloseWonButton>` on lead detail page
- `<LogCallSection>` on lead detail page
- `<OfferTestSection>` on campaign detail page
- 🔥 Hot Window badges on leads list and pipeline cards

### Brand Brain wired into prompts
`getBrandLearnings(supabase, workspaceId)` injected into:
- `/api/command` — natural-language campaign generation
- `/api/campaign-kits/create` — full kit generation
- `/api/leads/followup` — follow-up email drafts (also fixes a missing workspace ownership check)
- `/api/ai-tools/prospect-brief` — prospect briefs
- `/api/campaigns/[id]/offer-test` — offer framing generation

### Approval flow improvements
- Every approve/reject in `/api/approvals` now fires `learnFromAction` (in-process, fire-and-forget)
- Every closed-won deal fires Brand Brain learning with the deal outcome
- Audit log on every status change

### Integration pass (cross-lever wiring)
- **Daily digest enhanced** — `generateDailyDigest` now accepts `hotWindowLeads`, `competitorChanges`, `brandVoiceScore`, `newBrandLearnings`, and `weeklyRevenueTracked`. Hot window leads always lead the priority list; competitor changes surface a counter-action recommendation; the system-status block reports voice score + new learnings + weekly revenue.
- **Daily cron rewritten** — pulls all 9 cross-lever signals (hot leads, hot-window leads, stuck leads, campaigns, pending approvals, competitor changes, brand voice score, new learnings, weekly revenue) in one `Promise.all` per workspace.
- **Inbox UI knows every approval type** — distinct icon, friendly label, and accent color per type (`hot_lead_alert` 🔥 red, `competitive_intel` 👁 amber, `offer_variants` 🧪 indigo, `client_report` 📄 green, plus the existing types). Type-specific payload rendering: counter-angles list for competitive_intel, opens count for hot_lead_alert, variant count for offer_variants.
- **Sidebar gained Brand Brain link** — and surfaces the **Agency** link only when the user owns an `agencies` row.

### Security + metering hardening (2026-05-03)
- **SSRF guard** ([src/lib/url-safety.ts](src/lib/url-safety.ts)): `assertPublicHttpUrl` rejects loopback, link-local, RFC1918 private ranges, IPv4-mapped IPv6, multicast, and cloud metadata hosts. Applied at competitor insert (`/api/competitors`) and re-applied on every scrape inside the weekly cron (DNS rebinding mitigation). Cron also disables redirect-following to prevent 30x re-targeting.
- **AI ops metering closed** ([src/lib/brand-brain.ts](src/lib/brand-brain.ts)): `learnFromAction` now checks workspace budget before spending a Claude call and increments `ai_ops_used` after every call. The transcript route (`/api/leads/[id]/transcript`) now records an op per Claude call (3 calls = 3 ops) instead of one — actual cost matches the meter.
- **Offer Test counters wired** ([src/lib/offer-test.ts](src/lib/offer-test.ts)): variant creation round-robin assigns the 3 framings across all campaign leads. `email_sent` and `email_replied` activities bump `leads_sent`/`leads_replied`. Closing a lead → `leads_converted` + adds `deal_value_usd` to `revenue_attributed`. The winner-detection route now reads live data instead of zeros.

### Tier 1 value sprint (2026-05-27)
- **Prompt caching on all Claude calls** ([src/lib/claude.ts](src/lib/claude.ts), [src/lib/brand-brain.ts](src/lib/brand-brain.ts)): every `anthropic.messages.create` call now caches its system prompt with `cache_control: { type: "ephemeral" }`. Brand context + base role description (~2-4k tokens) is tokenized once and reused for ~5 min across rapid successive calls in the same workspace. At 400 ops/mo on Growth plan: ~$10/workspace/mo gross margin recovered.
- **Resend webhook** ([src/app/api/webhooks/resend/route.ts](src/app/api/webhooks/resend/route.ts)): `POST /api/webhooks/resend` ingests `email.opened` and `email.delivered` events from Resend. Signature-verified with HMAC-SHA256 (no extra npm package). Writes to `lead_activities`, triggers Hot Window detection, bumps Offer Test counters. Hot Window and Offer Test now work end-to-end without any manual activity logging.
- **Activation checklist on /dashboard**: 5-step onboarding card shown at the top of the dashboard until all steps are complete. Steps: describe your business, import first lead, create campaign kit, approve first AI output, log first deal. Green check + strikethrough on completion. Progress bar. Disappears once 5/5. Industry research shows activation checklists reduce 14-day churn by 30–40%.

### Deployment readiness
- **TypeScript:** strict, clean
- **Production build:** ✅ Next 14.2.29 compiles 50 routes
- **Deployment guide:** [DEPLOYMENT.md](DEPLOYMENT.md) — env vars, migration order, Stripe setup, Resend webhook setup, Vercel cron, smoke tests, runbook, cost ballpark
- **Next-sprint roadmap:** [VALUE-ROADMAP.md](VALUE-ROADMAP.md) — Tier 1 complete. Tier 2 remaining: Slack DM approvals, Stripe portal self-serve, predicted close dates.

---

## Cron schedule

```json
{
  "crons": [
    { "path": "/api/cron/daily", "schedule": "0 7 * * *" },
    { "path": "/api/cron/score-decay", "schedule": "0 8 * * *" },
    { "path": "/api/cron/competitive-intel", "schedule": "0 6 * * 1" }
  ]
}
```

---

## What's next

The 16-phase plan covers deeper Brand Brain ingestion (paste a website → extract voice), saved workflows, knowledge base RAG, multi-channel send (with approval), conversion-gap analysis, and an embedded "ask MarkOp anything" command bar everywhere in the app.

> _This document is updated whenever the product surface changes. If you change a feature or add a route, update this file._
