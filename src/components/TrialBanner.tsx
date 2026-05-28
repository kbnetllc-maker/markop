"use client"

import Link from "next/link"
import { AlertTriangle, X } from "lucide-react"
import { useState } from "react"

interface TrialBannerProps {
  daysLeft: number
}

export default function TrialBanner({ daysLeft }: TrialBannerProps) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  const isUrgent = daysLeft <= 1
  const label = daysLeft <= 0
    ? "Your trial has expired."
    : daysLeft === 1
    ? "Your trial expires tomorrow."
    : `Your trial expires in ${daysLeft} days.`

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "0.625rem 1.25rem",
      background: isUrgent
        ? "rgba(244,63,94,0.12)"
        : "rgba(245,158,11,0.10)",
      borderBottom: `1px solid ${isUrgent ? "rgba(244,63,94,0.25)" : "rgba(245,158,11,0.25)"}`,
      fontSize: "0.8125rem",
      gap: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <AlertTriangle
          size={14}
          style={{ color: isUrgent ? "var(--color-danger)" : "var(--color-warning)", flexShrink: 0 }}
        />
        <span style={{ color: isUrgent ? "var(--color-danger)" : "var(--color-warning)", fontWeight: 500 }}>
          {label}
        </span>
        <span style={{ color: "var(--color-text-muted)" }}>
          Upgrade to keep your Brand Brain learnings, leads, and campaigns.
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
        <Link
          href="/settings"
          style={{
            padding: "0.3rem 0.875rem",
            background: isUrgent ? "var(--color-danger)" : "var(--color-warning)",
            color: "white",
            borderRadius: "5px",
            textDecoration: "none",
            fontSize: "0.8125rem",
            fontWeight: 600,
          }}
        >
          Upgrade now
        </Link>
        <button
          onClick={() => setDismissed(true)}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-muted)", padding: "0.2rem", display: "flex" }}
          aria-label="Dismiss"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  )
}
