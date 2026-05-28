"use client"

import { useState } from "react"
import { Eye, Trash2, AlertTriangle } from "lucide-react"

export interface Competitor {
  id: string
  name: string
  url: string
  last_scraped_at: string | null
  last_headline: string | null
  change_detected: boolean
}

export default function CompetitorsSection({ initial }: { initial: Competitor[] }) {
  const [list, setList] = useState<Competitor[]>(initial)
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function add() {
    if (!name.trim() || !url.trim()) return
    setAdding(true)
    setError(null)
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed")
      setList((prev) => [data.competitor, ...prev])
      setName("")
      setUrl("")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed")
    } finally {
      setAdding(false)
    }
  }

  async function remove(id: string) {
    const res = await fetch("/api/competitors", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
    if (res.ok) setList((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <div className="surface" style={{ padding: "1.25rem", marginTop: "1.5rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.5rem" }}>
        <Eye size={14} style={{ color: "var(--color-accent)" }} />
        <h2 style={{ fontSize: "0.875rem", fontWeight: 600 }}>Competitors to Monitor</h2>
      </div>
      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.875rem" }}>
        MarkOp scrapes their public pages weekly and generates counter-messaging when they change.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", marginBottom: "0.75rem" }}>
        {list.length === 0 ? (
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>None yet.</p>
        ) : (
          list.map((c) => (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem 0.75rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
                <span style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{c.name}</span>
                <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.url}</span>
                {c.change_detected && (
                  <span style={{ fontSize: "0.65rem", padding: "0.1rem 0.4rem", background: "rgba(245,158,11,0.15)", color: "var(--color-warning)", borderRadius: "3px", display: "inline-flex", alignItems: "center", gap: "0.2rem" }}>
                    <AlertTriangle size={9} /> Changed
                  </span>
                )}
              </div>
              <button onClick={() => remove(c.id)} style={{ background: "transparent", border: "none", color: "var(--color-text-muted)", cursor: "pointer", padding: "0.2rem" }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))
        )}
      </div>

      <div style={{ display: "flex", gap: "0.4rem" }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Competitor name"
          disabled={adding}
          style={{ flex: 1, padding: "0.5rem 0.75rem", background: "var(--color-surface-2)", border: "1px solid var(--color-border)", borderRadius: "6px", color: "var(--color-text)", fontSize: "0.8125rem", outline: "none" }}
        />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://competitor.com"
          disabled={adding}
          style={{ flex: 2, padding: "0.5rem 0.75rem", background: "var(--color-surface-2)", border: "1px solid var(--color-border)", borderRadius: "6px", color: "var(--color-text)", fontSize: "0.8125rem", outline: "none" }}
        />
        <button
          onClick={add}
          disabled={adding || !name.trim() || !url.trim()}
          style={{ padding: "0.5rem 1rem", background: "var(--color-accent)", color: "white", border: "none", borderRadius: "6px", fontSize: "0.8125rem", fontWeight: 600, cursor: adding ? "not-allowed" : "pointer", opacity: adding || !name.trim() || !url.trim() ? 0.5 : 1 }}
        >
          {adding ? "…" : "Add"}
        </button>
      </div>
      {error && <p style={{ color: "var(--color-danger)", fontSize: "0.75rem", marginTop: "0.4rem" }}>{error}</p>}
    </div>
  )
}
