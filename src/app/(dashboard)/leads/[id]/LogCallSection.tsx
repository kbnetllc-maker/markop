"use client"

import { useState } from "react"
import { Phone, CheckCircle } from "lucide-react"
import { useRouter } from "next/navigation"

interface ExtractResult {
  brand_brain_updated: number
  old_score: number
  new_score: number
}

export default function LogCallSection({ leadId }: { leadId: string }) {
  const router = useRouter()
  const [transcript, setTranscript] = useState("")
  const [duration, setDuration] = useState("")
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<ExtractResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!transcript.trim()) return
    setProcessing(true)
    setError(null)
    try {
      const res = await fetch(`/api/leads/${leadId}/transcript`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          call_duration_minutes: duration ? parseInt(duration, 10) : null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to process transcript")
      setResult(data)
      setTimeout(() => router.refresh(), 1500)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="surface" style={{ padding: "1.25rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <Phone size={14} style={{ color: "var(--color-accent)" }} />
        <h3 style={{ fontSize: "0.875rem", fontWeight: 600 }}>Log a Call</h3>
      </div>

      {result ? (
        <div style={{ display: "flex", gap: "0.5rem", padding: "0.625rem 0.75rem", background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "6px" }}>
          <CheckCircle size={14} style={{ color: "var(--color-accent-2)", marginTop: "0.15rem", flexShrink: 0 }} />
          <p style={{ fontSize: "0.8125rem", color: "var(--color-accent-2)", lineHeight: 1.5 }}>
            Call logged. Score {result.old_score} → {result.new_score}. Follow-up drafted and queued for approval. Brand Brain learned {result.brand_brain_updated} new signals.
          </p>
        </div>
      ) : (
        <>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Paste call transcript here…"
            disabled={processing}
            style={{
              width: "100%", minHeight: "120px",
              background: "var(--color-surface-2)", border: "1px solid var(--color-border)",
              borderRadius: "6px", color: "var(--color-text)", fontSize: "0.8125rem",
              padding: "0.625rem 0.75rem", resize: "vertical", outline: "none",
              boxSizing: "border-box", fontFamily: "inherit",
            }}
          />
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
            <input
              type="number"
              placeholder="Duration (min)"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              disabled={processing}
              style={{
                flex: 1, padding: "0.5rem 0.75rem",
                background: "var(--color-surface-2)", border: "1px solid var(--color-border)",
                borderRadius: "6px", color: "var(--color-text)", fontSize: "0.8125rem",
                outline: "none", boxSizing: "border-box",
              }}
            />
            <button
              onClick={handleSubmit}
              disabled={!transcript.trim() || processing}
              style={{
                flex: 2, padding: "0.5rem 1rem",
                background: !transcript.trim() || processing ? "var(--color-surface-2)" : "var(--color-accent)",
                color: !transcript.trim() || processing ? "var(--color-text-muted)" : "white",
                border: "none", borderRadius: "6px",
                fontSize: "0.8125rem", fontWeight: 600,
                cursor: !transcript.trim() || processing ? "not-allowed" : "pointer",
              }}
            >
              {processing ? "Processing…" : "Extract & Update CRM"}
            </button>
          </div>
          {error && <p style={{ color: "var(--color-danger)", fontSize: "0.75rem", marginTop: "0.5rem" }}>{error}</p>}
          <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: "0.5rem" }}>
            MarkOp will update the lead, re-score it, draft a follow-up, and update your Brand Brain.
          </p>
        </>
      )}
    </div>
  )
}
