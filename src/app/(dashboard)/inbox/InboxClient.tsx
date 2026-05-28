"use client"

import { useState } from "react"
import { Check, X, Mail, TrendingUp, Zap, Clock, Info, ChevronDown, ChevronUp, AlertTriangle, Eye, Flame, Beaker, FileText, Send, Megaphone, Pencil } from "lucide-react"

interface ApprovalItem {
  id: string
  type: string
  title: string
  description: string | null
  payload: Record<string, unknown> | null
  status: string
  approved_at: string | null
  created_at: string
}

const TYPE_ICONS: Record<string, React.ElementType> = {
  email_draft: Mail,
  campaign_launch: TrendingUp,
  follow_up: Zap,
  campaign_kit: TrendingUp,
  social_post: Send,
  ad_copy: Megaphone,
  pipeline_analysis: TrendingUp,
  competitive_intel: Eye,
  hot_lead_alert: Flame,
  offer_variants: Beaker,
  client_report: FileText,
  default: Zap,
}

const TYPE_LABEL: Record<string, string> = {
  email_draft: "Email draft",
  campaign_launch: "Campaign launch",
  follow_up: "Follow-up",
  campaign_kit: "Campaign kit",
  social_post: "Social post",
  ad_copy: "Ad copy",
  pipeline_analysis: "Pipeline analysis",
  competitive_intel: "Competitor change",
  hot_lead_alert: "Hot lead alert",
  offer_variants: "Offer test",
  client_report: "Client report",
}

const TYPE_ACCENT: Record<string, string> = {
  hot_lead_alert: "var(--color-danger)",
  competitive_intel: "var(--color-warning)",
  offer_variants: "var(--color-accent)",
  client_report: "var(--color-accent-2)",
}

const STATUS_COLORS: Record<string, string> = {
  pending: "var(--color-warning)",
  approved: "var(--color-accent-2)",
  rejected: "var(--color-danger)",
}

const RISK_CLASS: Record<string, string> = {
  high: "badge badge-high",
  medium: "badge badge-medium",
  low: "badge badge-low",
}

export default function InboxClient({ items }: { items: ApprovalItem[] }) {
  const [list, setList] = useState(items)
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all")
  const [expanded, setExpanded] = useState<string | null>(null)
  // Tracks which hot-lead-alert item is generating a draft reply
  const [draftingReply, setDraftingReply] = useState<string | null>(null)
  // Tracks which items already have a draft reply queued (shown as success)
  const [repliesQueued, setRepliesQueued] = useState<Set<string>>(new Set())

  async function draftReply(itemId: string, leadId: string) {
    setDraftingReply(itemId)
    try {
      await fetch("/api/leads/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: leadId,
          context: "hot_window_reply",
        }),
      })
      setRepliesQueued((prev) => new Set(prev).add(itemId))
    } catch {
      // fail silently — inbox will show the draft when refreshed
    } finally {
      setDraftingReply(null)
    }
  }

  async function act(id: string, action: "approve" | "reject") {
    setLoading(id)
    setError(null)
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Action failed")
      }
      setList((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, status: action === "approve" ? "approved" : "rejected" }
            : item
        )
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(null)
    }
  }

  function toggle(id: string) {
    setExpanded((prev) => (prev === id ? null : id))
  }

  const filtered = list.filter((i) => filter === "all" || i.status === filter)
  const pendingCount = list.filter((i) => i.status === "pending").length

  return (
    <div>
      {/* Filter tabs */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}>
        {(["all", "pending", "approved", "rejected"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "0.4rem 0.875rem",
              background: filter === f ? "var(--color-accent)" : "var(--color-surface)",
              border: `1px solid ${filter === f ? "var(--color-accent)" : "var(--color-border)"}`,
              borderRadius: "6px",
              color: filter === f ? "white" : "var(--color-text-muted)",
              cursor: "pointer",
              fontSize: "0.8125rem",
              fontWeight: filter === f ? 600 : 400,
              textTransform: "capitalize",
            }}
          >
            {f}{f === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </button>
        ))}
      </div>

      {/* Global error banner */}
      {error && (
        <div style={{ padding: "0.75rem 1rem", background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.25)", borderRadius: "6px", color: "var(--color-danger)", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          className="surface"
          style={{ padding: "3rem", textAlign: "center" }}
        >
          <Clock size={28} style={{ color: "var(--color-text-muted)", margin: "0 auto 1rem" }} />
          <p style={{ color: "var(--color-text-muted)" }}>
            {filter === "pending" ? "Nothing waiting for approval." : "No items here."}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          {filtered.map((item) => {
            const Icon = TYPE_ICONS[item.type] ?? TYPE_ICONS.default
            const isPending = item.status === "pending"
            const isExpanded = expanded === item.id
            const isLoading = loading === item.id
            const riskLevel = (item.payload?.risk_level as string) ?? "low"
            const reasoning = item.payload?.reasoning as string | undefined
            const expectedOutcome = item.payload?.expected_outcome as string | undefined

            return (
              <div
                key={item.id}
                className={`surface ${isPending ? "approval-pending" : item.status === "approved" ? "approval-approved" : "approval-rejected"}`}
                style={{ overflow: "hidden" }}
              >
                {/* Header row — always visible */}
                <div
                  style={{ padding: "1.25rem", cursor: "pointer" }}
                  onClick={() => toggle(item.id)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ display: "flex", gap: "0.875rem", flex: 1 }}>
                      <Icon size={16} style={{ color: TYPE_ACCENT[item.type] ?? "var(--color-accent)", flexShrink: 0, marginTop: "0.15rem" }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.375rem", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "0.7rem", padding: "0.15rem 0.4rem", background: "var(--color-surface-2)", borderRadius: "3px", textTransform: "uppercase", letterSpacing: "0.05em", color: TYPE_ACCENT[item.type] ?? "var(--color-text-muted)" }}>
                            {TYPE_LABEL[item.type] ?? item.type.replace(/_/g, " ")}
                          </span>
                          <span style={{ fontSize: "0.7rem", color: STATUS_COLORS[item.status] ?? "var(--color-text-muted)", fontWeight: 600 }}>
                            {item.status}
                          </span>
                          {riskLevel !== "low" && (
                            <span className={RISK_CLASS[riskLevel] ?? "badge badge-info"}>
                              {riskLevel} risk
                            </span>
                          )}
                        </div>
                        <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{item.title}</p>
                        {item.description && !isExpanded && (
                          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginTop: "0.25rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginLeft: "1rem", flexShrink: 0 }}>
                      {isExpanded
                        ? <ChevronUp size={12} style={{ color: "var(--color-text-muted)" }} />
                        : <ChevronDown size={12} style={{ color: "var(--color-text-muted)" }} />
                      }
                    </div>
                  </div>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div style={{ padding: "0 1.25rem 0.875rem", borderTop: "1px solid var(--color-border)" }}>
                    {item.description && (
                      <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", lineHeight: 1.6, marginTop: "0.75rem", marginBottom: "0.5rem" }}>
                        {item.description}
                      </p>
                    )}
                    {reasoning && (
                      <div style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 0.625rem", background: "rgba(99,102,241,0.06)", borderRadius: "4px", marginBottom: "0.5rem" }}>
                        <Info size={12} style={{ color: "var(--color-accent)", marginTop: "0.15rem", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>{reasoning}</p>
                      </div>
                    )}
                    {expectedOutcome && (
                      <div style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 0.625rem", background: "rgba(16,185,129,0.06)", borderRadius: "4px", marginBottom: "0.5rem" }}>
                        <TrendingUp size={12} style={{ color: "var(--color-accent-2)", marginTop: "0.15rem", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>{expectedOutcome}</p>
                      </div>
                    )}
                    {riskLevel === "high" && (
                      <div style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 0.625rem", background: "rgba(244,63,94,0.06)", borderRadius: "4px", marginBottom: "0.5rem" }}>
                        <AlertTriangle size={12} style={{ color: "var(--color-danger)", marginTop: "0.15rem", flexShrink: 0 }} />
                        <p style={{ fontSize: "0.75rem", color: "var(--color-danger)", lineHeight: 1.5 }}>High risk action — review carefully before approving.</p>
                      </div>
                    )}

                    {/* Type-specific payload rendering */}
                    {item.type === "competitive_intel" && Array.isArray(item.payload?.counter_angles) && (
                      <div style={{ marginBottom: "0.5rem" }}>
                        <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.3rem" }}>Suggested counter-angles</p>
                        {(item.payload.counter_angles as string[]).slice(0, 3).map((angle, idx) => (
                          <p key={idx} style={{ fontSize: "0.75rem", color: "var(--color-accent)", marginBottom: "0.2rem" }}>→ {angle}</p>
                        ))}
                      </div>
                    )}

                    {item.type === "hot_lead_alert" && (
                      <>
                        <div style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 0.625rem", background: "rgba(244,63,94,0.06)", borderRadius: "4px", marginBottom: "0.5rem" }}>
                          <Flame size={12} style={{ color: "var(--color-danger)", marginTop: "0.15rem", flexShrink: 0 }} />
                          <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>
                            {(item.payload?.opens as number | undefined) ?? 0} email opens in 24 hours · suggested action: {String(item.payload?.suggested_action ?? "reach out").replace(/_/g, " ")}
                          </p>
                        </div>
                        {/* One-click "Draft Reply" — generates a follow-up and queues it to inbox */}
                        {item.payload?.lead_id && (
                          <div style={{ marginBottom: "0.5rem" }}>
                            {repliesQueued.has(item.id) ? (
                              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.75rem", color: "var(--color-accent-2)" }}>
                                <Check size={12} /> Draft reply queued in inbox — review and approve it
                              </div>
                            ) : (
                              <button
                                onClick={() => draftReply(item.id, item.payload!.lead_id as string)}
                                disabled={draftingReply === item.id}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "0.4rem",
                                  padding: "0.4rem 0.875rem",
                                  background: "rgba(244,63,94,0.1)",
                                  border: "1px solid rgba(244,63,94,0.25)",
                                  borderRadius: "5px",
                                  color: "var(--color-danger)",
                                  cursor: draftingReply === item.id ? "not-allowed" : "pointer",
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                }}
                              >
                                <Pencil size={11} />
                                {draftingReply === item.id ? "Drafting…" : "Draft reply now"}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {item.type === "offer_variants" && Array.isArray(item.payload?.variant_ids) && (
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-2)", marginBottom: "0.5rem" }}>
                        {(item.payload.variant_ids as string[]).length} framings ready · view in Campaign → Offer Test tab
                      </p>
                    )}
                    <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.5rem" }}>
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                )}

                {/* Action buttons — only for pending */}
                {isPending && (
                  <div style={{ padding: "0 1.25rem 1rem", display: "flex", gap: "0.5rem" }}>
                    <button
                      onClick={() => act(item.id, "approve")}
                      disabled={isLoading}
                      style={{
                        flex: 1,
                        padding: "0.5rem",
                        background: "rgba(16,185,129,0.1)",
                        border: "1px solid rgba(16,185,129,0.3)",
                        borderRadius: "5px",
                        color: "var(--color-accent-2)",
                        cursor: isLoading ? "not-allowed" : "pointer",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.3rem",
                      }}
                    >
                      <Check size={12} />
                      {isLoading ? "…" : "Approve"}
                    </button>
                    <button
                      onClick={() => act(item.id, "reject")}
                      disabled={isLoading}
                      style={{
                        padding: "0.5rem 0.875rem",
                        background: "rgba(244,63,94,0.08)",
                        border: "1px solid rgba(244,63,94,0.3)",
                        borderRadius: "5px",
                        color: "var(--color-danger)",
                        cursor: isLoading ? "not-allowed" : "pointer",
                        fontSize: "0.75rem",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.3rem",
                      }}
                    >
                      <X size={12} />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
