/**
 * POST /api/webhooks/resend
 *
 * Ingests Resend email events and writes them to lead_activities,
 * closing the Hot Window detection and Offer Test loops without
 * manual activity logging.
 *
 * Setup:
 *   1. Resend dashboard → Webhooks → add this URL.
 *   2. Subscribe to: email.opened, email.delivered.
 *   3. Copy the webhook signing secret to RESEND_WEBHOOK_SECRET env var.
 *
 * No extra npm package required — HMAC-SHA256 uses Node's built-in crypto.
 */

import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import { createServiceClient } from "@/lib/supabase/server"
import { bumpVariantCounter } from "@/lib/offer-test"

// Events we handle and the activity type they map to
const EVENT_TO_ACTIVITY: Record<string, "email_opened" | "email_sent"> = {
  "email.opened": "email_opened",
  "email.delivered": "email_sent",
}

const HOT_WINDOW_OPEN_THRESHOLD = 2
const HOT_WINDOW_SCORE_BOOST = 15

// ─── Signature verification ────────────────────────────────────────────────────
// Resend uses svix-compatible signing. Signed content:
//   "${svix-id}.${svix-timestamp}.${rawBody}"
// Key: base64-decoded secret (without the "whsec_" prefix).
// Algorithm: HMAC-SHA256, compared as "v1,<base64>" signature entries.
function verifySignature(rawBody: string, headers: Headers, secret: string): boolean {
  const id = headers.get("svix-id")
  const ts = headers.get("svix-timestamp")
  const sig = headers.get("svix-signature")
  if (!id || !ts || !sig) return false

  // Reject replays older than 5 minutes
  const age = Math.abs(Math.floor(Date.now() / 1000) - parseInt(ts, 10))
  if (age > 300) return false

  const keyBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64")
  const computed = crypto
    .createHmac("sha256", keyBytes)
    .update(`${id}.${ts}.${rawBody}`)
    .digest("base64")

  // Header may have multiple "v1,<base64>" entries separated by spaces
  return sig.split(" ").some((entry) => {
    const [version, value] = entry.split(",")
    if (version !== "v1" || !value) return false
    try {
      return crypto.timingSafeEqual(
        Buffer.from(value, "base64"),
        Buffer.from(computed, "base64")
      )
    } catch {
      return false
    }
  })
}

// ─── Route ────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  // If not configured, accept silently — avoids hard failures in staging
  if (!secret) {
    return NextResponse.json({ received: true, skipped: "not_configured" })
  }

  const rawBody = await req.text()

  if (!verifySignature(rawBody, req.headers, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  let event: { type: string; data: Record<string, unknown> }
  try {
    event = JSON.parse(rawBody) as typeof event
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const activityType = EVENT_TO_ACTIVITY[event.type]
  if (!activityType) {
    return NextResponse.json({ received: true, skipped: "unhandled_type" })
  }

  // Resend sends recipient as an array; we match on the first address
  const toAddresses = event.data.to as string[] | string | undefined
  const recipientEmail = (
    Array.isArray(toAddresses) ? toAddresses[0] : toAddresses
  )?.toLowerCase() ?? null

  if (!recipientEmail) {
    return NextResponse.json({ received: true, skipped: "no_recipient" })
  }

  const emailId = (event.data.email_id ?? event.data.id ?? null) as string | null

  // Service role: no user session in webhook context
  const supabase = createServiceClient()

  // Look up lead by email — works across all workspaces via service role
  const { data: lead } = await supabase
    .from("leads")
    .select("id, workspace_id, name, score, hot_window_detected_at, offer_variant_id")
    .eq("email", recipientEmail)
    .maybeSingle()

  if (!lead) {
    return NextResponse.json({ received: true, skipped: "lead_not_found" })
  }

  // Record the activity
  await supabase.from("lead_activities").insert({
    lead_id: lead.id,
    workspace_id: lead.workspace_id,
    type: activityType,
    description: activityType === "email_opened"
      ? "Email opened (Resend webhook)"
      : "Email delivered (Resend webhook)",
    metadata: { email_id: emailId, source: "resend_webhook" },
  })

  // Bump offer-test counters if lead is in a variant cohort
  if (lead.offer_variant_id) {
    if (activityType === "email_sent") {
      await bumpVariantCounter(supabase, lead.offer_variant_id, "leads_sent")
    }
    // email_replied counter is bumped in the manual activity route;
    // Resend webhooks don't detect replies, only opens and deliveries.
  }

  // Hot Window detection (mirrors /api/leads/activity logic)
  let hotWindow = false

  if (activityType === "email_opened") {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    const { count } = await supabase
      .from("lead_activities")
      .select("*", { count: "exact", head: true })
      .eq("lead_id", lead.id)
      .eq("type", "email_opened")
      .gte("created_at", yesterday)

    const opens = count ?? 0

    if (opens >= HOT_WINDOW_OPEN_THRESHOLD && !lead.hot_window_detected_at) {
      hotWindow = true
      const newScore = Math.min(100, (lead.score ?? 0) + HOT_WINDOW_SCORE_BOOST)

      await supabase
        .from("leads")
        .update({
          hot_window_detected_at: new Date().toISOString(),
          email_opens_24h: opens,
          score: newScore,
        })
        .eq("id", lead.id)

      await supabase.from("approval_queue").insert({
        workspace_id: lead.workspace_id,
        type: "hot_lead_alert",
        title: `🔥 ${lead.name} is in a hot window`,
        description: `Opened your email ${opens}× in 24 hours (tracked via Resend). Best time to reach out.`,
        payload: {
          lead_id: lead.id,
          opens,
          suggested_action: "reach_out_now",
          reasoning: "Multiple opens in a short window indicate active interest.",
          risk_level: "low",
          source: "resend_webhook",
        },
        related_lead_id: lead.id,
      })
    } else {
      await supabase
        .from("leads")
        .update({ email_opens_24h: opens })
        .eq("id", lead.id)
    }
  }

  return NextResponse.json({
    received: true,
    lead_id: lead.id,
    activity_type: activityType,
    hot_window: hotWindow,
  })
}
