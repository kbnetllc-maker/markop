"use client"

import { useState } from "react"
import { Mail } from "lucide-react"

export default function FollowUpButton({ leadId, leadName }: { leadId: string; leadName: string }) {
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function draft() {
    setLoading(true)
    try {
      await fetch("/api/leads/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: leadId }),
      })
      setDone(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <button onClick={draft} disabled={loading || done} className="btn btn-ghost" style={{ width: "100%", justifyContent: "flex-start" }}>
      {loading ? <span className="spinner" /> : <Mail size={13} style={{ color: "var(--color-accent-2)" }} />}
      <span style={{ color: done ? "var(--color-accent-2)" : undefined }}>
        {loading ? "Drafting…" : done ? "Queued for approval ✓" : "Draft Follow-up"}
      </span>
    </button>
  )
}