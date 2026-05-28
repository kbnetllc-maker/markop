import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, buildBrandContext } from "@/lib/workspace";
import { getBrandLearnings } from "@/lib/brand-brain";
import { generateProspectBrief, recordAIOperation } from "@/lib/claude";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const workspace = await getWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const { text } = await req.json() as { text: string };
    if (!text?.trim()) return NextResponse.json({ error: "No text provided" }, { status: 400 });

    const brandContext = buildBrandContext(workspace) + (await getBrandLearnings(supabase, workspace.id));
    const brief = await generateProspectBrief({
      pastedText: text,
      businessDescription: workspace.business_description ?? workspace.name,
      brandContext,
    });

    await recordAIOperation(workspace.id, supabase);

    // Format result as readable text
    const result = `PROSPECT SUMMARY
${brief.summary}

LIKELY PAIN POINTS
${brief.pain_points.map((p, i) => `${i + 1}. ${p}`).join("\n")}

OFFER ANGLE
${brief.suggested_offer_angle}

FIRST EMAIL
Subject: ${brief.first_email_draft.subject}

${brief.first_email_draft.body}

LIKELY OBJECTIONS
${brief.objections.map((o, i) => `${i + 1}. ${o}`).join("\n")}

FOLLOW-UP PLAN
${brief.follow_up_plan}`;

    return NextResponse.json({ result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}