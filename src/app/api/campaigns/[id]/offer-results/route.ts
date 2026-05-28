import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

const MIN_LEADS_FOR_VALIDITY = 5

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const { data: variants } = await supabase
      .from("offer_variants")
      .select("*")
      .eq("campaign_id", params.id)
      .eq("workspace_id", workspace.id)
      .order("leads_converted", { ascending: false })

    const list = variants ?? []
    if (list.length === 0) return NextResponse.json({ variants: [], winner: null, winner_insight: null })

    const valid = list.filter((v) => (v.leads_sent ?? 0) >= MIN_LEADS_FOR_VALIDITY)
    let winner = null
    let winnerInsight: string | null = null

    if (valid.length >= 2) {
      const withRates = valid.map((v) => ({
        ...v,
        conversion_rate: v.leads_sent > 0 ? (v.leads_converted / v.leads_sent) * 100 : 0,
      })).sort((a, b) => b.conversion_rate - a.conversion_rate)

      const top = withRates[0]
      const bottom = withRates[withRates.length - 1]
      const multiplier = bottom.conversion_rate > 0
        ? (top.conversion_rate / bottom.conversion_rate).toFixed(1)
        : "significantly"

      winner = top
      winnerInsight = `Your ${top.framing_type.replace("_", " ")} offer converts ${multiplier}x better than ${bottom.framing_type.replace("_", " ")} for this audience.`

      // Persist to brand_learnings if not already there
      const { data: existing } = await supabase
        .from("brand_learnings")
        .select("id")
        .eq("workspace_id", workspace.id)
        .eq("signal", `${top.framing_type.replace("_", " ")} framing outperforms others`)
        .maybeSingle()

      if (!existing) {
        await supabase.from("brand_learnings").insert({
          workspace_id: workspace.id,
          type: "winning_offer",
          signal: `${top.framing_type.replace("_", " ")} framing outperforms others`,
          example: top.headline,
          source: "offer_test",
          weight: 3,
        })
      }
    }

    return NextResponse.json({
      variants: list,
      winner,
      winner_insight: winnerInsight,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
