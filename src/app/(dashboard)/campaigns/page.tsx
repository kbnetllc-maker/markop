import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import Link from "next/link"
import { TrendingUp, Plus, Play, Pause, CheckCircle2 } from "lucide-react"

const STATUS_STYLES: Record<string, { color: string; bg: string; icon: typeof Play; badge: string }> = {
  active: { color: "var(--color-accent-2)", bg: "rgba(16,185,129,0.1)", icon: Play, badge: "badge badge-approved" },
  paused: { color: "var(--color-warning)", bg: "rgba(245,158,11,0.1)", icon: Pause, badge: "badge badge-pending" },
  completed: { color: "var(--color-text-muted)", bg: "var(--color-surface-2)", icon: CheckCircle2, badge: "badge badge-neutral" },
  draft: { color: "var(--color-accent)", bg: "rgba(99,102,241,0.1)", icon: TrendingUp, badge: "badge badge-info" },
}

export default async function CampaignsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const { data: campaigns } = await supabase
    .from("campaigns")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("created_at", { ascending: false })

  const grouped = {
    active: (campaigns ?? []).filter((c) => c.status === "active"),
    draft: (campaigns ?? []).filter((c) => c.status === "draft"),
    paused: (campaigns ?? []).filter((c) => c.status === "paused"),
    completed: (campaigns ?? []).filter((c) => c.status === "completed"),
  }

  return (
    <div className="page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.75rem" }}>
        <div className="page-header page-header--flush">
          <h1>Campaigns</h1>
          <p>{(campaigns ?? []).length} campaigns total</p>
        </div>
        <Link href="/command" className="btn btn-primary">
          <Plus size={13} /> New Campaign
        </Link>
      </div>

      {(campaigns ?? []).length === 0 ? (
        <div className="surface empty-state">
          <TrendingUp size={28} style={{ color: "var(--color-text-3)", margin: "0 auto 0.75rem" }} />
          <p style={{ marginBottom: "0.75rem" }}>No campaigns yet.</p>
          <Link href="/command" className="btn btn-primary btn-sm">Launch your first campaign →</Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
          {Object.entries(grouped).map(([status, items]) => {
            if (items.length === 0) return null
            const style = STATUS_STYLES[status] ?? STATUS_STYLES.draft
            const Icon = style.icon
            return (
              <div key={status}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                  <Icon size={14} style={{ color: style.color }} />
                  <h2 style={{ fontSize: "0.875rem", fontWeight: 600, textTransform: "capitalize", color: style.color }}>
                    {status} ({items.length})
                  </h2>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1rem" }}>
                  {items.map((campaign) => (
                    <Link
                      key={campaign.id}
                      href={`/campaigns/${campaign.id}`}
                      className="stat-card"
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                        <h3 style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{campaign.name}</h3>
                        <span className={style.badge}>{status}</span>
                      </div>
                      {campaign.target_audience && (
                        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>
                          → {campaign.target_audience}
                        </p>
                      )}
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                        {new Date(campaign.created_at).toLocaleDateString()}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}