import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import AnalyticsCharts from "./AnalyticsCharts"

export default async function AnalyticsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const [{ data: leads }, { data: campaigns }, { data: approvals }, { data: closedDeals }, { data: campaignRevenue }] = await Promise.all([
    supabase
      .from("leads")
      .select("id, score, status, created_at")
      .eq("workspace_id", workspace.id)
      .gte("created_at", thirtyDaysAgo.toISOString()),
    supabase
      .from("campaigns")
      .select("id, name, status, created_at")
      .eq("workspace_id", workspace.id),
    supabase
      .from("approval_queue")
      .select("id, type, status, created_at")
      .eq("workspace_id", workspace.id),
    supabase
      .from("leads")
      .select("deal_value_usd, closed_at")
      .eq("workspace_id", workspace.id)
      .eq("status", "closed_won"),
    supabase
      .from("campaign_revenue")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("revenue_usd", { ascending: false })
      .limit(5),
  ])

  const PLAN_COST: Record<string, number> = { trial: 0, starter: 79, growth: 179, scale: 349 }
  const monthlyPlanCost = PLAN_COST[workspace.plan] ?? 0
  const quarterStart = new Date()
  quarterStart.setMonth(Math.floor(quarterStart.getMonth() / 3) * 3, 1)
  quarterStart.setHours(0, 0, 0, 0)
  const deals = (closedDeals ?? []) as Array<{ deal_value_usd: number | null; closed_at: string | null }>
  const totalRevenue = deals.reduce((s, d) => s + (d.deal_value_usd ?? 0), 0)
  const totalDeals = deals.length
  const quarterRevenue = deals
    .filter((d) => d.closed_at && new Date(d.closed_at) >= quarterStart)
    .reduce((s, d) => s + (d.deal_value_usd ?? 0), 0)
  const roi = monthlyPlanCost > 0
    ? `${Math.round(quarterRevenue / (monthlyPlanCost * 3))}:1`
    : "N/A"

  const leadsOverTime = buildLeadsOverTime(leads ?? [])
  const scoreDistribution = buildScoreDistribution(leads ?? [])
  const approvalStats = buildApprovalStats(approvals ?? [])

  return (
    <div className="page">
      <div className="page-header">
        <h1>Analytics</h1>
        <p>Last 30 days</p>
      </div>

      {/* Revenue summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1rem", marginBottom: "1.5rem" }}>
        {[
          { label: "Total Revenue Tracked", value: `$${totalRevenue.toLocaleString()}`, sub: `${totalDeals} deals` },
          { label: "This Quarter", value: `$${quarterRevenue.toLocaleString()}`, sub: `since ${quarterStart.toLocaleDateString()}` },
          { label: "ROI This Quarter", value: roi, sub: "revenue per $1 of plan cost" },
          { label: "Plan Cost", value: `$${monthlyPlanCost}/mo`, sub: `$${monthlyPlanCost * 3} this quarter` },
        ].map((s) => (
          <div key={s.label} className="metric-tile">
            <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "0.4rem" }}>
              {s.label}
            </p>
            <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{s.value}</p>
            <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "0.25rem" }}>{s.sub}</p>
          </div>
        ))}
      </div>

      {(campaignRevenue ?? []).length > 0 && (
        <div className="surface" style={{ padding: "1.25rem", marginBottom: "1.5rem" }}>
          <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "0.75rem" }}>
            Top Campaigns by Revenue
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {(campaignRevenue ?? []).map((c) => (
              <div key={c.campaign_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem 0.75rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
                <div>
                  <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>{c.campaign_name ?? "Unnamed"}</p>
                  <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>{c.deals_closed} deals · {c.total_leads} leads</p>
                </div>
                <p style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-accent-2)" }}>${c.revenue_usd.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Activity stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1rem", marginBottom: "2rem" }}>
        {[
          { label: "New Leads", value: (leads ?? []).length },
          { label: "Active Campaigns", value: (campaigns ?? []).filter((c) => c.status === "active").length },
          { label: "Approvals Processed", value: (approvals ?? []).filter((a) => a.status !== "pending").length },
          { label: "AI Ops Used", value: `${workspace.ai_ops_used}` },
        ].map((s) => (
          <div key={s.label} className="metric-tile">
            <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
              {s.label}
            </p>
            <p style={{ fontSize: "1.875rem", fontWeight: 700 }}>{s.value}</p>
          </div>
        ))}
      </div>

      <AnalyticsCharts
        leadsOverTime={leadsOverTime}
        scoreDistribution={scoreDistribution}
        approvalStats={approvalStats}
      />
    </div>
  )
}

function buildLeadsOverTime(leads: Array<{ created_at: string }>) {
  const map: Record<string, number> = {}
  leads.forEach((l) => {
    const day = l.created_at.slice(0, 10)
    map[day] = (map[day] ?? 0) + 1
  })
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }))
}

function buildScoreDistribution(leads: Array<{ score: number | null }>) {
  const buckets = [
    { label: "0-24", min: 0, max: 24 },
    { label: "25-49", min: 25, max: 49 },
    { label: "50-74", min: 50, max: 74 },
    { label: "75-100", min: 75, max: 100 },
  ]
  return buckets.map((b) => ({
    label: b.label,
    count: leads.filter((l) => l.score != null && l.score >= b.min && l.score <= b.max).length,
  }))
}

function buildApprovalStats(approvals: Array<{ status: string }>) {
  const pending = approvals.filter((a) => a.status === "pending").length
  const approved = approvals.filter((a) => a.status === "approved").length
  const rejected = approvals.filter((a) => a.status === "rejected").length
  return [
    { label: "Pending", count: pending, color: "var(--color-warning)" },
    { label: "Approved", count: approved, color: "var(--color-accent-2)" },
    { label: "Rejected", count: rejected, color: "var(--color-danger)" },
  ]
}