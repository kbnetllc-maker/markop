import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"

interface PipelineStage {
  id: string
  name: string
  position: number
  color?: string | null
}

interface PipelineLead {
  id: string
  name: string | null
  company: string | null
  score: number | null
  pipeline_stage_id: string | null
  pipeline_value: number | null
  hot_window_detected_at: string | null
}

const DEFAULT_STAGES = ["Prospect", "Qualified", "Proposal", "Negotiation", "Closed Won"]

function stageColor(i: number): string {
  const colors = [
    "var(--color-text-muted)",
    "var(--color-accent)",
    "var(--color-warning)",
    "var(--color-accent-2)",
    "#a855f7",
  ]
  return colors[i % colors.length]
}

export default async function PipelinePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const { data: stagesRaw } = await supabase
    .from("pipeline_stages")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("position", { ascending: true })

  const { data: leadsRaw } = await supabase
    .from("leads")
    .select("id, name, company, score, pipeline_stage_id, pipeline_value, hot_window_detected_at")
    .eq("workspace_id", workspace.id)

  const leads: PipelineLead[] = (leadsRaw ?? []) as PipelineLead[]

  const stageList: PipelineStage[] = (stagesRaw ?? []).length > 0
    ? (stagesRaw ?? []) as PipelineStage[]
    : DEFAULT_STAGES.map((name, i) => ({ id: name, name, position: i, color: stageColor(i) }))

  const leadsByStage: Record<string, PipelineLead[]> = Object.fromEntries(
    stageList.map((s) => [
      s.id,
      leads.filter((l) => l.pipeline_stage_id === s.id),
    ])
  )

  const unassigned = leads.filter((l) => !l.pipeline_stage_id)
  const totalValue = leads.reduce((acc: number, l: PipelineLead) => acc + (l.pipeline_value ?? 0), 0)

  return (
    <div className="page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.75rem" }}>
        <div className="page-header page-header--flush">
          <h1>Pipeline</h1>
          <p>{leads.length} leads · ${totalValue.toLocaleString()} pipeline value</p>
        </div>
        <Link href="/command" className="btn btn-ghost">
          <AlertTriangle size={12} style={{ color: "var(--color-warning)" }} /> Detect Leaks
        </Link>
      </div>

      <div style={{ display: "flex", gap: "1rem", overflowX: "auto", paddingBottom: "1rem" }}>
        {stageList.map((stage, i) => {
          const stageLeads: PipelineLead[] = leadsByStage[stage.id] ?? []
          const stageValue = stageLeads.reduce((a: number, l: PipelineLead) => a + (l.pipeline_value ?? 0), 0)
          const color = stageColor(i)
          return (
            <div
              key={stage.id}
              style={{ flexShrink: 0, width: "240px", display: "flex", flexDirection: "column", gap: "0.625rem" }}
            >
              <div style={{ padding: "0.875rem 0.75rem", borderBottom: `2px solid ${color}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{stage.name}</p>
                  <span style={{ fontSize: "0.7rem", background: "var(--color-surface-2)", padding: "0.15rem 0.4rem", borderRadius: "4px", color: "var(--color-text-muted)" }}>
                    {stageLeads.length}
                  </span>
                </div>
                {stageValue > 0 && (
                  <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "0.125rem" }}>
                    ${stageValue.toLocaleString()}
                  </p>
                )}
              </div>

              {stageLeads.map((lead) => (
                <Link key={lead.id} href={`/leads/${lead.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div className="surface" style={{ padding: "0.875rem", cursor: "pointer" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", flexWrap: "wrap" }}>
                      <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>{lead.name}</p>
                      {lead.hot_window_detected_at && (
                        <span style={{ fontSize: "0.55rem", padding: "0.1rem 0.3rem", background: "rgba(244,63,94,0.15)", color: "var(--color-danger)", borderRadius: "3px", fontWeight: 700 }}>🔥</span>
                      )}
                    </div>
                    {lead.company && (
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.2rem" }}>
                        {lead.company}
                      </p>
                    )}
                    {lead.score != null && (
                      <div style={{ marginTop: "0.5rem" }}>
                        <div style={{ height: "3px", background: "var(--color-surface-2)", borderRadius: "2px", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${lead.score}%`,
                              height: "100%",
                              background: lead.score >= 75 ? "var(--color-accent-2)" : lead.score >= 50 ? "var(--color-warning)" : "var(--color-danger)",
                              borderRadius: "2px",
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </Link>
              ))}

              {stageLeads.length === 0 && (
                <div style={{ padding: "1.5rem", textAlign: "center", border: "1px dashed var(--color-border)", borderRadius: "8px", color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
                  No leads
                </div>
              )}
            </div>
          )
        })}

        {unassigned.length > 0 && (
          <div style={{ flexShrink: 0, width: "240px" }}>
            <div style={{ padding: "0.875rem 0.75rem", borderBottom: "2px solid var(--color-border)", marginBottom: "0.625rem" }}>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--color-text-muted)" }}>
                Unassigned ({unassigned.length})
              </p>
            </div>
            {unassigned.map((lead) => (
              <Link key={lead.id} href={`/leads/${lead.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div className="surface" style={{ padding: "0.875rem", marginBottom: "0.625rem", cursor: "pointer" }}>
                  <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                    {lead.name}
                  </p>
                  {lead.company && (
                    <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.2rem" }}>
                      {lead.company}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}