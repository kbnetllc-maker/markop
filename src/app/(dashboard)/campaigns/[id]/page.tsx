import { createClient } from "@/lib/supabase/server"
import { redirect, notFound } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import Link from "next/link"
import { ArrowLeft, BarChart2 } from "lucide-react"
import OfferTestSection from "./OfferTestSection"

const CAMPAIGN_BADGE: Record<string, string> = {
  active: "badge-approved",
  paused: "badge-pending",
  draft: "badge-info",
  completed: "badge-neutral",
}

export default async function CampaignDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", params.id)
    .eq("workspace_id", workspace.id)
    .single()

  if (!campaign) notFound()

  const strategy = campaign.strategy as Record<string, unknown> | null
  const assets = campaign.assets as Record<string, unknown> | null

  return (
    <div className="page-md">
      <Link
        href="/campaigns"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          fontSize: "0.8125rem",
          color: "var(--color-text-muted)",
          textDecoration: "none",
          marginBottom: "1.5rem",
        }}
      >
        <ArrowLeft size={14} /> Campaigns
      </Link>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.75rem" }}>
        <div className="page-header page-header--flush">
          <h1>{campaign.name}</h1>
          <p>{campaign.target_audience ?? "No audience set"} · Created {new Date(campaign.created_at).toLocaleDateString()}</p>
        </div>
        <span className={`badge ${CAMPAIGN_BADGE[campaign.status] ?? "badge-neutral"}`} style={{ textTransform: "capitalize" }}>
          {campaign.status}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {/* Strategy */}
        {strategy && (
          <div className="surface" style={{ padding: "1.5rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1.25rem" }}>Campaign Strategy</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              {Object.entries(strategy).map(([key, val]) => (
                <div key={key} style={{ background: "var(--color-surface-2)", padding: "0.875rem", borderRadius: "6px" }}>
                  <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.4rem" }}>
                    {key.replace(/_/g, " ")}
                  </p>
                  <p style={{ fontSize: "0.875rem" }}>
                    {Array.isArray(val) ? val.join(", ") : String(val)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Assets */}
        {assets && (
          <div className="surface" style={{ padding: "1.5rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1.25rem" }}>Campaign Assets</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {Object.entries(assets).map(([key, val]) => (
                <div key={key}>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                    {key.replace(/_/g, " ")}
                  </p>
                  {typeof val === "string" ? (
                    <div
                      style={{
                        padding: "0.875rem",
                        background: "var(--color-surface-2)",
                        borderRadius: "6px",
                        fontSize: "0.875rem",
                        lineHeight: 1.7,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {val}
                    </div>
                  ) : Array.isArray(val) ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {(val as unknown[]).map((item, i) => (
                        <div
                          key={i}
                          style={{
                            padding: "0.75rem",
                            background: "var(--color-surface-2)",
                            borderRadius: "6px",
                            fontSize: "0.875rem",
                          }}
                        >
                          {typeof item === "object" ? JSON.stringify(item, null, 2) : String(item)}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        )}

        <OfferTestSection campaignId={campaign.id} />

        {/* Analyze button */}
        <div className="surface" style={{ padding: "1.5rem", textAlign: "center" }}>
          <BarChart2 size={24} style={{ color: "var(--color-text-muted)", margin: "0 auto 0.75rem" }} />
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", marginBottom: "1rem" }}>
            Run AI analysis to get performance insights and recommendations.
          </p>
          <button type="button" className="btn btn-primary">Analyze Performance</button>
        </div>
      </div>
    </div>
  )
}