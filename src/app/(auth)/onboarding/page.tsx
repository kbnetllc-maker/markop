"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronRight, Building2, Users, Zap, Check } from "lucide-react"

type Step = 1 | 2 | 3

const INDUSTRIES = [
  "Engineering & Construction",
  "Architecture & Design",
  "Consulting",
  "Technology / SaaS",
  "Professional Services",
  "Real Estate",
  "Healthcare",
  "Other",
]

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Step 1: workspace
  const [workspaceName, setWorkspaceName] = useState("")
  const [industry, setIndustry] = useState("")
  const [description, setDescription] = useState("")

  // Step 2: first campaign command
  const [command, setCommand] = useState("")
  const [campaignResult, setCampaignResult] = useState<Record<string, unknown> | null>(null)

  const inputStyle = {
    width: "100%",
    padding: "0.75rem",
    background: "#1a1a24",
    border: "1px solid #2a2a38",
    borderRadius: "8px",
    color: "#e8e8f0",
    fontSize: "0.9375rem",
    outline: "none",
    boxSizing: "border-box" as const,
  }

  async function createWorkspace() {
    if (!workspaceName.trim()) { setError("Workspace name is required"); return }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/workspace/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName, industry, description }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to create workspace")
      }
      setStep(2)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  async function runFirstCommand() {
    if (!command.trim()) { setStep(3); return }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Command failed")
      setCampaignResult(data)
      setStep(3)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  const steps = [
    { n: 1, label: "Set up workspace", icon: Building2 },
    { n: 2, label: "Launch campaign", icon: Zap },
    { n: 3, label: "You're ready", icon: Check },
  ]

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0a0f",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        fontFamily: "system-ui, sans-serif",
        color: "#e8e8f0",
      }}
    >
      <div style={{ width: "100%", maxWidth: "540px" }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <span style={{ fontSize: "1.5rem", fontWeight: 800, letterSpacing: "-0.025em" }}>
            <span style={{ color: "#6366f1" }}>Mark</span>Op
          </span>
        </div>

        {/* Step indicator */}
        <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginBottom: "2.5rem" }}>
          {steps.map(({ n, label, icon: Icon }) => (
            <div
              key={n}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.4rem 0.75rem",
                borderRadius: "6px",
                background: step === n ? "rgba(99,102,241,0.15)" : "transparent",
                color: step >= n ? (step === n ? "#6366f1" : "#10b981") : "#4a4a5a",
                fontSize: "0.8125rem",
                fontWeight: step === n ? 600 : 400,
                transition: "all 0.2s",
              }}
            >
              <Icon size={14} />
              <span>{label}</span>
            </div>
          ))}
        </div>

        {/* Step 1: Workspace setup */}
        {step === 1 && (
          <div style={{ background: "#111118", border: "1px solid #2a2a38", borderRadius: "12px", padding: "2rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <Building2 size={18} style={{ color: "#6366f1" }} />
              <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>Set up your workspace</h1>
            </div>
            <p style={{ color: "#6a6a7a", fontSize: "0.875rem", marginBottom: "1.5rem", lineHeight: 1.6 }}>
              Your AI operator needs to know who you are to write effective campaigns.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ fontSize: "0.8125rem", color: "#9090a0", marginBottom: "0.4rem", display: "block" }}>
                  Company / Workspace Name *
                </label>
                <input
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. Apex Engineering"
                  style={inputStyle}
                  autoFocus
                />
              </div>

              <div>
                <label style={{ fontSize: "0.8125rem", color: "#9090a0", marginBottom: "0.4rem", display: "block" }}>
                  Industry
                </label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  style={{ ...inputStyle, cursor: "pointer" }}
                >
                  <option value="">Select your industry</option>
                  {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>

              <div>
                <label style={{ fontSize: "0.8125rem", color: "#9090a0", marginBottom: "0.4rem", display: "block" }}>
                  What do you sell / who do you help?
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="We help mid-sized engineering firms win more RFPs with AI-powered proposal automation..."
                  rows={3}
                  style={{ ...inputStyle, resize: "none" }}
                />
              </div>
            </div>

            {error && (
              <p style={{ color: "#f43f5e", fontSize: "0.8125rem", marginTop: "0.75rem" }}>{error}</p>
            )}

            <button
              onClick={createWorkspace}
              disabled={loading}
              style={{
                width: "100%",
                marginTop: "1.5rem",
                padding: "0.875rem",
                background: "#6366f1",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: loading ? "not-allowed" : "pointer",
                fontWeight: 600,
                fontSize: "0.9375rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
              }}
            >
              {loading ? "Creating workspace…" : <>Continue <ChevronRight size={16} /></>}
            </button>
          </div>
        )}

        {/* Step 2: First campaign */}
        {step === 2 && (
          <div style={{ background: "#111118", border: "1px solid #2a2a38", borderRadius: "12px", padding: "2rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <Zap size={18} style={{ color: "#6366f1" }} />
              <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>Launch your first campaign</h1>
            </div>
            <p style={{ color: "#6a6a7a", fontSize: "0.875rem", marginBottom: "1.5rem", lineHeight: 1.6 }}>
              Tell your AI operator what you want to accomplish. You can be specific or high-level.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
              {[
                "Run an outreach campaign for construction firms in the Southeast",
                "Score all leads and draft follow-ups for anyone cold for 30+ days",
                "Launch a Q2 campaign targeting Fortune 500 procurement teams",
              ].map((ex) => (
                <button
                  key={ex}
                  onClick={() => setCommand(ex)}
                  style={{
                    padding: "0.625rem 0.875rem",
                    background: command === ex ? "rgba(99,102,241,0.15)" : "#1a1a24",
                    border: `1px solid ${command === ex ? "#6366f1" : "#2a2a38"}`,
                    borderRadius: "6px",
                    color: command === ex ? "#6366f1" : "#9090a0",
                    cursor: "pointer",
                    fontSize: "0.8125rem",
                    textAlign: "left",
                    transition: "all 0.15s",
                  }}
                >
                  {ex}
                </button>
              ))}
            </div>

            <textarea
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Or write your own…"
              rows={2}
              style={{ ...inputStyle, resize: "none" }}
            />

            {error && (
              <p style={{ color: "#f43f5e", fontSize: "0.8125rem", marginTop: "0.75rem" }}>{error}</p>
            )}

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
              <button
                onClick={() => setStep(3)}
                style={{
                  flex: 1,
                  padding: "0.875rem",
                  background: "transparent",
                  color: "#9090a0",
                  border: "1px solid #2a2a38",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontWeight: 500,
                  fontSize: "0.875rem",
                }}
              >
                Skip for now
              </button>
              <button
                onClick={runFirstCommand}
                disabled={loading}
                style={{
                  flex: 2,
                  padding: "0.875rem",
                  background: "#6366f1",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor: loading ? "not-allowed" : "pointer",
                  fontWeight: 600,
                  fontSize: "0.9375rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                }}
              >
                {loading ? "Running…" : <>Run Campaign <Zap size={14} /></>}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Done */}
        {step === 3 && (
          <div style={{ background: "#111118", border: "1px solid #2a2a38", borderRadius: "12px", padding: "2rem", textAlign: "center" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                background: "rgba(16,185,129,0.15)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 1.25rem",
              }}
            >
              <Check size={24} style={{ color: "#10b981" }} />
            </div>
            <h1 style={{ fontSize: "1.375rem", fontWeight: 700, marginBottom: "0.75rem" }}>
              Your operator is ready.
            </h1>
            <p style={{ color: "#6a6a7a", fontSize: "0.9375rem", lineHeight: 1.7, marginBottom: "1.75rem" }}>
              {campaignResult
                ? `Your first campaign has been queued for review. Check your Inbox to approve the AI-drafted actions.`
                : `Head to your dashboard to start using your AI marketing operator.`}
            </p>

            <div style={{ display: "flex", gap: "0.75rem" }}>
              <a
                href="/dashboard"
                style={{
                  flex: 1,
                  padding: "0.875rem",
                  background: "#6366f1",
                  color: "white",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: "0.9375rem",
                  textAlign: "center",
                }}
              >
                Go to Dashboard
              </a>
              {campaignResult && (
                <a
                  href="/inbox"
                  style={{
                    flex: 1,
                    padding: "0.875rem",
                    background: "rgba(16,185,129,0.1)",
                    color: "#10b981",
                    borderRadius: "8px",
                    textDecoration: "none",
                    fontWeight: 600,
                    fontSize: "0.9375rem",
                    textAlign: "center",
                    border: "1px solid rgba(16,185,129,0.3)",
                  }}
                >
                  Review in Inbox
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}