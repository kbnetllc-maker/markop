/**
 * GET /api/cron/weekly-digest
 * Runs every Sunday at 08:00 UTC (see vercel.json).
 *
 * For each workspace that has at least 1 brand learning in the past 7 days,
 * sends a "what MarkOp learned this week" email via Resend.
 * The email surfaces the invisible compound value users are building —
 * the main retention mechanism for Brand Brain.
 */

import { NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"
import { createServiceClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(req: NextRequest) {
  // Verify cron auth
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ skipped: "RESEND_API_KEY not configured" })
  }

  const supabase = createServiceClient()
  const resend = new Resend(process.env.RESEND_API_KEY)

  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000).toISOString()

  // Find workspaces that had brand brain activity this week
  const { data: activeWorkspaces } = await supabase
    .from("brand_learnings")
    .select("workspace_id")
    .gte("created_at", sevenDaysAgo)

  if (!activeWorkspaces?.length) {
    return NextResponse.json({ sent: 0, reason: "no_active_workspaces" })
  }

  const workspaceIds = Array.from(new Set(activeWorkspaces.map((r) => r.workspace_id)))

  let sent = 0
  const errors: string[] = []

  for (const workspaceId of workspaceIds) {
    try {
      // Gather this week's context in parallel
      const [
        { data: workspace },
        { data: newLearnings },
        { data: voiceScore },
        { count: totalLearnings },
        { data: recentDeals },
        { data: hotLeadsThisWeek },
      ] = await Promise.all([
        supabase.from("workspaces").select("name, owner_email, plan").eq("id", workspaceId).single(),
        supabase.from("brand_learnings").select("type, signal, weight").eq("workspace_id", workspaceId).gte("created_at", sevenDaysAgo).order("weight", { ascending: false }).limit(5),
        supabase.from("brand_voice_scores").select("score").eq("workspace_id", workspaceId).single(),
        supabase.from("brand_learnings").select("*", { count: "exact", head: true }).eq("workspace_id", workspaceId),
        supabase.from("leads").select("name, deal_value_usd, closed_at").eq("workspace_id", workspaceId).eq("status", "closed_won").gte("closed_at", sevenDaysAgo),
        supabase.from("leads").select("name").eq("workspace_id", workspaceId).gte("hot_window_detected_at", sevenDaysAgo),
      ])

      if (!workspace?.owner_email || workspace.plan === "trial") continue

      const weeklyRevenue = (recentDeals ?? []).reduce((sum, d) => sum + (d.deal_value_usd ?? 0), 0)
      const scoreVal = voiceScore?.score ?? 0
      const total = totalLearnings ?? 0
      const newCount = (newLearnings ?? []).length

      if (newCount === 0) continue // nothing to report

      const approveds = (newLearnings ?? []).filter((l) => l.type === "approved_pattern" || l.type === "winning_offer")
      const rejecteds = (newLearnings ?? []).filter((l) => l.type === "rejected_pattern" || l.type === "losing_offer")

      const doLines = approveds.slice(0, 3).map((l) => `<li style="margin-bottom:6px">✅ ${l.signal}</li>`).join("")
      const avoidLines = rejecteds.slice(0, 2).map((l) => `<li style="margin-bottom:6px">❌ ${l.signal}</li>`).join("")

      const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width" /></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f9f9f9;margin:0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;border:1px solid #eee;">
    <div style="background:#4f46e5;padding:24px 32px;">
      <p style="color:#c7d2fe;margin:0 0 4px;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;">MarkOp · Weekly Brand Brain</p>
      <h1 style="color:white;margin:0;font-size:22px;font-weight:700;">Your brain got smarter this week</h1>
    </div>
    <div style="padding:28px 32px;">
      <p style="color:#374151;font-size:15px;line-height:1.6;margin:0 0 20px;">
        Here's what MarkOp learned from your approved content and closed deals this week, ${workspace.name}.
      </p>

      ${doLines || avoidLines ? `
      <div style="background:#f8f7ff;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
        <p style="font-size:12px;font-weight:600;color:#4f46e5;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 10px;">This week's learnings</p>
        <ul style="margin:0;padding-left:16px;color:#374151;font-size:14px;line-height:1.6;">
          ${doLines}
          ${avoidLines}
        </ul>
      </div>` : ""}

      <div style="display:flex;gap:12px;margin-bottom:20px;">
        <div style="flex:1;background:#f0fdf4;border-radius:8px;padding:14px 16px;text-align:center;">
          <p style="font-size:28px;font-weight:700;color:#059669;margin:0">${scoreVal}</p>
          <p style="font-size:12px;color:#6b7280;margin:4px 0 0">Voice Score</p>
        </div>
        <div style="flex:1;background:#eff6ff;border-radius:8px;padding:14px 16px;text-align:center;">
          <p style="font-size:28px;font-weight:700;color:#3b82f6;margin:0">${total}</p>
          <p style="font-size:12px;color:#6b7280;margin:4px 0 0">Total learnings</p>
        </div>
        ${weeklyRevenue > 0 ? `
        <div style="flex:1;background:#fefce8;border-radius:8px;padding:14px 16px;text-align:center;">
          <p style="font-size:22px;font-weight:700;color:#d97706;margin:0">$${weeklyRevenue.toLocaleString()}</p>
          <p style="font-size:12px;color:#6b7280;margin:4px 0 0">Closed this week</p>
        </div>` : ""}
      </div>

      ${(hotLeadsThisWeek ?? []).length > 0 ? `
      <div style="background:#fff7ed;border-radius:8px;padding:14px 16px;margin-bottom:20px;">
        <p style="font-size:13px;color:#c2410c;font-weight:600;margin:0 0 4px;">🔥 ${(hotLeadsThisWeek ?? []).length} hot window${(hotLeadsThisWeek ?? []).length > 1 ? "s" : ""} detected this week</p>
        <p style="font-size:13px;color:#92400e;margin:0">${(hotLeadsThisWeek ?? []).slice(0, 3).map((l) => l.name).join(", ")} showed high engagement. Did you follow up?</p>
      </div>` : ""}

      <a href="${process.env.NEXT_PUBLIC_APP_URL}/brand-brain"
        style="display:block;text-align:center;background:#4f46e5;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
        View Brand Brain →
      </a>

      <p style="font-size:12px;color:#9ca3af;margin:20px 0 0;text-align:center;">
        MarkOp · You&rsquo;re receiving this because you have an active workspace.<br/>
        <a href="${process.env.NEXT_PUBLIC_APP_URL}/settings" style="color:#9ca3af;">Manage preferences</a>
      </p>
    </div>
  </div>
</body>
</html>`

      await resend.emails.send({
        from: `MarkOp <noreply@${process.env.RESEND_FROM_DOMAIN ?? "updates.markop.ai"}>`,
        to: workspace.owner_email,
        subject: `Your Brand Brain learned ${newCount} thing${newCount > 1 ? "s" : ""} this week`,
        html,
      })

      sent++
    } catch (err) {
      errors.push(`${workspaceId}: ${err instanceof Error ? err.message : "unknown"}`)
    }
  }

  return NextResponse.json({ sent, errors: errors.length ? errors : undefined })
}
