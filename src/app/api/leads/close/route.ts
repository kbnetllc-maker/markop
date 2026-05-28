import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { learnFromAction } from "@/lib/brand-brain"
import { addVariantRevenue, bumpVariantCounter } from "@/lib/offer-test"
import { z } from "zod"

const schema = z.object({
  lead_id: z.string().uuid(),
  status: z.enum(["closed_won", "closed_lost"]),
  deal_value_usd: z.number().int().min(0).max(100_000_000).nullable().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 })

    const { lead_id, status, deal_value_usd } = parsed.data

    const { data: lead } = await supabase
      .from("leads")
      .select("workspace_id, name, company, offer_variant_id")
      .eq("id", lead_id)
      .single()

    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    if (lead.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const now = new Date().toISOString()
    const { error } = await supabase
      .from("leads")
      .update({
        status,
        deal_value_usd: status === "closed_won" ? (deal_value_usd ?? null) : null,
        closed_at: now,
        updated_at: now,
      })
      .eq("id", lead_id)

    if (error) throw error

    await supabase.from("audit_logs").insert({
      workspace_id: workspace.id,
      user_id: user.id,
      action_type: status,
      entity_type: "lead",
      entity_id: lead_id,
      description: `${status === "closed_won" ? "Closed won" : "Closed lost"}: ${lead.name}${deal_value_usd ? ` ($${deal_value_usd.toLocaleString()})` : ""}`,
      metadata: { deal_value_usd, status },
    })

    // Offer-test attribution: if this lead was in a variant cohort,
    // count the conversion and bank the revenue against that variant.
    if (status === "closed_won" && lead.offer_variant_id) {
      await bumpVariantCounter(supabase, lead.offer_variant_id, "leads_converted")
      if (deal_value_usd) {
        await addVariantRevenue(supabase, lead.offer_variant_id, deal_value_usd)
      }
    }

    // Fire-and-forget brand brain learning
    if (status === "closed_won" && deal_value_usd) {
      void learnFromAction(supabase, workspace.id, {
        action: "deal_closed",
        outcome: `Deal closed for $${deal_value_usd} with ${lead.name}${lead.company ? ` at ${lead.company}` : ""}`,
        source: "deal_closed",
      }).catch(() => {})
    } else if (status === "closed_lost") {
      void learnFromAction(supabase, workspace.id, {
        action: "deal_lost",
        outcome: `Deal lost with ${lead.name}${lead.company ? ` at ${lead.company}` : ""}`,
        source: "deal_lost",
      }).catch(() => {})
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
