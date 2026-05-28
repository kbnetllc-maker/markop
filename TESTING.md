# MarkOp — Private Beta Testing Guide

> _Last updated: 2026-05-27_
> Use this checklist to run MarkOp from a fresh account through all major flows.
> Work through it in order — each step builds on the last.

---

## Pre-flight: Environment

Before testing, confirm these env vars are set in your environment:

```bash
# Required — app won't work without these
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
ANTHROPIC_API_KEY

# Required for billing
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
STRIPE_STARTER_PRICE_ID
STRIPE_GROWTH_PRICE_ID
STRIPE_SCALE_PRICE_ID
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
NEXT_PUBLIC_APP_URL

# Required for crons
CRON_SECRET

# Optional — enables email features
RESEND_API_KEY
RESEND_WEBHOOK_SECRET
RESEND_FROM_DOMAIN
```

Supabase: run all migrations in order (schema.sql, then 001–009) before testing.

---

## Flow 1: Signup and onboarding

**Goal:** User creates workspace in < 2 minutes.

1. Open `[APP_URL]/signup` in an incognito window.
2. Sign up with a real email address.
3. You should land on `/onboarding`. Fill in:
   - Business name
   - Business description (e.g. "HVAC company serving residential customers in Dallas, TX. We do AC installs, repairs, and annual maintenance contracts.")
   - Industry: "HVAC"
4. Submit → should redirect to `/dashboard`.

**Activation checklist:** Confirm the "Get started" checklist appears on the dashboard showing 1/5 complete (step 1: describe your business).

✅ Pass if: workspace is created, dashboard loads, checklist shows 1/5.

---

## Flow 2: Import leads

**Goal:** First leads in the system.

1. Click "Import your first lead" from the checklist, or navigate to `/leads/import`.
2. Create a CSV with 5–10 test leads:
   ```
   name,email,company,title,source
   Sarah Chen,sarah@acme.com,Acme Corp,Operations Manager,LinkedIn
   Mike Torres,mike@buildco.com,BuildCo,Facilities Director,Cold email
   Janet Lee,janet@techstart.io,TechStart,CEO,Referral
   ```
3. Upload the CSV → should show a preview, then import.
4. Confirm leads appear at `/leads`.
5. Checklist should now show 2/5.

✅ Pass if: 5+ leads imported, status "new", checklist updates.

---

## Flow 3: AI commands and campaign generation

**Goal:** Natural language → campaign in inbox.

1. Navigate to `/command`.
2. Enter: `"Build a 3-email nurture sequence for commercial HVAC customers who are past due on their maintenance contract"`
3. Submit → should show a processing state, then a plan.
4. Confirm approval items appear in `/inbox` (should be at least 1 campaign plan item).
5. Navigate to `/inbox` → approve the campaign plan.

**Brand Brain starts here:** Approving the item trains Brand Brain with the content.

✅ Pass if: campaign generated, approval queued, approval appears in inbox, Brand Brain starts accruing learnings after approval.

---

## Flow 4: Campaign Kit

**Goal:** Full campaign kit generation.

1. Navigate to `/campaign-kits/new`.
2. Fill in:
   - Goal: "Book 10 AC service calls this month"
   - Target customer: "Homeowners in Dallas who haven't had AC maintenance in 12+ months"
   - Offer: "Free AC tune-up when you book before June 15th"
   - Channels: Email, Social
   - Tone: "Friendly, urgent, local"
3. Generate → wait for kit.
4. Review the generated: email sequence, social posts, ad copy, landing page.
5. Click "Go to inbox" — campaign kit approval item should be there.
6. Approve it.
7. Checklist: should now show 3/5 (kit created) AND 4/5 (first approval).

✅ Pass if: kit generated with all sections, approval queued and appears in inbox, checklist updates.

---

## Flow 5: Lead scoring and follow-up

**Goal:** AI scores a lead and drafts a personalized email.

1. Navigate to `/leads` → click on Sarah Chen.
2. Click "Score with AI" → should show a score + breakdown (recency/engagement/fit).
3. Scroll to "Log Activity" → log a "Call" activity with a note.
4. Click "Draft follow-up" → generates a personalized email and queues it in inbox.
5. Navigate to `/inbox` → find the follow-up draft.
6. Edit the subject line to be slightly different from the generated version.
7. Approve it.

**Brand Brain should learn from the approval + edit.**

✅ Pass if: score appears, follow-up draft is personalized (mentions HVAC/Sarah by name), approval queued, Brand Brain learnings increase after approval.

---

## Flow 6: Pipeline and revenue attribution

**Goal:** Move a deal through the pipeline to closed-won.

1. Navigate to `/pipeline`.
2. Drag Sarah Chen from "New" to "Qualified", then "Proposal".
3. Drag her to "Closed Won" → Deal Value modal should appear.
4. Enter $2,400 as deal value → confirm.
5. Navigate to `/analytics` or dashboard → check that revenue appears.
6. Dashboard checklist: should now show 5/5 (all complete!).
7. The checklist card should disappear from the dashboard.

✅ Pass if: pipeline drag works, deal value modal fires, revenue appears in analytics, checklist disappears.

---

## Flow 7: Hot Window detection

**Goal:** Email open activity triggers the hot window alert.

1. Navigate to `/leads` → open Sarah Chen.
2. Log an "Email Opened" activity.
3. Log another "Email Opened" activity immediately after.
4. Navigate to `/inbox` — a 🔥 Hot Lead Alert should appear for Sarah.
5. Expand the alert → click "Draft reply now".
6. A follow-up draft should be queued in inbox within a few seconds.
7. Go to the new draft → approve it.

> **Resend webhook version:** If RESEND_WEBHOOK_SECRET is configured, skip steps 2–3 and instead verify that sending a test `email.opened` event from Resend dashboard triggers the hot window automatically.

✅ Pass if: 2 opens → hot window alert in inbox, "Draft reply now" button works, reply queued.

---

## Flow 8: Brand Brain

**Goal:** Brand Brain learnings accumulate and affect AI output quality.

1. Navigate to `/brand-brain`.
2. Check that Voice Score > 0 and learnings list shows approved patterns.
3. Edit the Brand Brain settings (Settings → Brand Brain section) — add a tone like "Always lead with the customer's problem, not our solution."
4. Generate another follow-up for any lead.
5. Verify the generated copy reflects the new tone guidance.

✅ Pass if: Voice Score visible, learnings split into DO/AVOID, AI output quality improves with more context.

---

## Flow 9: Daily brief

**Goal:** Cron generates a meaningful daily summary.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://[APP_URL]/api/cron/daily
```

1. Run the curl above.
2. Navigate to `/dashboard` — the daily brief card should show today's digest.
3. Confirm the brief includes: hot leads (if any), stuck leads, campaign recommendations.

✅ Pass if: digest appears on dashboard, matches pipeline state.

---

## Flow 10: Billing (paid plan)

**Goal:** Stripe checkout + portal work end-to-end.

**Checkout (upgrade from trial):**
1. Navigate to `/settings` → scroll to Billing.
2. Click "Growth — $179/mo".
3. Should redirect to Stripe Checkout.
4. Use Stripe test card `4242 4242 4242 4242`, any future expiry, any CVC.
5. Complete checkout → should redirect back to `/settings`.
6. Plan should now show "Growth" with 200 AI op limit.

**Portal (manage subscription):**
1. From `/settings` → Billing → click "Manage Billing".
2. Should redirect to Stripe Customer Portal.
3. Verify you can see subscription details and cancel (don't actually cancel).
4. Navigate back to `/settings` via the return URL.

**Trial expiry banner (staging test):**
In Supabase, update the workspace `trial_expires_at` to a date 2 days from now:
```sql
update workspaces set trial_expires_at = now() + interval '2 days' where id = 'your-workspace-id';
```
Reload the dashboard — orange warning banner should appear at the top.

✅ Pass if: checkout succeeds, portal opens, plan updates, trial banner appears.

---

## Flow 11: Competitive Intel

**Goal:** Competitor monitoring works end-to-end.

1. Navigate to `/brand-brain` → Competitors section.
2. Add a real competitor URL (e.g. `https://competitor.com`).
3. Save.
4. Manually trigger the competitive intel cron:
   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" \
     https://[APP_URL]/api/cron/competitive-intel
   ```
5. After the cron runs, check `/inbox` for a competitive intel item.
6. The item should show counter-angles for your business.

✅ Pass if: competitor URL saved, scrape runs, intel item appears in inbox with counter-angles.

---

## Flow 12: Offer Testing

**Goal:** A/B test 3 messaging variants.

1. Navigate to any active campaign → "Offer Test" tab.
2. Click "Generate 3 Framings".
3. Three variants should be created (Feature-led, Outcome-led, Risk-reversal).
4. Log some fake email_sent activities for leads in that campaign via the activity API or UI.
5. Navigate to the offer results view — counters should increment.

✅ Pass if: variants generated, approval queued, counters work.

---

## Flow 13: Transcript ingestion

**Goal:** Sales call → structured CRM update.

1. Navigate to any lead → "Log Transcript" section.
2. Paste a fake call transcript:
   ```
   Me: "Hey John, thanks for hopping on. How are things going?"
   John: "Pretty good, we've been struggling with our current HVAC vendor — response times are terrible."
   Me: "What's the biggest issue, cost or reliability?"
   John: "Reliability. We had two emergency breakdowns last month."
   Me: "We guarantee 4-hour response on all commercial accounts. Budget-wise, what are you working with?"
   John: "We spend about $3k/month now. Could go to $4k for the right vendor."
   Me: "Great. Let me send you a proposal this week."
   ```
3. Click "Analyze transcript".
4. Confirm pain points, objections, budget signal, and follow-up draft are generated.

✅ Pass if: structured fields extracted and visible on lead, approval queued.

---

## Edge cases to verify

| Scenario | Expected behavior |
|----------|------------------|
| Import CSV with duplicate emails | Second import skips duplicates |
| Command while AI ops limit exhausted | Returns clear "limit reached" message |
| Competitor URL that's a private IP | Rejected with "URL not allowed" error |
| Approve same item twice | Second approve is a no-op (already approved) |
| Score a lead with no activities | Returns a score with low recency/engagement |
| Navigating to `/agency` without an agency | Redirected to dashboard |
| Empty dashboard (no leads) | Activation checklist shows, no crashes |
| Trial expired (trial_expires_at in past) | Trial banner shows "expired", no AI ops |

---

## Performance checks

Run against the production deploy (not localhost):

- Dashboard load: < 2s
- Lead scoring: < 8s (Claude call)
- Campaign kit generation: < 30s (large Claude call)
- Import 100 leads CSV: < 10s

---

## Known limitations in private beta

1. **Email sending:** All emails stay as drafts in the approval queue. Nothing is sent automatically. To actually send, you'd copy from the approved draft into your email client.
2. **Agency self-serve signup:** Agency mode (`/agency`) requires a manual `agencies` row insert in Supabase. Not self-serve yet.
3. **Resend webhook:** Only works if you've configured the RESEND_WEBHOOK_SECRET and set up the Resend webhook endpoint. Without it, hot windows only fire on manually-logged opens.
4. **Competitive intel JS sites:** The scraper reads `<title>` and `<h1>` from public URLs. Sites that render their headlines via client-side JS will appear empty.
5. **Predicted close dates:** Shows null until the `score-decay` cron has run at least once and built per-stage velocity data.

---

## How to report a bug

Include in your report:
- Which flow and step it broke on
- URL you were on
- What you expected vs. what happened
- Any error messages (browser console + network tab)
- Your workspace ID (found in Supabase → workspaces table)

---

## Quick API smoke tests

```bash
BASE=https://[APP_URL]
COOKIE="..." # Your session cookie from browser dev tools

# Health: returns 200 with no auth
curl -s $BASE/api/health  # (if this route exists)

# Auth-required route without session: should return 401
curl -s $BASE/api/leads

# Cron endpoints: need CRON_SECRET
curl -H "Authorization: Bearer $CRON_SECRET" $BASE/api/cron/daily | jq '.workspaces_processed'
curl -H "Authorization: Bearer $CRON_SECRET" $BASE/api/cron/score-decay | jq '.'

# Resend webhook without signature: should return 401
curl -s -X POST $BASE/api/webhooks/resend \
  -H "Content-Type: application/json" \
  -d '{"type":"email.opened","data":{}}' | jq '.error'
```
