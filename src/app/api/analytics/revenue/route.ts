import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

const PLAN_COST: Record<string, number> = {
  trial: 0,
  starter: 79,
  growth: 179,
  scale: 349,
}

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const { data: closedDeals } = await supabase
      .from("leads")
      .select("deal_value_usd, closed_at, campaign_id")
      .eq("workspace_id", workspace.id)
      .eq("status", "closed_won")

    const deals = closedDeals ?? []
    const totalRevenue = deals.reduce((sum, l) => sum + (l.deal_value_usd ?? 0), 0)
    const totalDeals = deals.length

    const quarterStart = new Date()
    quarterStart.setMonth(Math.floor(quarterStart.getMonth() / 3) * 3, 1)
    quarterStart.setHours(0, 0, 0, 0)

    const quarterRevenue = deals
      .filter((l) => l.closed_at && new Date(l.closed_at) >= quarterStart)
      .reduce((sum, l) => sum + (l.deal_value_usd ?? 0), 0)

    const { data: campaigns } = await supabase
      .from("campaign_revenue")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("revenue_usd", { ascending: false })
      .limit(10)

    const monthlyPlanCost = PLAN_COST[workspace.plan] ?? 0
    const quarterlyPlanCost = monthlyPlanCost * 3
    const roiThisQuarter = quarterlyPlanCost > 0
      ? `${Math.round(quarterRevenue / quarterlyPlanCost)}:1`
      : "N/A"

    return NextResponse.json({
      total_revenue: totalRevenue,
      total_deals: totalDeals,
      quarter_revenue: quarterRevenue,
      quarter_start: quarterStart.toISOString(),
      monthly_plan_cost: monthlyPlanCost,
      quarterly_plan_cost: quarterlyPlanCost,
      roi_this_quarter: roiThisQuarter,
      top_campaigns: campaigns ?? [],
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
