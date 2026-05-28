import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { analyzeCampaignPerformance, recordAIOperation } from "@/lib/claude"

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    if (workspace.ai_ops_used >= workspace.ai_ops_limit) {
      return NextResponse.json({ error: "AI ops limit reached." }, { status: 402 })
    }

    const { campaign_id } = await req.json() as { campaign_id: string }

    const { data: campaign } = await supabase
      .from("campaigns")
      .select("*")
      .eq("id", campaign_id)
      .eq("workspace_id", workspace.id)
      .single()

    if (!campaign) return NextResponse.json({ error: "Campaign not found" }, { status: 404 })

    const analysis = await analyzeCampaignPerformance({
      campaign,
      businessDescription: workspace.business_description ?? "",
    })

    await recordAIOperation(workspace.id, supabase)

    await supabase.from("approval_queue").insert({
      workspace_id: workspace.id,
      type: "campaign_analysis",
      title: `Analysis: ${campaign.name}`,
      body: analysis as unknown as Record<string, unknown>,
      status: "pending",
    })

    return NextResponse.json({ analysis })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}