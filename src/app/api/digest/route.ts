import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateDailyDigest } from "@/lib/claude";
import type { Workspace } from "@/lib/types";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: wu } = await supabase.from("workspace_users").select("workspaces(*)").eq("user_id", user.id).single();
  const workspace = (wu as unknown as { workspaces: Workspace })?.workspaces;
  if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const today = new Date().toISOString().split("T")[0];
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const [{ data: hotLeads }, { data: stuckLeads }, { data: campaigns }, { count: pending }] =
    await Promise.all([
      supabase.from("leads").select("*").eq("workspace_id", workspace.id).gte("score", 70).order("score", { ascending: false }).limit(5),
      supabase.from("leads").select("*").eq("workspace_id", workspace.id).lt("last_contacted_at", sevenDaysAgo).not("status", "in", '("closed_won","closed_lost")').limit(10),
      supabase.from("campaigns").select("*").eq("workspace_id", workspace.id).eq("status", "active"),
      supabase.from("approval_queue").select("*", { count: "exact", head: true }).eq("workspace_id", workspace.id).eq("status", "pending"),
    ]);

  const digest = await generateDailyDigest({
    workspace,
    hotLeads: (hotLeads ?? []) as Parameters<typeof generateDailyDigest>[0]["hotLeads"],
    stuckLeads: (stuckLeads ?? []) as Parameters<typeof generateDailyDigest>[0]["stuckLeads"],
    campaignPerformance: (campaigns ?? []).map((c) => ({ name: c.name, metrics: c.metrics ?? { sent: 0, opened: 0, clicked: 0, replied: 0, converted: 0 } })),
    pendingApprovals: pending ?? 0,
    recentActivities: 0,
  });

  await supabase.from("daily_digests").upsert({ workspace_id: workspace.id, date: today, content: digest }, { onConflict: "workspace_id,date" });
  return NextResponse.json(digest);
}