"use client"

import { useRouter } from "next/navigation"

const STATUS_BADGE: Record<string, string> = {
  new: "badge badge-info",
  contacted: "badge badge-pending",
  qualified: "badge badge-approved",
  nurturing: "badge badge-pending",
  proposal_sent: "badge badge-pending",
  closed_won: "badge badge-approved",
  closed_lost: "badge badge-rejected",
  disqualified: "badge badge-rejected",
}

interface Lead {
  id: string
  name: string
  email: string | null
  company: string | null
  title: string | null
  score: number | null
  status: string | null
  next_followup_at: string | null
  hot_window_detected_at: string | null
}

function scoreColor(score: number | null) {
  if (!score) return "var(--color-text-muted)"
  if (score >= 75) return "var(--color-accent-2)"
  if (score >= 50) return "var(--color-warning)"
  return "var(--color-danger)"
}

export default function LeadsTable({ leads }: { leads: Lead[] }) {
  const router = useRouter()

  return (
    <div className="surface" style={{ overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
            {["Name", "Company", "Title", "Score", "Status", "Next Action"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "0.875rem 1rem",
                  textAlign: "left",
                  fontSize: "0.75rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "var(--color-text-muted)",
                  fontWeight: 600,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {leads.map((lead, i) => (
            <tr
              key={lead.id}
              style={{
                borderBottom: i < leads.length - 1 ? "1px solid var(--color-border)" : "none",
                transition: "background 0.1s",
                cursor: "pointer",
              }}
              onClick={() => router.push(`/leads/${lead.id}`)}
            >
              <td style={{ padding: "0.875rem 1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <p style={{ fontWeight: 500, fontSize: "0.875rem" }}>{lead.name}</p>
                  {lead.hot_window_detected_at && (
                    <span style={{ fontSize: "0.6rem", padding: "0.1rem 0.35rem", background: "rgba(244,63,94,0.15)", color: "var(--color-danger)", borderRadius: "3px", fontWeight: 700, letterSpacing: "0.04em" }}>
                      🔥 HOT
                    </span>
                  )}
                </div>
                <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{lead.email}</p>
              </td>
              <td style={{ padding: "0.875rem 1rem", fontSize: "0.875rem" }}>{lead.company ?? "—"}</td>
              <td style={{ padding: "0.875rem 1rem", fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
                {lead.title ?? "—"}
              </td>
              <td style={{ padding: "0.875rem 1rem" }}>
                {lead.score != null ? (
                  <span style={{ fontWeight: 700, fontSize: "0.875rem", color: scoreColor(lead.score) }}>
                    {lead.score}
                  </span>
                ) : (
                  <a
                    href={`/leads/${lead.id}`}
                    onClick={(e) => e.stopPropagation()}
                    style={{ fontSize: "0.75rem", color: "var(--color-accent)" }}
                  >
                    Score
                  </a>
                )}
              </td>
              <td style={{ padding: "0.875rem 1rem" }}>
                <span className={STATUS_BADGE[lead.status ?? "new"] ?? "badge badge-neutral"} style={{ textTransform: "capitalize" }}>
                  {(lead.status ?? "new").replace(/_/g, " ")}
                </span>
              </td>
              <td style={{ padding: "0.875rem 1rem", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                {lead.next_followup_at
                  ? new Date(lead.next_followup_at).toLocaleDateString()
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
