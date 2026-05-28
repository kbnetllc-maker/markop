"use client"
import { useState } from "react"
import { Check, X, ChevronDown, ChevronUp, AlertTriangle, Info, TrendingUp, Mail, Zap, FileText, Package, Brain, Flame, Target } from "lucide-react"
import type { ApprovalItem } from "@/lib/types"

const TYPE_META: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  email_draft:       { icon: Mail,        label: "Email draft",     color: "#6366f1" },
  campaign_launch:   { icon: TrendingUp,  label: "Campaign",        color: "#10b981" },
  follow_up:         { icon: Zap,         label: "Follow-up",       color: "#f59e0b" },
  status_change:     { icon: FileText,    label: "Status change",   color: "#94a3b8" },
  offer_variants:    { icon: Target,      label: "Offer variants",  color: "#8b5cf6" },
  campaign_kit:      { icon: Package,     label: "Campaign kit",    color: "#0ea5e9" },
  competitive_intel: { icon: Brain,       label: "Intel update",    color: "#f59e0b" },
  hot_lead_alert:    { icon: Flame,       label: "Hot lead",        color: "#f43f5e" },
  ad_copy:           { icon: Zap,         label: "Ad copy",         color: "#8b5cf6" },
}

const DEFAULT_META = { icon: Info, label: "Action", color: "#94a3b8" }

const RISK_BADGE: Record<string, string> = {
  high:   "badge badge-high",
  medium: "badge badge-medium",
  low:    "badge badge-low",
}

export default function ApprovalQueue({ items }: { items: ApprovalItem[] }) {
  const [list, setList] = useState(items)
  const [loading, setLoading] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  async function act(id: string, action: "approve" | "reject") {
    setLoading(id)
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      })
      if (!res.ok) throw new Error("Failed")
      setList((p) => p.filter((i) => i.id !== id))
    } catch {
      // keep in list on error
    } finally {
      setLoading(null)
    }
  }

  function toggle(id: string) {
    setExpanded((prev) => (prev === id ? null : id))
  }

  return (
    <div className="surface" style={{ padding: "1.25rem" }}>
      <div className="flex items-center justify-between" style={{ marginBottom: "1rem" }}>
        <span className="section-title">Pending Approvals</span>
        {list.length > 0 && (
          <span className="badge badge-medium">{list.length}</span>
        )}
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <div
            className="flex items-center justify-center rounded-full mx-auto mb-3"
            style={{ width: "36px", height: "36px", background: "rgba(16,185,129,0.1)" }}
          >
            <Check size={16} style={{ color: "var(--color-accent-2)" }} />
          </div>
          <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>All clear</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {list.map((item) => {
            const meta = TYPE_META[item.type] ?? DEFAULT_META
            const Icon = meta.icon
            const isExpanded = expanded === item.id
            const isLoading = loading === item.id
            const payload = item.payload as Record<string, unknown>
            const riskLevel = (payload?.risk_level as string) ?? "low"
            const reasoning = payload?.reasoning as string | undefined
            const expectedOutcome = payload?.expected_outcome as string | undefined

            return (
              <div
                key={item.id}
                className="approval-pending fade-in"
                style={{
                  background: "var(--color-surface-2)",
                  borderRadius: "6px",
                  overflow: "hidden",
                  border: "1px solid var(--color-border)",
                  borderLeft: `3px solid ${meta.color}`,
                }}
              >
                {/* Header row */}
                <button
                  onClick={() => toggle(item.id)}
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon size={13} style={{ color: meta.color, marginTop: "2px", flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex items-center justify-between gap-2">
                        <span style={{ fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.35, color: "var(--color-text)" }}>
                          {item.title}
                        </span>
                        {isExpanded
                          ? <ChevronUp size={11} style={{ color: "var(--color-text-3)", flexShrink: 0 }} />
                          : <ChevronDown size={11} style={{ color: "var(--color-text-3)", flexShrink: 0 }} />
                        }
                      </div>
                      <div className="flex items-center gap-1.5" style={{ marginTop: "0.25rem" }}>
                        <span style={{ fontSize: "0.6875rem", color: "var(--color-text-3)", fontWeight: 500 }}>
                          {meta.label.toUpperCase()}
                        </span>
                        {riskLevel !== "low" && (
                          <>
                            <span style={{ color: "var(--color-text-3)", fontSize: "0.6875rem" }}>·</span>
                            <span className={RISK_BADGE[riskLevel] ?? "badge badge-info"}>
                              {riskLevel} risk
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div style={{ padding: "0 0.75rem 0.75rem", borderTop: "1px solid var(--color-border-subtle)" }}>
                    {item.description && (
                      <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", lineHeight: 1.6, marginTop: "0.625rem", marginBottom: "0.5rem" }}>
                        {item.description}
                      </p>
                    )}
                    {reasoning && (
                      <div className="flex gap-2" style={{ padding: "0.5rem", background: "rgba(99,102,241,0.07)", borderRadius: "4px", marginBottom: "0.375rem" }}>
                        <Info size={11} style={{ color: "var(--color-accent)", marginTop: "2px", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>{reasoning}</p>
                      </div>
                    )}
                    {expectedOutcome && (
                      <div className="flex gap-2" style={{ padding: "0.5rem", background: "rgba(16,185,129,0.07)", borderRadius: "4px", marginBottom: "0.375rem" }}>
                        <TrendingUp size={11} style={{ color: "var(--color-accent-2)", marginTop: "2px", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>{expectedOutcome}</p>
                      </div>
                    )}
                    {riskLevel === "high" && (
                      <div className="flex gap-2" style={{ padding: "0.5rem", background: "rgba(244,63,94,0.07)", borderRadius: "4px", marginBottom: "0.5rem" }}>
                        <AlertTriangle size={11} style={{ color: "var(--color-danger)", marginTop: "2px", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-danger)", lineHeight: 1.5 }}>Review carefully — this action has high risk.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-1.5" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <button
                    onClick={() => act(item.id, "approve")}
                    disabled={isLoading}
                    className="btn btn-success btn-sm"
                    style={{ flex: 1 }}
                  >
                    {isLoading ? <span className="spinner" style={{ width: "11px", height: "11px" }} /> : <Check size={11} />}
                    Approve
                  </button>
                  <button
                    onClick={() => act(item.id, "reject")}
                    disabled={isLoading}
                    className="btn btn-ghost btn-sm"
                  >
                    <X size={11} />
                    Reject
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
