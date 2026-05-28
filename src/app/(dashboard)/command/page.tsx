"use client";
import { useState } from "react";
import Link from "next/link";
import { Terminal, Zap, ChevronDown, ChevronUp, TrendingUp, Users, Mail, BarChart3, Wrench, Target } from "lucide-react";

type Mode = "strategist" | "prospector" | "closer" | "content" | "analyst" | "admin";

const MODES: { id: Mode; label: string; description: string; icon: React.ElementType; examples: string[] }[] = [
  {
    id: "strategist",
    label: "Strategist",
    description: "Campaign strategy, ICP, offer positioning, funnels",
    icon: Target,
    examples: [
      "Build me a 4-week campaign to get 20 new landscaping clients",
      "Define my ideal customer profile for a B2B SaaS product targeting HR teams",
      "Create a lead magnet and funnel strategy for a local dentist office",
    ],
  },
  {
    id: "prospector",
    label: "Prospector",
    description: "Lead scoring, segmentation, prospect research",
    icon: Users,
    examples: [
      "Score and segment my leads by industry and title",
      "Identify which leads in my pipeline are most likely to close this month",
      "Create a lead scoring system for a commercial cleaning company",
    ],
  },
  {
    id: "closer",
    label: "Closer",
    description: "Follow-up emails, objection handling, call scripts",
    icon: TrendingUp,
    examples: [
      "Write a follow-up sequence for leads who went quiet after a demo",
      "Give me a cold call script for a commercial pest control service",
      "Help me handle the objection: 'We already have someone for that'",
    ],
  },
  {
    id: "content",
    label: "Content",
    description: "Social posts, ad copy, emails, landing pages",
    icon: Mail,
    examples: [
      "Write 5 LinkedIn posts promoting our cybersecurity consulting service",
      "Create Facebook ad copy for a summer HVAC promotion with 15% off",
      "Write landing page copy for our new project management SaaS",
    ],
  },
  {
    id: "analyst",
    label: "Analyst",
    description: "Campaign analysis, pipeline leaks, performance review",
    icon: BarChart3,
    examples: [
      "Analyze why my email open rate dropped to 12%",
      "Find where leads are getting stuck in my pipeline",
      "Review my last 3 campaigns and tell me what to change",
    ],
  },
  {
    id: "admin",
    label: "Admin",
    description: "CRM cleanup, tagging, task creation",
    icon: Wrench,
    examples: [
      "Suggest tags to organize my lead database",
      "Create a weekly task checklist for following up with open leads",
      "Clean up my campaign names and status labels",
    ],
  },
];

interface ResultState {
  plan: { goal: string; interpreted_as: string; strategy_summary: string; estimated_leads: number; timeline: string };
  campaign: { name: string; type: string };
  approval_items_queued: number;
  warnings: string[];
  next_best_command?: string;
  campaign_id?: string;
}

export default function CommandPage() {
  const [command, setCommand] = useState("");
  const [mode, setMode] = useState<Mode | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Array<{ command: string; mode: Mode | null; result: ResultState }>>([]);
  const [showModes, setShowModes] = useState(false);

  async function submit() {
    if (!command.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command, mode: mode ?? undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setResult(data);
      setHistory((prev) => [{ command, mode, result: data }, ...prev.slice(0, 4)]);
      setCommand("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const selectedMode = MODES.find((m) => m.id === mode);

  return (
    <div className="page-md">
      <div className="page-header">
        <h1>
          <Terminal size={18} style={{ color: "var(--color-accent)" }} /> Command Center
        </h1>
        <p>Tell MarkOp what you need. It will create a plan, generate assets, and queue approvals.</p>
      </div>

      {/* Mode Selector */}
      <div className="surface" style={{ padding: "1rem", marginBottom: "1rem" }}>
        <button
          type="button"
          onClick={() => setShowModes((p) => !p)}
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
          }}
        >
          <Zap size={14} style={{ color: mode ? "var(--color-accent)" : "var(--color-text-muted)" }} />
          <span style={{ fontSize: "0.875rem", flex: 1, textAlign: "left" }}>
            {selectedMode ? (
              <>Mode: <strong style={{ color: "var(--color-accent)" }}>{selectedMode.label}</strong> — {selectedMode.description}</>
            ) : (
              <span style={{ color: "var(--color-text-muted)" }}>Mode: Auto (no mode selected) — MarkOp decides the best approach</span>
            )}
          </span>
          {showModes ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showModes && (
          <div style={{ marginTop: "1rem", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={() => { setMode(null); setShowModes(false); }}
              style={{
                padding: "0.625rem",
                background: mode === null ? "rgba(99,102,241,0.15)" : "var(--color-surface-2)",
                border: `1px solid ${mode === null ? "var(--color-accent)" : "var(--color-border)"}`,
                borderRadius: "6px",
                cursor: "pointer",
                textAlign: "left",
                color: mode === null ? "var(--color-accent)" : "var(--color-text-muted)",
              }}
            >
              <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>Auto</p>
              <p style={{ fontSize: "0.75rem", opacity: 0.8 }}>MarkOp decides</p>
            </button>
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => { setMode(m.id); setShowModes(false); }}
                style={{
                  padding: "0.625rem",
                  background: mode === m.id ? "rgba(99,102,241,0.15)" : "var(--color-surface-2)",
                  border: `1px solid ${mode === m.id ? "var(--color-accent)" : "var(--color-border)"}`,
                  borderRadius: "6px",
                  cursor: "pointer",
                  textAlign: "left",
                  color: mode === m.id ? "var(--color-accent)" : "var(--color-text)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginBottom: "0.2rem" }}>
                  <m.icon size={12} />
                  <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{m.label}</p>
                </div>
                <p style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>{m.description}</p>
              </button>
            ))}
          </div>
        )}

        {selectedMode && !showModes && (
          <div style={{ marginTop: "0.75rem", display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
            {selectedMode.examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setCommand(ex)}
                style={{
                  padding: "0.3rem 0.625rem",
                  background: "var(--color-surface-2)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "4px",
                  color: "var(--color-text-muted)",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                }}
              >
                {ex.slice(0, 55)}…
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Command Input */}
      <div className="surface" style={{ padding: "1.25rem" }}>
        <textarea
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          placeholder={selectedMode ? selectedMode.examples[0] : "Tell MarkOp what you need…"}
          rows={3}
          style={{
            width: "100%",
            padding: "0.75rem",
            background: "var(--color-surface-2)",
            border: "1px solid var(--color-border)",
            borderRadius: "6px",
            color: "var(--color-text)",
            fontSize: "0.9375rem",
            outline: "none",
            resize: "none",
            boxSizing: "border-box",
            marginBottom: "0.875rem",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>⌘ + Enter to submit</span>
          <button
            type="button"
            onClick={submit}
            disabled={loading || !command.trim()}
            className="btn btn-primary"
          >
            {loading ? <span className="spinner" /> : <Zap size={14} />}
            {loading ? "Running…" : "Run Command"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.25)", borderRadius: "6px", color: "var(--color-danger)", fontSize: "0.875rem" }}>
          {error}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="surface" style={{ marginTop: "1.5rem", padding: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>MarkOp completed your command</h2>
            <span className="badge badge-approved">{result.approval_items_queued} items queued</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.25rem" }}>
            <div style={{ padding: "0.875rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
              <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.375rem" }}>INTERPRETED AS</p>
              <p style={{ fontSize: "0.875rem" }}>{result.plan.interpreted_as}</p>
            </div>
            <div style={{ padding: "0.875rem", background: "var(--color-surface-2)", borderRadius: "6px" }}>
              <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.375rem" }}>CAMPAIGN CREATED</p>
              <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>{result.campaign.name}</p>
            </div>
          </div>

          <div style={{ padding: "0.875rem", background: "rgba(99,102,241,0.06)", borderRadius: "6px", marginBottom: "1rem" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--color-text-2)", lineHeight: 1.6 }}>{result.plan.strategy_summary}</p>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
            {result.campaign_id && (
              <Link href={`/campaigns/${result.campaign_id}`}
                style={{ fontSize: "0.8125rem", color: "var(--color-accent)", textDecoration: "none" }}>
                → View campaign
              </Link>
            )}
            <Link href="/inbox"
              style={{ fontSize: "0.8125rem", color: "var(--color-warning)", textDecoration: "none" }}>
              → Review {result.approval_items_queued} pending approvals
            </Link>
          </div>

          {result.next_best_command && (
            <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
              <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.3rem" }}>NEXT BEST COMMAND</p>
              <button
                onClick={() => setCommand(result.next_best_command ?? "")}
                style={{ fontSize: "0.875rem", color: "var(--color-accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
              >
                "{result.next_best_command}"
              </button>
            </div>
          )}

          {result.warnings?.length > 0 && (
            <div style={{ marginTop: "0.75rem" }}>
              {result.warnings.map((w, i) => (
                <p key={i} style={{ fontSize: "0.8125rem", color: "var(--color-warning)" }}>⚠ {w}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div style={{ marginTop: "2rem" }}>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Recent Commands
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {history.map((h, i) => (
              <button
                key={i}
                onClick={() => setCommand(h.command)}
                style={{
                  padding: "0.75rem 1rem",
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "6px",
                  cursor: "pointer",
                  textAlign: "left",
                  color: "var(--color-text-2)",
                  fontSize: "0.875rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <Terminal size={12} style={{ color: "var(--color-text-muted)", flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.command}</span>
                {h.mode && <span className="badge badge-info">{h.mode}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}