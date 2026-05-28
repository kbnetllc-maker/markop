"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowLeft, Plus, X } from "lucide-react";
import Link from "next/link";

const CHANNEL_OPTIONS = ["Email", "Social", "Ads", "Landing Page", "Phone / Cold Call", "Content / Blog"];
const TONE_OPTIONS = ["Professional", "Friendly", "Authoritative", "Conversational", "Bold", "Empathetic"];
const EXAMPLE_GOALS = [
  "Generate 20 qualified leads for our HVAC installation service this month",
  "Launch a promotional campaign for our 30% off spring sale to past customers",
  "Build awareness and book consultations for our new financial advisory service",
  "Re-engage dormant leads from the last 6 months and restart conversations",
];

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
};

const labelStyle = {
  display: "block" as const,
  fontSize: "0.8125rem",
  fontWeight: 500,
  color: "var(--color-text-2)",
  marginBottom: "0.375rem",
};

export default function NewCampaignKitPage() {
  const router = useRouter();
  const [goal, setGoal] = useState("");
  const [targetCustomer, setTargetCustomer] = useState("");
  const [offer, setOffer] = useState("");
  const [channels, setChannels] = useState<string[]>(["Email"]);
  const [tone, setTone] = useState("Professional");
  const [budgetUsd, setBudgetUsd] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function toggleChannel(ch: string) {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!goal.trim() || !targetCustomer.trim() || !offer.trim() || channels.length === 0) {
      setError("Please fill in goal, target customer, offer, and select at least one channel.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/campaign-kits/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal,
          targetCustomer,
          offer,
          channels,
          tone,
          budgetUsd: budgetUsd ? parseInt(budgetUsd) : null,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create kit");
      router.push(`/campaign-kits/${data.kit.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: "2rem", maxWidth: "760px" }}>
      <div style={{ marginBottom: "2rem" }}>
        <Link
          href="/campaign-kits"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-muted)", textDecoration: "none", fontSize: "0.875rem", marginBottom: "1rem" }}
        >
          <ArrowLeft size={14} /> Back to Campaign Kits
        </Link>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.375rem" }}>Create Campaign Kit</h1>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
          MarkOp will generate a complete campaign — strategy, emails, social posts, ads, landing page, and call script.
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {/* Goal */}
        <div className="surface" style={{ padding: "1.5rem" }}>
          <label style={{ ...labelStyle, fontSize: "0.9375rem", fontWeight: 600, color: "var(--color-text)" }}>Campaign Goal</label>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.75rem" }}>
            What do you want to achieve? Be specific.
          </p>
          <textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            rows={2}
            placeholder="e.g. Generate 20 qualified leads for our HVAC installation service this month"
            style={{ ...inputStyle, resize: "none" }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", marginTop: "0.75rem" }}>
            {EXAMPLE_GOALS.map((g) => (
              <button
                type="button"
                key={g}
                onClick={() => setGoal(g)}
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
                {g.slice(0, 50)}…
              </button>
            ))}
          </div>
        </div>

        {/* Target Customer + Offer */}
        <div className="surface" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={labelStyle}>Target Customer</label>
            <input
              value={targetCustomer}
              onChange={(e) => setTargetCustomer(e.target.value)}
              placeholder="e.g. Homeowners in Phoenix, AZ who need HVAC repair or replacement"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Your Offer</label>
            <input
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              placeholder="e.g. Free HVAC inspection + 10% off any repair over $300"
              style={inputStyle}
            />
          </div>
        </div>

        {/* Channels */}
        <div className="surface" style={{ padding: "1.5rem" }}>
          <label style={{ ...labelStyle, marginBottom: "0.75rem" }}>Channels</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {CHANNEL_OPTIONS.map((ch) => (
              <button
                type="button"
                key={ch}
                onClick={() => toggleChannel(ch)}
                style={{
                  padding: "0.5rem 0.875rem",
                  background: channels.includes(ch) ? "rgba(99,102,241,0.15)" : "var(--color-surface-2)",
                  border: `1px solid ${channels.includes(ch) ? "var(--color-accent)" : "var(--color-border)"}`,
                  borderRadius: "6px",
                  color: channels.includes(ch) ? "var(--color-accent)" : "var(--color-text-muted)",
                  cursor: "pointer",
                  fontSize: "0.8125rem",
                  fontWeight: channels.includes(ch) ? 600 : 400,
                  display: "flex",
                  alignItems: "center",
                  gap: "0.375rem",
                }}
              >
                {channels.includes(ch) ? <X size={12} /> : <Plus size={12} />}
                {ch}
              </button>
            ))}
          </div>
        </div>

        {/* Tone + Budget */}
        <div className="surface" style={{ padding: "1.5rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div>
            <label style={labelStyle}>Tone / Voice</label>
            <select value={tone} onChange={(e) => setTone(e.target.value)} style={inputStyle}>
              {TONE_OPTIONS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Monthly Budget (optional)</label>
            <input
              type="number"
              value={budgetUsd}
              onChange={(e) => setBudgetUsd(e.target.value)}
              placeholder="e.g. 500"
              style={inputStyle}
            />
          </div>
        </div>

        {/* Notes */}
        <div className="surface" style={{ padding: "1.5rem" }}>
          <label style={labelStyle}>Additional Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Any specific requirements, constraints, or context for this campaign"
            style={{ ...inputStyle, resize: "none" }}
          />
        </div>

        {error && (
          <div style={{ padding: "0.75rem 1rem", background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.3)", borderRadius: "6px", color: "var(--color-danger)", fontSize: "0.875rem" }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "0.875rem 1.5rem",
            background: loading ? "var(--color-surface-2)" : "var(--color-accent)",
            color: loading ? "var(--color-text-muted)" : "white",
            border: "none",
            borderRadius: "8px",
            fontWeight: 700,
            fontSize: "0.9375rem",
            cursor: loading ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
          }}
        >
          <Sparkles size={16} />
          {loading ? "Generating campaign kit… (this takes ~30 seconds)" : "Generate Campaign Kit"}
        </button>
      </form>
    </div>
  );
}