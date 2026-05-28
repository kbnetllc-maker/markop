import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { interpretCommand, recordAIOperation } from "@/lib/claude";
import { buildBrandContext, getWorkspace } from "@/lib/workspace";
import { getBrandLearnings } from "@/lib/brand-brain";
import { z } from "zod";
import type { OperatorMode } from "@/lib/types";

const schema = z.object({
  command: z.string().min(1).max(1000),
  mode: z.enum(["strategist", "prospector", "closer", "content", "analyst", "admin"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Command required" }, { status: 400 });

    const workspace = await getWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    if (workspace.ai_ops_used >= workspace.ai_ops_limit && workspace.plan !== "scale") {
      return NextResponse.json({ error: "AI operations limit reached. Please upgrade." }, { status: 403 });
    }

    const { count: leadCount } = await supabase
      .from("leads").select("*", { count: "exact", head: true }).eq("workspace_id", workspace.id);

    const brandContext = buildBrandContext(workspace) + (await getBrandLearnings(supabase, workspace.id));

    const result = await interpretCommand({
      command: parsed.data.command,
      businessDescription: workspace.business_description ?? workspace.name,
      industry: workspace.industry ?? "general",
      existingLeadCount: leadCount ?? 0,
      mode: parsed.data.mode as OperatorMode | undefined,
      brandContext,
    });

    const { data: campaign, error: campaignError } = await supabase.from("campaigns").insert({
      workspace_id: workspace.id,
      name: result.campaign.name,
      goal: parsed.data.command,
      type: result.campaign.type,
      status: "draft",
      target_audience: result.campaign.target_audience,
      geography: result.campaign.geography,
      budget_usd: result.campaign.budget_usd,
      strategy: result.campaign.strategy,
      assets: result.campaign.assets,
      follow_up_sequence: result.follow_up_sequence,
    }).select().single();

    if (campaignError) throw new Error(`Campaign insert failed: ${campaignError.message}`);

    await supabase.from("approval_queue").insert([
      {
        workspace_id: workspace.id,
        type: "campaign_launch",
        title: `Launch campaign: ${result.campaign.name}`,
        description: result.plan.strategy_summary,
        payload: {
          campaign_id: campaign!.id,
          strategy: result.campaign.strategy,
          reasoning: result.plan.interpreted_as,
          expected_outcome: `${result.plan.estimated_leads} estimated leads over ${result.plan.timeline}`,
          risk_level: "low",
        },
        related_campaign_id: campaign!.id,
      },
      {
        workspace_id: workspace.id,
        type: "email_draft",
        title: `Email sequence: ${result.follow_up_sequence.length} emails ready`,
        description: "Review and approve follow-up email sequence",
        payload: {
          campaign_id: campaign!.id,
          sequence: result.follow_up_sequence,
          reasoning: "Generated from your campaign goal. Review tone and personalize before sending.",
          risk_level: "medium",
        },
        related_campaign_id: campaign!.id,
      },
    ]);

    await recordAIOperation(workspace.id, supabase);
    return NextResponse.json({ ...result, campaign_id: campaign!.id });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Unknown error";
    console.error("[/api/command] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}