"use client"

import { useState } from "react"
import { TrendingUp } from "lucide-react"

export default function ScoreButton({ leadId }: { leadId: string }) {
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function score() {
    setLoading(true)
    try {
      await fetch("/api/leads/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: leadId }),
      })
      setDone(true)
      window.location.reload()
    } finally {
      setLoading(false)
    }
  }

  return (
    <button onClick={score} disabled={loading || done} className="btn btn-ghost" style={{ width: "100%", justifyContent: "flex-start" }}>
      {loading ? <span className="spinner" /> : <TrendingUp size={13} style={{ color: "var(--color-accent)" }} />}
      <span style={{ color: done ? "var(--color-accent-2)" : undefined }}>
        {loading ? "Scoring…" : done ? "Scored ✓" : "Score with AI"}
      </span>
    </button>
  )
}