import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import DailyBrief from "@/components/DailyBrief"
import ApprovalQueue from "@/components/ApprovalQueue"
import { Users, TrendingUp, Zap, CheckSquare, ArrowRight, CheckCircle2, Circle, Flame, Clock, Phone, AlertTriangle, Package } from "lucide-react"
import type { ApprovalItem, DailyDigest } from "@/lib/types"
import Link from "next/link"

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const [leadsRes, campaignsRes, approvalRes, digestRes, kitsRes, firstApprovedRes] = await Promise.all([
    supabase.from("leads").select("id, score, status, name, created_at, last_contacted_at, next_followup_at, hot_window_detected_at, email_opens_24h, company").eq("workspace_id", workspace.id),
    supabase.from("campaigns").select("id, status, name").eq("workspace_id", workspace.id),
    supabase
      .from("approval_queue")
      .select("*")
      .eq("workspace_id", workspace.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("daily_digests")
      .select("content")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single(),
    supabase
      .from("campaign_kits")
      .select("id, name, goal, status, created_at")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(3),
    // Activation checklist: check for any approved item
    supabase
      .from("approval_queue")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspace.id)
      .eq("status", "approved")
      .limit(1),
  ])

  const leads = leadsRes.data ?? []
  const activeCampaigns = (campaignsRes.data ?? []).filter((c) => c.status === "active").length

  // ── Today's priority contacts ─────────────────────────────────────────────
  // Ranked in priority order. Shows up to 6. Each has a reason tag.
  const now = Date.now()
  const SEVEN_DAYS = 7 * 86_400_000
  const FIVE_DAYS = 5 * 86_400_000
  const FORTY_EIGHT_HOURS = 48 * 3_600_000

  type PriorityLead = (typeof leads)[number] & { reason: string; urgency: "hot" | "scheduled" | "re-engage" | "risk" }

  const priorityContacts: PriorityLead[] = []

  const activeLeads = leads.filter((l) => l.status !== "closed_won" && l.status !== "closed_lost")

  // Tier 1: Hot window — opened email 2+ times in 24h
  for (const l of activeLeads) {
    if (
      l.hot_window_detected_at &&
      now - new Date(l.hot_window_detected_at).getTime() < FORTY_EIGHT_HOURS
    ) {
      priorityContacts.push({ ...l, reason: `Opened ${l.email_opens_24h ?? "your"} email${(l.email_opens_24h ?? 0) > 1 ? "s" : ""} — reach out now`, urgency: "hot" })
    }
  }

  // Tier 2: Scheduled follow-ups due today or overdue
  for (const l of activeLeads) {
    if (
      l.next_followup_at &&
      new Date(l.next_followup_at).getTime() <= now + 86_400_000 && // due within 24h
      !priorityContacts.find((p) => p.id === l.id)
    ) {
      const overdueDays = Math.floor((now - new Date(l.next_followup_at).getTime()) / 86_400_000)
      priorityContacts.push({ ...l, reason: overdueDays > 0 ? `Follow-up overdue by ${overdueDays}d` : "Follow-up due today", urgency: "scheduled" })
    }
  }

  // Tier 3: High-score leads going cold (score ≥ 70, no contact in 7+ days)
  for (const l of activeLeads) {
    if (
      (l.score ?? 0) >= 70 &&
      (!l.last_contacted_at || now - new Date(l.last_contacted_at).getTime() > SEVEN_DAYS) &&
      !priorityContacts.find((p) => p.id === l.id)
    ) {
      const daysSince = l.last_contacted_at
        ? Math.floor((now - new Date(l.last_contacted_at).getTime()) / 86_400_000)
        : null
      priorityContacts.push({ ...l, reason: daysSince ? `Score ${l.score} · silent for ${daysSince}d` : `Score ${l.score} · never contacted`, urgency: "re-engage" })
    }
  }

  // Tier 4: Deals at risk (proposal/qualified, no contact in 5+ days)
  for (const l of activeLeads) {
    if (
      (l.status === "proposal" || l.status === "qualified") &&
      l.last_contacted_at &&
      now - new Date(l.last_contacted_at).getTime() > FIVE_DAYS &&
      !priorityContacts.find((p) => p.id === l.id)
    ) {
      const days = Math.floor((now - new Date(l.last_contacted_at).getTime()) / 86_400_000)
      priorityContacts.push({ ...l, reason: `${l.status} · no contact ${days}d`, urgency: "risk" })
    }
  }

  const topContacts = priorityContacts.slice(0, 6)
  const approvalItems = (approvalRes.data ?? []) as ApprovalItem[]
  // Extract the content field — the digest row has { content: DailyDigest }
  const digest = (digestRes.data?.content ?? null) as DailyDigest | null
  const recentKits = kitsRes.data ?? []

  // ── Activation checklist state ────────────────────────────────────────────
  const checklistSteps = [
    {
      label: "Describe your business",
      done: !!(workspace.business_description && workspace.target_customer),
      href: "/settings",
      hint: "Add your business description and ideal customer in Settings → Brand Brain",
    },
    {
      label: "Import your first lead",
      done: leads.length > 0,
      href: "/leads/import",
      hint: "Upload a CSV of prospects or add a lead manually",
    },
    {
      label: "Create a Campaign Kit",
      done: recentKits.length > 0,
      href: "/campaign-kits/new",
      hint: "Generate a full campaign with email sequence, ads, and social posts",
    },
    {
      label: "Approve your first AI output",
      done: (firstApprovedRes.count ?? 0) > 0,
      href: "/inbox",
      hint: "Review and approve or edit AI-generated content in your Inbox",
    },
    {
      label: "Log your first closed deal",
      done: leads.some((l) => l.status === "closed_won"),
      href: "/pipeline",
      hint: "Mark a lead as Closed Won on the Pipeline board to start revenue attribution",
    },
  ]
  const stepsComplete = checklistSteps.filter((s) => s.done).length
  const checklistDone = stepsComplete === checklistSteps.length

  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"

  const stats = [
    { label: "Total Leads", value: leads.length, icon: Users, color: "var(--color-accent)", href: "/leads" },
    { label: "Active Campaigns", value: activeCampaigns, icon: TrendingUp, color: "var(--color-accent-2)", href: "/campaigns" },
    { label: "Pending Approvals", value: approvalItems.length, icon: CheckSquare, color: "var(--color-warning)", href: "/inbox" },
    { label: "AI Ops Used", value: `${workspace.ai_ops_used}/${workspace.ai_ops_limit === 99999 ? "∞" : workspace.ai_ops_limit}`, icon: Zap, color: "var(--color-danger)", href: "/settings" },
  ]

  return (
    <div className="page" style={{ maxWidth: "1400px" }}>
      <div className="page-header">
        <h1 style={{ fontSize: "1.375rem", letterSpacing: "-0.01em" }}>
          {greeting}, {workspace.name}
        </h1>
        <p>Here&apos;s what&apos;s happening in your pipeline today.</p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.875rem", marginBottom: "1.75rem" }}>
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="stat-card" style={{ textDecoration: "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <p style={{ fontSize: "0.6875rem", color: "var(--color-text-3)", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 }}>
                  {s.label}
                </p>
                <p style={{ fontSize: "1.625rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1 }}>{s.value}</p>
              </div>
              <div style={{ padding: "0.4rem", borderRadius: "6px", background: `${s.color}14` }}>
                <s.icon size={15} style={{ color: s.color, display: "block" }} />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: "1.5rem", alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

          {/* ── Activation checklist (hidden once all steps complete) ── */}
          {!checklistDone && (
            <div className="surface" style={{ padding: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                <div>
                  <h2 className="section-title"><Zap size={14} style={{ color: "var(--color-accent)" }} /> Get started</h2>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.2rem" }}>
                    {stepsComplete} of {checklistSteps.length} complete
                  </p>
                </div>
                {/* Progress bar */}
                <div style={{ width: "120px", height: "6px", background: "var(--color-surface-2)", borderRadius: "3px", overflow: "hidden" }}>
                  <div style={{
                    height: "100%",
                    width: `${(stepsComplete / checklistSteps.length) * 100}%`,
                    background: "var(--color-accent)",
                    borderRadius: "3px",
                    transition: "width 0.3s ease",
                  }} />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {checklistSteps.map((step) => (
                  <Link
                    key={step.label}
                    href={step.done ? "#" : step.href}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.75rem",
                      padding: "0.625rem 0.75rem",
                      borderRadius: "6px",
                      background: step.done ? "transparent" : "var(--color-surface-2)",
                      textDecoration: "none",
                      color: "inherit",
                      opacity: step.done ? 0.6 : 1,
                      cursor: step.done ? "default" : "pointer",
                    }}
                  >
                    {step.done
                      ? <CheckCircle2 size={16} style={{ color: "var(--color-accent-2)", flexShrink: 0, marginTop: "1px" }} />
                      : <Circle size={16} style={{ color: "var(--color-text-muted)", flexShrink: 0, marginTop: "1px" }} />
                    }
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        textDecoration: step.done ? "line-through" : "none",
                      }}>
                        {step.label}
                      </span>
                      {!step.done && (
                        <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.1rem" }}>
                          {step.hint}
                        </p>
                      )}
                    </div>
                    {!step.done && <ArrowRight size={14} style={{ color: "var(--color-text-muted)", flexShrink: 0, marginTop: "2px" }} />}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Daily Brief */}
          <DailyBrief digest={digest} workspaceId={workspace.id} />

          {/* Today's priority contacts */}
          <div className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
              <div>
                <h2 className="section-title"><Phone size={14} style={{ color: "var(--color-accent)" }} /> Today&apos;s contacts</h2>
                {topContacts.length === 0 && (
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.2rem" }}>Import leads and start tracking activity to see prioritized contacts here.</p>
                )}
              </div>
              <Link href="/leads" style={{ fontSize: "0.75rem", color: "var(--color-accent)", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                All leads <ArrowRight size={12} />
              </Link>
            </div>
            {topContacts.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {topContacts.map((lead) => {
                  const UrgencyIcon = lead.urgency === "hot" ? Flame : lead.urgency === "scheduled" ? Clock : lead.urgency === "risk" ? AlertTriangle : Phone
                  const urgencyColor = lead.urgency === "hot" ? "var(--color-danger)" : lead.urgency === "scheduled" ? "var(--color-accent)" : lead.urgency === "risk" ? "var(--color-warning)" : "var(--color-accent-2)"
                  return (
                    <Link
                      key={lead.id}
                      href={`/leads/${lead.id}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.75rem",
                        padding: "0.625rem 0.75rem",
                        background: "var(--color-surface-2)",
                        borderRadius: "6px",
                        textDecoration: "none",
                        color: "inherit",
                        borderLeft: `3px solid ${urgencyColor}`,
                      }}
                    >
                      <UrgencyIcon size={13} style={{ color: urgencyColor, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem" }}>
                          <span style={{ fontSize: "0.875rem", fontWeight: 500 }}>{lead.name}</span>
                          {lead.company && <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.company}</span>}
                        </div>
                        <p style={{ fontSize: "0.72rem", color: urgencyColor, marginTop: "0.1rem" }}>{lead.reason}</p>
                      </div>
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--color-accent-2)", background: "rgba(16,185,129,0.1)", padding: "0.15rem 0.45rem", borderRadius: "3px", flexShrink: 0 }}>
                        {lead.score ?? 0}
                      </span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* Recent Campaign Kits */}
          {recentKits.length > 0 && (
            <div className="surface" style={{ padding: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                <h2 className="section-title"><Package size={14} style={{ color: "var(--color-accent)" }} /> Campaign Kits</h2>
                <Link href="/campaign-kits" style={{ fontSize: "0.75rem", color: "var(--color-accent)", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                  View all <ArrowRight size={12} />
                </Link>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                {recentKits.map((kit) => (
                  <Link
                    key={kit.id}
                    href={`/campaign-kits/${kit.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.75rem",
                      background: "var(--color-surface-2)",
                      borderRadius: "6px",
                      textDecoration: "none",
                      color: "inherit",
                    }}
                  >
                    <div>
                      <span style={{ fontSize: "0.875rem", fontWeight: 500 }}>{kit.name}</span>
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.15rem" }}>{kit.goal}</p>
                    </div>
                    <span className={`badge ${kit.status === "active" ? "badge-approved" : "badge-info"}`}>{kit.status}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Approval Queue sidebar */}
        <ApprovalQueue items={approvalItems} />
      </div>
    </div>
  )
}