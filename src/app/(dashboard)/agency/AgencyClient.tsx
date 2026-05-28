"use client"

import { useState } from "react"
import { Building2, Users, ClipboardList, FileText, X, BookTemplate } from "lucide-react"

interface AgencyWorkspace {
  id: string
  name: string
  client_name: string | null
  plan: string
  ai_ops_used: number
  ai_ops_limit: number
  created_at: string
  lead_count: number
  pending_approvals: number
}

interface Template {
  id: string
  name: string
  industry: string | null
  description: string | null
  use_count: number
  created_at: string
}

interface ReportResult {
  workspace_name: string
  period: string
  metrics: {
    new_leads: number
    deals_closed: number
    revenue_tracked: number
    active_campaigns: number
  }
  narrative: string
}

export default function AgencyClient({
  agency,
  workspaces,
  templates,
}: {
  agency: { id: string; name: string; brand_color: string | null }
  workspaces: AgencyWorkspace[]
  templates: Template[]
}) {
  const [reportOpen, setReportOpen] = useState<{ workspaceId: string; loading: boolean; result: ReportResult | null; error: string | null } | null>(null)

  async function generateReport(workspaceId: string, period: "30d" | "90d" = "30d") {
    setReportOpen({ workspaceId, loading: true, result: null, error: null })
    try {
      const res = await fetch("/api/agency/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspace_id: workspaceId, period }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed")
      setReportOpen({ workspaceId, loading: false, result: data, error: null })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed"
      setReportOpen({ workspaceId, loading: false, result: null, error: msg })
    }
  }

  return (
    <div style={{ padding: "2rem", maxWidth: "1200px" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Building2 size={20} style={{ color: agency.brand_color ?? "var(--color-accent)" }} />
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>{agency.name} — Agency Dashboard</h1>
        </div>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", marginTop: "0.25rem" }}>
          {workspaces.length} client workspace{workspaces.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="surface" style={{ overflow: "hidden", marginBottom: "1.5rem" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
              {["Client", "Plan", "Leads", "Pending", "AI Ops", "Actions"].map((h) => (
                <th key={h} style={{ padding: "0.875rem 1rem", textAlign: "left", fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--color-text-muted)", fontWeight: 600 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {workspaces.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: "2.5rem", textAlign: "center", color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                  No clients yet. Add a client workspace to get started.
                </td>
              </tr>
            ) : (
              workspaces.map((w) => (
                <tr key={w.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td style={{ padding: "0.875rem 1rem" }}>
                    <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>{w.client_name ?? w.name}</p>
                    <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>{w.name}</p>
                  </td>
                  <td style={{ padding: "0.875rem 1rem", fontSize: "0.8125rem", textTransform: "capitalize" }}>{w.plan}</td>
                  <td style={{ padding: "0.875rem 1rem", fontSize: "0.8125rem" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <Users size={11} style={{ color: "var(--color-text-muted)" }} /> {w.lead_count}
                    </span>
                  </td>
                  <td style={{ padding: "0.875rem 1rem", fontSize: "0.8125rem" }}>
                    {w.pending_approvals > 0 ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", color: "var(--color-warning)" }}>
                        <ClipboardList size={11} /> {w.pending_approvals}
                      </span>
                    ) : (
                      <span style={{ color: "var(--color-text-muted)" }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: "0.875rem 1rem", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                    {w.ai_ops_used} / {w.ai_ops_limit}
                  </td>
                  <td style={{ padding: "0.875rem 1rem" }}>
                    <button
                      onClick={() => generateReport(w.id, "30d")}
                      style={{ padding: "0.4rem 0.75rem", background: "var(--color-surface-2)", border: "1px solid var(--color-border)", borderRadius: "5px", color: "var(--color-text)", fontSize: "0.75rem", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                    >
                      <FileText size={11} /> Report
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Templates */}
      <div className="surface" style={{ padding: "1.25rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
          <BookTemplate size={14} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "0.875rem", fontWeight: 600 }}>Campaign Templates</h2>
        </div>
        {templates.length === 0 ? (
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>No templates yet. Save a campaign as a template to reuse across clients.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.5rem" }}>
            {templates.map((t) => (
              <div key={t.id} style={{ padding: "0.75rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
                <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>{t.name}</p>
                {t.industry && <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "0.15rem" }}>{t.industry} · used {t.use_count}×</p>}
                {t.description && <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", marginTop: "0.4rem" }}>{t.description}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report modal */}
      {reportOpen && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: "2rem" }}
          onClick={() => setReportOpen(null)}
        >
          <div className="surface" onClick={(e) => e.stopPropagation()} style={{ width: "640px", maxWidth: "100%", maxHeight: "80vh", overflow: "auto", padding: "1.5rem", position: "relative" }}>
            <button onClick={() => setReportOpen(null)} style={{ position: "absolute", top: "0.75rem", right: "0.75rem", background: "transparent", border: "none", color: "var(--color-text-muted)", cursor: "pointer" }}>
              <X size={16} />
            </button>
            {reportOpen.loading && <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>Generating report…</p>}
            {reportOpen.error && <p style={{ color: "var(--color-danger)", fontSize: "0.875rem" }}>{reportOpen.error}</p>}
            {reportOpen.result && (
              <>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "0.5rem" }}>
                  {reportOpen.result.workspace_name} — {reportOpen.result.period.toUpperCase()} Report
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem", marginBottom: "1rem" }}>
                  {[
                    { label: "New leads", value: reportOpen.result.metrics.new_leads },
                    { label: "Deals closed", value: reportOpen.result.metrics.deals_closed },
                    { label: "Revenue", value: `$${reportOpen.result.metrics.revenue_tracked.toLocaleString()}` },
                    { label: "Active campaigns", value: reportOpen.result.metrics.active_campaigns },
                  ].map((m) => (
                    <div key={m.label} style={{ padding: "0.625rem", background: "var(--color-surface-2)", borderRadius: "6px", textAlign: "center" }}>
                      <p style={{ fontSize: "1rem", fontWeight: 700 }}>{m.value}</p>
                      <p style={{ fontSize: "0.65rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{m.label}</p>
                    </div>
                  ))}
                </div>
                <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: "0.875rem", color: "var(--color-text-2)", lineHeight: 1.6 }}>
                  {reportOpen.result.narrative}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
