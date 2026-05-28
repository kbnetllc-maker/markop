"use client"

import { useState } from "react"
import { Trophy, X } from "lucide-react"

interface Props {
  leadId: string
  leadName: string
  onClose: () => void
  onSaved: () => void
}

export default function DealValueModal({ leadId, leadName, onClose, onSaved }: Props) {
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function close(includeValue: boolean) {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/leads/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: leadId,
          status: "closed_won",
          deal_value_usd: includeValue && value ? parseInt(value, 10) : null,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to close deal")
      }
      onSaved()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
        display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        className="surface"
        onClick={(e) => e.stopPropagation()}
        style={{ width: "420px", padding: "1.5rem", position: "relative" }}
      >
        <button
          onClick={onClose}
          style={{ position: "absolute", top: "0.75rem", right: "0.75rem", background: "transparent", border: "none", color: "var(--color-text-muted)", cursor: "pointer" }}
        >
          <X size={16} />
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
          <Trophy size={18} style={{ color: "var(--color-accent-2)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>{leadName} — Closed Won</h2>
        </div>
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", marginBottom: "1rem", lineHeight: 1.5 }}>
          What was the deal value? MarkOp uses this to calculate campaign ROI. (Optional — you can skip.)
        </p>
        <div style={{ position: "relative", marginBottom: "0.875rem" }}>
          <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)", fontSize: "0.875rem" }}>$</span>
          <input
            type="number"
            placeholder="0"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            disabled={saving}
            style={{
              width: "100%", padding: "0.625rem 0.75rem 0.625rem 1.5rem",
              background: "var(--color-surface-2)", border: "1px solid var(--color-border)",
              borderRadius: "6px", color: "var(--color-text)", fontSize: "0.9375rem",
              outline: "none", boxSizing: "border-box",
            }}
          />
        </div>
        {error && (
          <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>
        )}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            onClick={() => close(true)}
            disabled={saving}
            style={{
              flex: 1, padding: "0.625rem",
              background: "rgba(16,185,129,0.15)", color: "var(--color-accent-2)",
              border: "1px solid rgba(16,185,129,0.4)", borderRadius: "6px",
              fontSize: "0.8125rem", fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Saving…" : "Save & Close Deal"}
          </button>
          <button
            onClick={() => close(false)}
            disabled={saving}
            style={{
              padding: "0.625rem 1rem",
              background: "var(--color-surface-2)", color: "var(--color-text-2)",
              border: "1px solid var(--color-border)", borderRadius: "6px",
              fontSize: "0.8125rem",
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}
