import { createClient } from "@/lib/supabase/server"
import { redirect, notFound } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import { ArrowLeft, Mail, Building2, TrendingUp } from "lucide-react"
import ScoreButton from "./ScoreButton"
import FollowUpButton from "./FollowUpButton"
import CloseWonButton from "./CloseWonButton"
import LogCallSection from "./LogCallSection"

export default async function LeadDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const [{ data: lead }, { data: activities }] = await Promise.all([
    supabase
      .from("leads")
      .select("*")
      .eq("id", params.id)
      .eq("workspace_id", workspace.id)
      .single(),
    supabase
      .from("lead_activities")
      .select("*")
      .eq("lead_id", params.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ])

  if (!lead) notFound()

  const scoreBreakdown = lead.score_breakdown as Record<string, unknown> | null

  return (
    <div style={{ padding: "2rem", maxWidth: "900px" }}>
      <a
        href="/leads"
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
        <ArrowLeft size={14} /> Leads
      </a>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "1.5rem", alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Header */}
          <div className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <h1 style={{ fontSize: "1.375rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                  {lead.name}
                </h1>
                {lead.title && (
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", marginBottom: "0.125rem" }}>
                    {lead.title}
                  </p>
                )}
                {lead.company && (
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    <Building2 size={12} /> {lead.company}
                  </p>
                )}
              </div>
              {lead.score != null && (
                <div
                  style={{
                    padding: "0.5rem 1rem",
                    background: lead.score >= 75 ? "rgba(16,185,129,0.1)" : lead.score >= 50 ? "rgba(245,158,11,0.1)" : "rgba(244,63,94,0.1)",
                    borderRadius: "8px",
                    textAlign: "center",
                  }}
                >
                  <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginBottom: "0.125rem" }}>AI Score</p>
                  <p
                    style={{
                      fontSize: "1.5rem",
                      fontWeight: 700,
                      color: lead.score >= 75 ? "var(--color-accent-2)" : lead.score >= 50 ? "var(--color-warning)" : "var(--color-danger)",
                    }}
                  >
                    {lead.score}
                  </p>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              {lead.email && (
                <a
                  href={`mailto:${lead.email}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.3rem",
                    fontSize: "0.8125rem",
                    color: "var(--color-accent)",
                    textDecoration: "none",
                  }}
                >
                  <Mail size={12} /> {lead.email}
                </a>
              )}
            </div>
          </div>

          {/* Score breakdown */}
          {scoreBreakdown && (
            <div className="surface" style={{ padding: "1.5rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <TrendingUp size={16} style={{ color: "var(--color-accent)" }} />
                Score Breakdown
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {Object.entries(scoreBreakdown).map(([key, val]) => (
                  <div
                    key={key}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.6rem 0.75rem",
                      background: "var(--color-surface-2)",
                      borderRadius: "6px",
                      fontSize: "0.875rem",
                    }}
                  >
                    <span style={{ textTransform: "capitalize" }}>{key.replace(/_/g, " ")}</span>
                    <span style={{ color: "var(--color-text-muted)" }}>{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <LogCallSection leadId={lead.id} />

          {/* Activity */}
          {(activities ?? []).length > 0 && (
            <div className="surface" style={{ padding: "1.5rem" }}>
              <h2 className="section-title" style={{ marginBottom: "1.25rem" }}>Activity</h2>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {(activities ?? []).map((act, idx) => (
                  <div
                    key={act.id}
                    style={{
                      display: "flex",
                      gap: "0.875rem",
                      paddingBottom: idx < (activities ?? []).length - 1 ? "1rem" : 0,
                      position: "relative",
                    }}
                  >
                    {/* Timeline line */}
                    {idx < (activities ?? []).length - 1 && (
                      <div style={{
                        position: "absolute",
                        left: "3px",
                        top: "14px",
                        bottom: 0,
                        width: "1px",
                        background: "var(--color-border)",
                      }} />
                    )}
                    <div className="activity-dot" style={{ marginTop: "5px", position: "relative", zIndex: 1 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex items-center gap-2" style={{ marginBottom: "0.2rem" }}>
                        <p style={{ fontSize: "0.8125rem", fontWeight: 600, textTransform: "capitalize" }}>
                          {act.type.replace(/_/g, " ")}
                        </p>
                        <span style={{ fontSize: "0.7rem", color: "var(--color-text-3)" }}>
                          {new Date(act.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {act.description && (
                        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", lineHeight: 1.55 }}>{act.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar actions */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="surface" style={{ padding: "1.25rem" }}>
            <h3 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "1rem" }}>AI Actions</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              <ScoreButton leadId={lead.id} />
              <FollowUpButton leadId={lead.id} leadName={lead.name} />
              <CloseWonButton leadId={lead.id} leadName={lead.name} currentStatus={lead.status} />
            </div>
          </div>

          <div className="surface" style={{ padding: "1.25rem" }}>
            <h3 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.875rem" }}>Details</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {[
                { label: "Status", value: lead.status },
                { label: "Source", value: lead.source },
              ]
                .filter((d) => d.value)
                .map((d) => (
                  <div key={d.label} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                    <span style={{ color: "var(--color-text-muted)" }}>{d.label}</span>
                    <span style={{ textTransform: "capitalize" }}>{d.value}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}