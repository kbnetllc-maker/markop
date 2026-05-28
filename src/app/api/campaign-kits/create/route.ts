import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, buildBrandContext } from "@/lib/workspace";
import { getBrandLearnings } from "@/lib/brand-brain";
import { generateCampaignKit, recordAIOperation } from "@/lib/claude";
import { z } from "zod";

const schema = z.object({
  goal: z.string().min(5).max(500),
  targetCustomer: z.string().min(3).max(300),
  offer: z.string().min(3).max(300),
  channels: z.array(z.string()).min(1),
  tone: z.string().default("professional"),
  budgetUsd: z.number().nullable().default(null),
  notes: z.string().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const workspace = await getWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    if (workspace.ai_ops_used >= workspace.ai_ops_limit && workspace.plan !== "scale") {
      return NextResponse.json({ error: "AI operations limit reached. Please upgrade." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
    }

    const brandContext = buildBrandContext(workspace) + (await getBrandLearnings(supabase, workspace.id));

    const { strategy, assets, qualityScores } = await generateCampaignKit({
      ...parsed.data,
      brandContext,
    });

    const kitName = strategy.name || `${parsed.data.goal.slice(0, 50)} — Kit`;

    const { data: kit, error } = await supabase
      .from("campaign_kits")
      .insert({
        workspace_id: workspace.id,
        created_by: user.id,
        name: kitName,
        goal: parsed.data.goal,
        target_customer: parsed.data.targetCustomer,
        offer: parsed.data.offer,
        channels: parsed.data.channels,
        tone: parsed.data.tone,
        budget_usd: parsed.data.budgetUsd,
        strategy,
        assets,
        quality_scores: qualityScores,
        status: "draft",
      })
      .select()
      .single();

    if (error) throw error;

    // Queue approval items for key assets
    const approvalItems: Array<{ workspace_id: string; type: string; title: string; description: string; payload: Record<string, unknown> }> = [
      {
        workspace_id: workspace.id,
        type: "campaign_kit",
        title: `Campaign Kit: ${kitName}`,
        description: strategy.core_message,
        payload: {
          kit_id: kit.id,
          reasoning: `Campaign kit generated for goal: ${parsed.data.goal}`,
          expected_outcome: strategy.kpis?.[0] ?? "Increase qualified leads",
          risk_level: "low",
        },
      },
      {
        workspace_id: workspace.id,
        type: "email_draft",
        title: `Email sequence (${assets.email_sequence.length} emails) — ${kitName}`,
        description: assets.email_sequence[0]?.subject ?? "First email ready for review",
        payload: {
          kit_id: kit.id,
          sequence: assets.email_sequence,
          reasoning: "AI-generated email sequence, review before sending",
          risk_level: "medium",
        },
      },
    ];

    if (parsed.data.channels.includes("social") || parsed.data.channels.includes("Social")) {
      approvalItems.push({
        workspace_id: workspace.id,
        type: "social_post",
        title: `${assets.social_posts.length} social posts — ${kitName}`,
        description: assets.social_posts[0]?.slice(0, 100) + "…",
        payload: {
          kit_id: kit.id,
          posts: assets.social_posts,
          reasoning: "Review before publishing",
          risk_level: "low",
        },
      });
    }

    if (parsed.data.channels.includes("ads") || parsed.data.channels.includes("Ads")) {
      approvalItems.push({
        workspace_id: workspace.id,
        type: "ad_copy",
        title: `${assets.ad_copy.length} ad variations — ${kitName}`,
        description: assets.ad_copy[0]?.headline ?? "Ad copy ready for review",
        payload: {
          kit_id: kit.id,
          ads: assets.ad_copy,
          reasoning: "Review ad copy before spending budget",
          risk_level: "high",
          estimated_cost: parsed.data.budgetUsd ? `$${parsed.data.budgetUsd}/mo budget` : "Budget not set",
        },
      });
    }

    await supabase.from("approval_queue").insert(approvalItems);
    await recordAIOperation(workspace.id, supabase);

    return NextResponse.json({ kit, approvals_queued: approvalItems.length });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}