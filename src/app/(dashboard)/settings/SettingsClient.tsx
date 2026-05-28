"use client"

import { useState } from "react"
import { CreditCard, Building2, User, Brain, ChevronDown, ChevronUp } from "lucide-react"
import type { WorkspaceRow } from "@/lib/workspace"

const PLAN_NAMES: Record<string, string> = {
  trial: "Trial",
  starter: "Starter — $79/mo",
  growth: "Growth — $179/mo",
  scale: "Scale — $349/mo",
}

const inputStyle = {
  width: "100%",
  padding: "0.625rem 0.75rem",
  background: "var(--color-surface-2)",
  border: "1px solid var(--color-border)",
  borderRadius: "6px",
  color: "var(--color-text)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
}

const labelStyle = {
  display: "block" as const,
  fontSize: "0.8125rem",
  fontWeight: 500,
  color: "var(--color-text-2)",
  marginBottom: "0.375rem",
}

const helperStyle = {
  fontSize: "0.75rem",
  color: "var(--color-text-muted)",
  marginTop: "0.25rem",
}

function tagListToString(arr: string[] | null | undefined) {
  return (arr ?? []).join(", ")
}

function stringToTagList(str: string): string[] {
  return str.split(",").map((s) => s.trim()).filter(Boolean)
}

export default function SettingsClient({ workspace, userEmail }: { workspace: WorkspaceRow; userEmail: string }) {
  // Basic
  const [name, setName] = useState(workspace.name)
  const [description, setDescription] = useState(workspace.business_description ?? "")
  const [industry, setIndustry] = useState(workspace.industry ?? "")
  const [website, setWebsite] = useState(workspace.website ?? "")

  // Brand Brain
  const [targetCustomer, setTargetCustomer] = useState(workspace.target_customer ?? "")
  const [productsServices, setProductsServices] = useState(workspace.products_services ?? "")
  const [tone, setTone] = useState(workspace.tone ?? "")
  const [proofPoints, setProofPoints] = useState(tagListToString(workspace.proof_points))
  const [competitors, setCompetitors] = useState(tagListToString(workspace.competitors))
  const [bannedWords, setBannedWords] = useState(tagListToString(workspace.banned_words))
  const [doNotSay, setDoNotSay] = useState(tagListToString(workspace.do_not_say))
  const [pricingNotes, setPricingNotes] = useState(workspace.pricing_notes ?? "")
  const [objections, setObjections] = useState(tagListToString(workspace.objections))
  const [complianceRules, setComplianceRules] = useState(workspace.compliance_rules ?? "")
  const [caseStudies, setCaseStudies] = useState(workspace.case_studies ?? "")

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [upgrading, setUpgrading] = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [brainOpen, setBrainOpen] = useState(false)

  async function saveWorkspace() {
    setSaving(true)
    try {
      await fetch("/api/workspace/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          industry,
          website,
          target_customer: targetCustomer,
          products_services: productsServices,
          tone,
          proof_points: stringToTagList(proofPoints),
          competitors: stringToTagList(competitors),
          banned_words: stringToTagList(bannedWords),
          do_not_say: stringToTagList(doNotSay),
          pricing_notes: pricingNotes,
          objections: stringToTagList(objections),
          compliance_rules: complianceRules,
          case_studies: caseStudies,
        }),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  async function upgradePlan(plan: string) {
    setUpgrading(true)
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      })
      const { url } = await res.json()
      if (url) window.location.href = url
    } finally {
      setUpgrading(false)
    }
  }

  async function openBillingPortal() {
    setPortalLoading(true)
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" })
      const data = await res.json() as { url?: string; error?: string }
      if (data.url) window.location.href = data.url
    } finally {
      setPortalLoading(false)
    }
  }

  return (
    <div className="page-sm" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div className="page-header page-header--flush">
        <h1>Settings</h1>
        <p>Manage your workspace and Brand Brain.</p>
      </div>

      {/* Account */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
          <User size={16} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Account</h2>
        </div>
        <div style={{ padding: "0.75rem", background: "var(--color-surface-2)", borderRadius: "6px", fontSize: "0.875rem" }}>
          <span style={{ color: "var(--color-text-muted)" }}>Email: </span>
          {userEmail}
        </div>
      </div>

      {/* Workspace Basics */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
          <Building2 size={16} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Workspace</h2>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={labelStyle}>Workspace Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label style={labelStyle}>Industry</label>
              <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. HVAC, SaaS, Real Estate" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Website</label>
              <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yoursite.com" style={inputStyle} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Business Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Brief description of your business" style={{ ...inputStyle, resize: "none" }} />
          </div>
        </div>
      </div>

      {/* Brand Brain */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <button
          type="button"
          onClick={() => setBrainOpen((p) => !p)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--color-text)",
            padding: 0,
            width: "100%",
            textAlign: "left",
          }}
        >
          <Brain size={16} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600, flex: 1 }}>Brand Brain</h2>
          <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>MarkOp uses this to generate better campaigns</span>
          {brainOpen ? <ChevronUp size={14} style={{ color: "var(--color-text-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--color-text-muted)" }} />}
        </button>

        {brainOpen && (
          <div style={{ marginTop: "1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={labelStyle}>Target Customer / ICP</label>
              <textarea value={targetCustomer} onChange={(e) => setTargetCustomer(e.target.value)} rows={2} placeholder="Describe your ideal customer in detail: who they are, their pain points, their job title" style={{ ...inputStyle, resize: "none" }} />
              <p style={helperStyle}>Used in every AI prompt to improve audience targeting</p>
            </div>
            <div>
              <label style={labelStyle}>Products & Services</label>
              <textarea value={productsServices} onChange={(e) => setProductsServices(e.target.value)} rows={2} placeholder="What do you sell? List your key products/services and what makes them different" style={{ ...inputStyle, resize: "none" }} />
            </div>
            <div>
              <label style={labelStyle}>Tone / Brand Voice</label>
              <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="e.g. Professional but approachable, no jargon, direct and confident" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Pricing Notes</label>
              <input value={pricingNotes} onChange={(e) => setPricingNotes(e.target.value)} placeholder="e.g. Starting at $299/mo, free trial available, enterprise pricing on request" style={inputStyle} />
              <p style={helperStyle}>Helps MarkOp write more accurate offer copy</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={labelStyle}>Proof Points</label>
                <textarea value={proofPoints} onChange={(e) => setProofPoints(e.target.value)} rows={2} placeholder="e.g. 500+ clients, 4.9 stars, 10 years experience" style={{ ...inputStyle, resize: "none" }} />
                <p style={helperStyle}>Comma-separated</p>
              </div>
              <div>
                <label style={labelStyle}>Common Objections</label>
                <textarea value={objections} onChange={(e) => setObjections(e.target.value)} rows={2} placeholder="e.g. Too expensive, already have a vendor, not the right time" style={{ ...inputStyle, resize: "none" }} />
                <p style={helperStyle}>Comma-separated</p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={labelStyle}>Competitors</label>
                <input value={competitors} onChange={(e) => setCompetitors(e.target.value)} placeholder="e.g. CompetitorA, CompetitorB" style={inputStyle} />
                <p style={helperStyle}>Comma-separated</p>
              </div>
              <div>
                <label style={labelStyle}>Banned Words</label>
                <input value={bannedWords} onChange={(e) => setBannedWords(e.target.value)} placeholder="e.g. cheap, guarantee, amazing" style={inputStyle} />
                <p style={helperStyle}>Words MarkOp will never use</p>
              </div>
            </div>
            <div>
              <label style={labelStyle}>Do Not Say</label>
              <textarea value={doNotSay} onChange={(e) => setDoNotSay(e.target.value)} rows={2} placeholder="e.g. We're the best in the world, Our prices can't be beat" style={{ ...inputStyle, resize: "none" }} />
              <p style={helperStyle}>Phrases to avoid in all AI content. Comma-separated.</p>
            </div>
            <div>
              <label style={labelStyle}>Compliance Rules</label>
              <textarea value={complianceRules} onChange={(e) => setComplianceRules(e.target.value)} rows={2} placeholder="e.g. FDA-regulated: no medical claims. Financial: include required disclaimers." style={{ ...inputStyle, resize: "none" }} />
            </div>
            <div>
              <label style={labelStyle}>Case Studies / Social Proof</label>
              <textarea value={caseStudies} onChange={(e) => setCaseStudies(e.target.value)} rows={3} placeholder="Paste in a case study, testimonial, or any strong social proof you want MarkOp to reference" style={{ ...inputStyle, resize: "none" }} />
            </div>
          </div>
        )}
      </div>

      {/* Save */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={saveWorkspace}
          disabled={saving}
          className={`btn ${saved ? "btn-success" : "btn-primary"}`}
          style={{ minWidth: "120px" }}
        >
          {saving ? <span className="spinner" /> : null}
          {saving ? "Saving…" : saved ? "Saved ✓" : "Save Changes"}
        </button>
      </div>

      {/* Billing */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
          <CreditCard size={16} style={{ color: "var(--color-accent)" }} />
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Billing</h2>
        </div>
        <div style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
            <span style={{ fontSize: "0.875rem", fontWeight: 500 }}>{PLAN_NAMES[workspace.plan] ?? workspace.plan}</span>
            <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>Current plan</span>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.375rem" }}>
              <span>AI Ops</span>
              <span>{workspace.ai_ops_used} / {workspace.ai_ops_limit === 99999 ? "∞" : workspace.ai_ops_limit}</span>
            </div>
            <div style={{ height: "4px", background: "var(--color-border)", borderRadius: "2px", overflow: "hidden" }}>
              <div style={{ width: workspace.ai_ops_limit === 99999 ? "5%" : `${Math.min(100, (workspace.ai_ops_used / workspace.ai_ops_limit) * 100)}%`, height: "100%", background: "var(--color-accent)", borderRadius: "2px" }} />
            </div>
          </div>
        </div>
        {workspace.plan === "trial" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem" }}>
            {[
              { plan: "starter", name: "Starter", price: "$79/mo", ops: "50 AI ops" },
              { plan: "growth", name: "Growth", price: "$179/mo", ops: "200 AI ops" },
              { plan: "scale", name: "Scale", price: "$349/mo", ops: "Unlimited" },
            ].map((p) => (
              <button key={p.plan} onClick={() => upgradePlan(p.plan)} disabled={upgrading}
                style={{ padding: "1rem", background: "var(--color-surface-2)", border: "1px solid var(--color-border)", borderRadius: "8px", cursor: upgrading ? "not-allowed" : "pointer", textAlign: "center", color: "var(--color-text)" }}>
                <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>{p.name}</p>
                <p style={{ fontSize: "0.875rem", color: "var(--color-accent)" }}>{p.price}</p>
                <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.25rem" }}>{p.ops}</p>
              </button>
            ))}
          </div>
        )}

        {workspace.plan !== "trial" && workspace.stripe_customer_id && (
          <button
            onClick={openBillingPortal}
            disabled={portalLoading}
            style={{
              padding: "0.6rem 1.25rem",
              background: "var(--color-surface-2)",
              border: "1px solid var(--color-border)",
              borderRadius: "6px",
              cursor: portalLoading ? "not-allowed" : "pointer",
              fontSize: "0.875rem",
              color: "var(--color-text)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <CreditCard size={14} />
            {portalLoading ? "Opening…" : "Manage Billing"}
          </button>
        )}
      </div>
    </div>
  )
}