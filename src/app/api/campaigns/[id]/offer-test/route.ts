import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace, buildBrandContext } from "@/lib/workspace"
import { getBrandLearnings } from "@/lib/brand-brain"
import { assignVariantsToCampaignLeads } from "@/lib/offer-test"
import { recordAIOperation } from "@/lib/claude"
import { getAnthropicClient, MODEL } from "@/lib/anthropic-client"

interface Variant {
  framing_type: "feature_led" | "outcome_led" | "risk_reversal"
  headline: string
  subheadline: string
  email_subject: string
  email_body: string
  cta: string
}

function parseJSON<T>(text: string): T {
  const clean = text.replace(/```json|```/g, "").trim()
  const match = clean.match(/[\[{][\s\S]*[\]}]/)
  if (!match) throw new Error("No JSON in response")
  return JSON.parse(match[0]) as T
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    if (workspace.ai_ops_used >= workspace.ai_ops_limit && workspace.plan !== "scale") {
      return NextResponse.json({ error: "AI operations limit reached." }, { status: 403 })
    }

    const { data: campaign } = await supabase
      .from("campaigns")
      .select("id, name, goal, target_audience, workspace_id")
      .eq("id", params.id)
      .single()

    if (!campaign) return NextResponse.json({ error: "Campaign not found" }, { status: 404 })
    if (campaign.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const businessDesc = workspace.business_description ?? workspace.name
    const brandContext = buildBrandContext(workspace) + (await getBrandLearnings(supabase, workspace.id))

    const response = await getAnthropicClient().messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{
        role: "user",
        content: `Generate 3 offer framings for the same campaign. Each framing targets the same audience but frames the value proposition differently.

Business: ${businessDesc}
${brandContext}
Campaign goal: ${campaign.goal}
Target audience: ${campaign.target_audience ?? "general"}

Generate exactly 3 variants:

1. FEATURE-LED: Focus on what they get (features, deliverables, specifications)
2. OUTCOME-LED: Focus on the result they'll achieve (transformation, end state)
3. RISK-REVERSAL: Focus on removing their fear of loss (guarantees, what they won't lose)

Return ONLY valid JSON:
{
  "variants": [
    { "framing_type": "feature_led", "headline": "...", "subheadline": "...", "email_subject": "...", "email_body": "...under 120 words", "cta": "..." },
    { "framing_type": "outcome_led", "headline": "...", "subheadline": "...", "email_subject": "...", "email_body": "...", "cta": "..." },
    { "framing_type": "risk_reversal", "headline": "...", "subheadline": "...", "email_subject": "...", "email_body": "...", "cta": "..." }
  ]
}`,
      }],
    })

    const text = (response.content[0] as { type: string; text: string }).text
    const { variants } = parseJSON<{ variants: Variant[] }>(text)

    const inserted: Array<{ id: string; framing_type: string }> = []
    for (const variant of variants) {
      const { data, error } = await supabase
        .from("offer_variants")
        .insert({
          workspace_id: workspace.id,
          campaign_id: campaign.id,
          ...variant,
        })
        .select("id, framing_type")
        .single()
      if (error) throw error
      if (data) inserted.push(data)
    }

    // Round-robin assign the 3 variants to all unassigned leads in this campaign
    // so subsequent close/reply events bump the right variant's counters.
    const assigned = await assignVariantsToCampaignLeads(
      supabase,
      workspace.id,
      campaign.id,
      inserted.map((v) => v.id)
    )

    await supabase.from("approval_queue").insert({
      workspace_id: workspace.id,
      type: "offer_variants",
      title: `3 offer framings generated for: ${campaign.name}`,
      description: `Feature-led, Outcome-led, and Risk-reversal variants. Assigned across ${assigned} leads.`,
      payload: {
        campaign_id: campaign.id,
        variant_ids: inserted.map((v) => v.id),
        leads_assigned: assigned,
        reasoning: "A/B/C test the same offer framed three different ways to discover what your audience responds to.",
        risk_level: "low",
      },
      related_campaign_id: campaign.id,
    })

    await recordAIOperation(workspace.id, supabase)

    return NextResponse.json({ success: true, variants: inserted, leads_assigned: assigned })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
