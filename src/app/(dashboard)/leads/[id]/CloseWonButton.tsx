"use client"

import { useState } from "react"
import { Trophy } from "lucide-react"
import DealValueModal from "@/components/DealValueModal"
import { useRouter } from "next/navigation"

export default function CloseWonButton({ leadId, leadName, currentStatus }: { leadId: string; leadName: string; currentStatus: string }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const isClosed = currentStatus === "closed_won" || currentStatus === "closed_lost"

  if (isClosed) {
    return (
      <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", padding: "0.5rem 0.75rem", background: "var(--color-surface-2)", borderRadius: "6px", textAlign: "center" }}>
        Deal {currentStatus === "closed_won" ? "won" : "lost"}
      </div>
    )
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          width: "100%", padding: "0.625rem 0.75rem",
          background: "rgba(16,185,129,0.1)", color: "var(--color-accent-2)",
          border: "1px solid rgba(16,185,129,0.3)", borderRadius: "6px",
          fontSize: "0.8125rem", fontWeight: 600,
          display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem",
          cursor: "pointer",
        }}
      >
        <Trophy size={13} /> Mark Closed Won
      </button>
      {open && (
        <DealValueModal
          leadId={leadId}
          leadName={leadName}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false)
            router.refresh()
          }}
        />
      )}
    </>
  )
}
