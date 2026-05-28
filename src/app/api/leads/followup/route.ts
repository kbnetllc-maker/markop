import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { draftFollowUp, recordAIOperation } from "@/lib/claude";
import { getBrandLearnings } from "@/lib/brand-brain";
import { z } from "zod";

const schema = z.object({
  lead_id: z.string().uuid(),
  context: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "lead_id required" }, { status: 400 });

  const { data: wu } = await supabase.from("workspace_users").select("workspaces(*)").eq("user_id", user.id).single();
  const workspace = (wu as unknown as { workspaces: Record<string, string> })?.workspaces as { id: string; business_description: string } | null;
  if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const [{ data: lead }, { data: activities }] = await Promise.all([
    supabase.from("leads").select("*").eq("id", parsed.data.lead_id).single(),
    supabase.from("lead_activities").select("*").eq("lead_id", parsed.data.lead_id)
      .order("created_at", { ascending: false }).limit(10),
  ]);
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  if (lead.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const brandContext = await getBrandLearnings(supabase, workspace.id);

  const draft = await draftFollowUp({
    lead: lead as Parameters<typeof draftFollowUp>[0]["lead"],
    activities: (activities ?? []) as Parameters<typeof draftFollowUp>[0]["activities"],
    businessDescription: workspace.business_description,
    context: parsed.data.context,
    brandContext,
  });

  await supabase.from("approval_queue").insert({
    workspace_id: workspace.id,
    type: "email_draft",
    title: `Follow-up for ${lead.name}`,
    description: draft.reasoning,
    payload: { lead_id: parsed.data.lead_id, ...draft },
    related_lead_id: parsed.data.lead_id,
  });

  await recordAIOperation(workspace.id, supabase);
  return NextResponse.json(draft);
}