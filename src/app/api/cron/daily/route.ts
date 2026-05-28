import { NextRequest, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"
import { generateDailyDigest, type CompetitorChangeSummary } from "@/lib/claude"

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createServiceClient()
  const { data: workspaces } = await supabase
    .from("workspaces")
    .select("*")
    .in("plan", ["starter", "growth", "scale"])

  const today = new Date().toISOString().split("T")[0]
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 3_600_000).toISOString()
  const oneDayAgo = new Date(Date.now() - 86_400_000).toISOString()

  let processed = 0
  let errors = 0

  for (const workspace of workspaces ?? []) {
    try {
      const [
        { data: hotWindowLeads },
        { data: scoredHotLeads },
        { data: stuckLeads },
        { data: campaigns },
        { count: pending },
        { data: competitorChangesRaw },
        { data: brandVoice },
        { count: newLearnings },
        { data: weeklyDeals },
      ] = await Promise.all([
        supabase.from("leads").select("*")
          .eq("workspace_id", workspace.id)
          .gte("hot_window_detected_at", fortyEightHoursAgo)
          .order("hot_window_detected_at", { ascending: false })
          .limit(5),
        supabase.from("leads").select("*")
          .eq("workspace_id", workspace.id)
          .gte("score", 70)
          .is("hot_window_detected_at", null)
          .order("score", { ascending: false })
          .limit(5),
        supabase.from("leads").select("*")
          .eq("workspace_id", workspace.id)
          .lt("last_contacted_at", sevenDaysAgo)
          .not("status", "in", '("closed_won","closed_lost")')
          .limit(10),
        supabase.from("campaigns").select("id, name, metrics")
          .eq("workspace_id", workspace.id)
          .eq("status", "active"),
        supabase.from("approval_queue").select("*", { count: "exact", head: true })
          .eq("workspace_id", workspace.id)
          .eq("status", "pending"),
        supabase.from("competitor_intel")
          .select("changes_from_last, counter_angles, competitors(name)")
          .eq("workspace_id", workspace.id)
          .gte("created_at", sevenDaysAgo)
          .not("changes_from_last", "is", null),
        supabase.from("brand_voice_scores")
          .select("score")
          .eq("workspace_id", workspace.id)
          .maybeSingle(),
        supabase.from("brand_learnings").select("*", { count: "exact", head: true })
          .eq("workspace_id", workspace.id)
          .gte("created_at", oneDayAgo),
        supabase.from("leads").select("deal_value_usd")
          .eq("workspace_id", workspace.id)
          .eq("status", "closed_won")
          .gte("closed_at", sevenDaysAgo),
      ])

      const combinedHotLeads = [...(hotWindowLeads ?? []), ...(scoredHotLeads ?? [])].slice(0, 5)

      const competitorChanges: CompetitorChangeSummary[] = (competitorChangesRaw ?? []).map((c) => {
        const competitor = c.competitors as unknown as { name?: string } | null
        return {
          competitor_name: competitor?.name ?? "Unknown",
          changes_from_last: c.changes_from_last as string,
          counter_angles: (c.counter_angles as string[] | null) ?? null,
        }
      })

      const weeklyRevenue = (weeklyDeals ?? []).reduce(
        (sum, l) => sum + ((l.deal_value_usd as number | null) ?? 0),
        0
      )

      const digest = await generateDailyDigest({
        workspace,
        hotLeads: combinedHotLeads as Parameters<typeof generateDailyDigest>[0]["hotLeads"],
        hotWindowLeads: (hotWindowLeads ?? []) as Parameters<typeof generateDailyDigest>[0]["hotWindowLeads"],
        stuckLeads: (stuckLeads ?? []) as Parameters<typeof generateDailyDigest>[0]["stuckLeads"],
        campaignPerformance: (campaigns ?? []).map((c) => ({
          name: c.name as string,
          metrics: (c.metrics as Parameters<typeof generateDailyDigest>[0]["campaignPerformance"][number]["metrics"]) ?? {
            sent: 0, opened: 0, clicked: 0, replied: 0, converted: 0,
          },
        })),
        pendingApprovals: pending ?? 0,
        recentActivities: 0,
        competitorChanges,
        brandVoiceScore: brandVoice?.score ?? 0,
        newBrandLearnings: newLearnings ?? 0,
        weeklyRevenueTracked: weeklyRevenue,
      })

      await supabase.from("daily_digests").upsert(
        { workspace_id: workspace.id, date: today, content: digest },
        { onConflict: "workspace_id,date" }
      )
      processed++
    } catch (e) {
      console.error(`Digest failed for workspace ${workspace.id}:`, e)
      errors++
    }
  }

  return NextResponse.json({ success: true, processed, errors })
}
