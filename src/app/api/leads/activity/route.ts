import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { bumpVariantCounter, type VariantCounter } from "@/lib/offer-test"
import { z } from "zod"

const ACTIVITY_TYPES = [
  "email_sent", "email_opened", "email_replied",
  "call", "meeting", "note", "status_change",
] as const

const schema = z.object({
  lead_id: z.string().uuid(),
  type: z.enum(ACTIVITY_TYPES),
  description: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
})

const HOT_WINDOW_OPEN_THRESHOLD = 2
const HOT_WINDOW_SCORE_BOOST = 15

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })

    const { lead_id, type, description, metadata } = parsed.data

    const { data: lead } = await supabase
      .from("leads")
      .select("id, workspace_id, name, score, hot_window_detected_at, offer_variant_id")
      .eq("id", lead_id)
      .single()

    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    if (lead.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    await supabase.from("lead_activities").insert({
      lead_id,
      workspace_id: workspace.id,
      type,
      description: description ?? null,
      metadata: metadata ?? {},
    })

    // Bump offer-test counters if this lead is in a variant cohort.
    if (lead.offer_variant_id) {
      const counterMap: Partial<Record<typeof type, VariantCounter>> = {
        email_sent: "leads_sent",
        email_replied: "leads_replied",
      }
      const counter = counterMap[type]
      if (counter) {
        await bumpVariantCounter(supabase, lead.offer_variant_id, counter)
      }
    }

    let hotWindow = false
    let opens = 0

    if (type === "email_opened") {
      const yesterday = new Date(Date.now() - 86_400_000).toISOString()
      const { count } = await supabase
        .from("lead_activities")
        .select("*", { count: "exact", head: true })
        .eq("lead_id", lead_id)
        .eq("type", "email_opened")
        .gte("created_at", yesterday)

      opens = count ?? 0

      if (opens >= HOT_WINDOW_OPEN_THRESHOLD && !lead.hot_window_detected_at) {
        hotWindow = true
        const newScore = Math.min(100, (lead.score ?? 0) + HOT_WINDOW_SCORE_BOOST)
        await supabase.from("leads").update({
          hot_window_detected_at: new Date().toISOString(),
          email_opens_24h: opens,
          score: newScore,
        }).eq("id", lead_id)

        await supabase.from("approval_queue").insert({
          workspace_id: workspace.id,
          type: "hot_lead_alert",
          title: `🔥 ${lead.name} is in a hot window`,
          description: `Opened your email ${opens} times in 24 hours. Best time to reach out.`,
          payload: {
            lead_id,
            opens,
            suggested_action: "reach_out_now",
            reasoning: "Multiple opens in a short window indicate active interest.",
            risk_level: "low",
          },
          related_lead_id: lead_id,
        })
      } else {
        await supabase.from("leads")
          .update({ email_opens_24h: opens })
          .eq("id", lead_id)
      }
    }

    return NextResponse.json({ success: true, hot_window: hotWindow, opens })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
