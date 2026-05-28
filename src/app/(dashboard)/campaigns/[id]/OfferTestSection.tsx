"use client"

import { useEffect, useState } from "react"
import { Beaker, Trophy } from "lucide-react"

interface Variant {
  id: string
  framing_type: "feature_led" | "outcome_led" | "risk_reversal"
  headline: string
  subheadline: string | null
  email_subject: string
  email_body: string
  cta: string
  leads_sent: number
  leads_replied: number
  leads_converted: number
  revenue_attributed: number
  conversion_rate?: number
}

interface Results {
  variants: Variant[]
  winner: Variant | null
  winner_insight: string | null
}

export default function OfferTestSection({ campaignId }: { campaignId: string }) {
  const [results, setResults] = useState<Results | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/offer-results`)
      const data = await res.json()
      if (res.ok) setResults(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [campaignId])

  async function generate() {
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/offer-test`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed")
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed")
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="surface" style={{ padding: "1.5rem", marginTop: "1.5rem" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Beaker size={16} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Offer Test</h2>
        </div>
        {(!results || results.variants.length === 0) && !loading && (
          <button
            onClick={generate}
            disabled={generating}
            style={{ padding: "0.4rem 0.875rem", background: "var(--color-accent)", color: "white", border: "none", borderRadius: "6px", fontSize: "0.8125rem", fontWeight: 600, cursor: generating ? "not-allowed" : "pointer" }}
          >
            {generating ? "Generating…" : "Generate 3 Offer Framings"}
          </button>
        )}
      </div>

      {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>}

      {loading ? (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>Loading…</p>
      ) : !results || results.variants.length === 0 ? (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
          Generate Feature-led, Outcome-led, and Risk-reversal variants. MarkOp tracks which converts best and writes the winner to your Brand Brain.
        </p>
      ) : (
        <>
          {results.winner_insight && (
            <div style={{ display: "flex", gap: "0.5rem", padding: "0.625rem 0.875rem", background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "6px", marginBottom: "1rem" }}>
              <Trophy size={14} style={{ color: "var(--color-accent-2)", marginTop: "0.15rem", flexShrink: 0 }} />
              <p style={{ fontSize: "0.8125rem", color: "var(--color-accent-2)", lineHeight: 1.5 }}>{results.winner_insight}</p>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "0.75rem" }}>
            {results.variants.map((v) => (
              <VariantCard key={v.id} variant={v} isWinner={results.winner?.id === v.id} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function VariantCard({ variant, isWinner }: { variant: Variant; isWinner: boolean }) {
  const convRate = variant.leads_sent > 0
    ? ((variant.leads_converted / variant.leads_sent) * 100).toFixed(1)
    : "0"

  return (
    <div style={{
      padding: "1rem",
      background: "var(--color-surface-2)",
      borderRadius: "8px",
      border: isWinner ? "1px solid var(--color-accent-2)" : "1px solid var(--color-border)",
    }}>
      {isWinner && (
        <div style={{ fontSize: "0.65rem", color: "var(--color-accent-2)", fontWeight: 700, marginBottom: "0.4rem", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          ✓ Winning Framing
        </div>
      )}
      <div style={{ fontSize: "0.65rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.4rem" }}>
        {variant.framing_type.replace("_", " ")}
      </div>
      <p style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "0.25rem", lineHeight: 1.3 }}>{variant.headline}</p>
      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.875rem" }}>{variant.email_subject}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.4rem" }}>
        {[
          { label: "Sent", value: variant.leads_sent },
          { label: "Won", value: variant.leads_converted },
          { label: "Rate", value: `${convRate}%` },
        ].map((m) => (
          <div key={m.label} style={{ textAlign: "center", padding: "0.4rem 0.25rem", background: "var(--color-surface)", borderRadius: "4px" }}>
            <p style={{ fontSize: "1rem", fontWeight: 700 }}>{m.value}</p>
            <p style={{ fontSize: "0.6rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{m.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
