import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getAnthropicClient, MODEL } from "@/lib/anthropic-client"
import { z } from "zod"

const schema = z.object({
  workspace_id: z.string().uuid(),
  period: z.enum(["30d", "90d"]).default("30d"),
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 })

    const { data: agency } = await supabase
      .from("agencies")
      .select("id, name")
      .eq("owner_user_id", user.id)
      .maybeSingle()
    if (!agency) return NextResponse.json({ error: "Not an agency account" }, { status: 403 })

    const { data: workspace } = await supabase
      .from("workspaces")
      .select("id, name, client_name")
      .eq("id", parsed.data.workspace_id)
      .eq("agency_id", agency.id)
      .maybeSingle()
    if (!workspace) return NextResponse.json({ error: "Workspace not found in your agency" }, { status: 404 })

    const days = parsed.data.period === "90d" ? 90 : 30
    const since = new Date()
    since.setDate(since.getDate() - days)

    const [{ data: leads }, { data: campaigns }, { data: closedDeals }] = await Promise.all([
      supabase.from("leads").select("id, created_at").eq("workspace_id", workspace.id).gte("created_at", since.toISOString()),
      supabase.from("campaigns").select("name, status").eq("workspace_id", workspace.id),
      supabase.from("leads").select("deal_value_usd, closed_at")
        .eq("workspace_id", workspace.id)
        .eq("status", "closed_won")
        .gte("closed_at", since.toISOString()),
    ])

    const totalRevenue = (closedDeals ?? []).reduce((sum, l) => sum + (l.deal_value_usd ?? 0), 0)
    const newLeads = (leads ?? []).length
    const dealsClosed = (closedDeals ?? []).length
    const activeCampaigns = (campaigns ?? []).filter((c) => c.status === "active").length

    const response = await getAnthropicClient().messages.create({
      model: MODEL,
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `Write a professional client marketing report for the period ${parsed.data.period}.

Client: ${workspace.client_name ?? workspace.name}
Period: Last ${days} days

Data:
- New leads generated: ${newLeads}
- Deals closed: ${dealsClosed}
- Revenue tracked: $${totalRevenue.toLocaleString()}
- Active campaigns: ${activeCampaigns}

Write 3 sections: Summary, Key Results, Recommended Next Steps.
Professional but clear tone. Focus on outcomes, not activity.
Return plain text (not JSON).`,
      }],
    })

    const narrative = (response.content[0] as { type: string; text: string }).text

    return NextResponse.json({
      workspace_name: workspace.client_name ?? workspace.name,
      period: parsed.data.period,
      metrics: {
        new_leads: newLeads,
        deals_closed: dealsClosed,
        revenue_tracked: totalRevenue,
        active_campaigns: activeCampaigns,
      },
      narrative,
      generated_at: new Date().toISOString(),
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
