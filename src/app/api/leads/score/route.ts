import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { scoreLead, recordAIOperation } from "@/lib/claude";
import { z } from "zod";

const schema = z.object({ lead_id: z.string().uuid() });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "lead_id required" }, { status: 400 });

  const { data: wu } = await supabase.from("workspace_users").select("workspaces(*)").eq("user_id", user.id).single();
  const workspace = (wu as unknown as { workspaces: Record<string, string> })?.workspaces as { id: string; business_description: string; name: string } | null;
  if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const [{ data: lead }, { data: activities }] = await Promise.all([
    supabase.from("leads").select("*").eq("id", parsed.data.lead_id).single(),
    supabase.from("lead_activities").select("*").eq("lead_id", parsed.data.lead_id)
      .order("created_at", { ascending: false }).limit(20),
  ]);
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  if (lead.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const result = await scoreLead({
    lead: lead as Parameters<typeof scoreLead>[0]["lead"],
    activities: (activities ?? []) as Parameters<typeof scoreLead>[0]["activities"],
    businessDescription: workspace.business_description ?? workspace.name,
  });

  await supabase.from("leads").update({
    score: result.score,
    score_breakdown: result.breakdown,
    updated_at: new Date().toISOString(),
  }).eq("id", parsed.data.lead_id);

  await recordAIOperation(workspace.id, supabase);
  return NextResponse.json(result);
}