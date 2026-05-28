import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import { Brain, ThumbsUp, ThumbsDown, MessageSquare, Award } from "lucide-react"
import CompetitorsSection, { type Competitor } from "./CompetitorsSection"

interface Learning {
  id: string
  type: string
  signal: string
  example: string | null
  weight: number
  source: string | null
  created_at: string
}

const LABEL: Record<string, { label: string; positive: boolean }> = {
  approved_pattern: { label: "Approved style", positive: true },
  winning_offer: { label: "Winning offer", positive: true },
  proof_point: { label: "Proof point", positive: true },
  rejected_pattern: { label: "Rejected style", positive: false },
  losing_offer: { label: "Losing offer", positive: false },
  objection: { label: "Objection", positive: false },
}

export default async function BrandBrainPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const [{ data: voiceScore }, { data: learnings }, { data: competitors }] = await Promise.all([
    supabase.from("brand_voice_scores").select("*").eq("workspace_id", workspace.id).maybeSingle(),
    supabase
      .from("brand_learnings")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("weight", { ascending: false })
      .limit(50),
    supabase
      .from("competitors")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false }),
  ])

  const score = voiceScore?.score ?? 0
  const total = voiceScore?.total_learnings ?? 0
  const list = (learnings ?? []) as Learning[]

  const positive = list.filter((l) => LABEL[l.type]?.positive)
  const negative = list.filter((l) => !LABEL[l.type]?.positive)

  return (
    <div className="page-md">
      <div className="page-header">
        <h1>
          <Brain size={18} style={{ color: "var(--color-accent)" }} /> Brand Brain
        </h1>
        <p>MarkOp learns your voice from every approval, edit, and closed deal. The longer you use it, the more it sounds like you.</p>
      </div>

      {/* Voice Score Card */}
      <div className="surface" style={{ padding: "1.5rem", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "0.25rem" }}>
              Brand Voice Score
            </div>
            <div style={{ fontSize: "2.25rem", fontWeight: 700, color: "var(--color-accent)", lineHeight: 1 }}>
              {score}<span style={{ fontSize: "1rem", color: "var(--color-text-muted)", fontWeight: 400 }}>/100</span>
            </div>
            <div style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", marginTop: "0.5rem" }}>
              Based on {total} signals from your approved content.
              {total < 10 && " Keep approving and editing to improve accuracy."}
            </div>
          </div>
          <Award size={36} style={{ color: "var(--color-accent)", opacity: 0.4 }} />
        </div>
        <div style={{ height: "4px", background: "var(--color-border)", borderRadius: "2px", marginTop: "1rem", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${score}%`, background: "var(--color-accent)", borderRadius: "2px", transition: "width 0.5s" }} />
        </div>
      </div>

      <CompetitorsSection initial={(competitors ?? []) as Competitor[]} />

      {list.length === 0 ? (
        <div className="surface empty-state">
          <Brain size={28} style={{ color: "var(--color-text-3)", margin: "0 auto 0.75rem" }} />
          <p>No learnings yet. Approve or reject items in your Inbox and MarkOp will start learning.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <LearningColumn title="Do this" icon={<ThumbsUp size={14} />} color="var(--color-accent-2)" items={positive} />
          <LearningColumn title="Avoid this" icon={<ThumbsDown size={14} />} color="var(--color-danger)" items={negative} />
        </div>
      )}
    </div>
  )
}

function LearningColumn({
  title,
  icon,
  color,
  items,
}: {
  title: string
  icon: React.ReactNode
  color: string
  items: Learning[]
}) {
  return (
    <div className="surface" style={{ padding: "1.25rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.875rem", color, fontSize: "0.8125rem", fontWeight: 600 }}>
        {icon}
        <span>{title}</span>
        <span style={{ marginLeft: "auto", color: "var(--color-text-muted)", fontWeight: 400 }}>{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>None yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {items.map((l) => (
            <div key={l.id} style={{ padding: "0.625rem 0.75rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                <span style={{ fontSize: "0.8125rem", color: "var(--color-text)" }}>{l.signal}</span>
                <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", flexShrink: 0 }}>×{l.weight}</span>
              </div>
              {l.example && (
                <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.25rem", fontStyle: "italic" }}>
                  &ldquo;{l.example}&rdquo;
                </p>
              )}
              <div style={{ fontSize: "0.65rem", color: "var(--color-text-muted)", marginTop: "0.3rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <MessageSquare size={9} /> {LABEL[l.type]?.label ?? l.type}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
