"use client";
import { useState } from "react";
import { Sparkles, Copy, Check, ChevronDown, ChevronUp, Loader } from "lucide-react";

const PROMPT_LIBRARY = [
  {
    category: "Sales",
    prompts: [
      { title: "Cold email from prospect info", template: "You are an expert sales copywriter. Write a personalized cold email based on this prospect info:\n\n[PASTE PROSPECT INFO HERE]\n\nMy business: [YOUR BUSINESS]\n\nRules: under 120 words, no generic openers, one specific insight about them, one clear CTA.", example: "Turn pasted LinkedIn bio into a first email" },
      { title: "Objection rebuttal", template: "I sell [PRODUCT/SERVICE]. A prospect said: '[OBJECTION]'\n\nWrite 3 different responses to this objection. Each should be under 3 sentences, empathetic but confident, and end with a soft next step.", example: "Handle 'too expensive'" },
      { title: "Follow-up after demo", template: "Write a follow-up email for a prospect who attended a demo but hasn't responded in [X] days.\n\nContext: [WHAT YOU DEMOED]\nTheir main interest: [WHAT THEY ASKED ABOUT]\n\nKeep it under 100 words.", example: "Post-demo follow-up" },
    ],
  },
  {
    category: "Marketing",
    prompts: [
      { title: "Turn service into ad copy", template: "Write 3 Facebook/Instagram ad variations for this service:\n\nService: [SERVICE]\nTarget customer: [WHO]\nOffer: [OFFER/CTA]\n\nEach ad: headline (8 words max), 2-sentence body, strong CTA.", example: "Generate ad copy fast" },
      { title: "Social post from blog idea", template: "Turn this idea into 3 engaging LinkedIn posts:\n\nIdea: [YOUR IDEA]\nAudience: [WHO FOLLOWS YOU]\n\nEach post: hook line, 3-4 short paragraphs, call to action. No hashtag stuffing.", example: "Repurpose content" },
      { title: "Email subject line variations", template: "Generate 10 subject line variations for this email topic:\n\nTopic: [TOPIC]\nAudience: [WHO]\nTone: [FORMAL/CASUAL/URGENT]\n\nMix: question, curiosity gap, benefit-driven, urgency.", example: "Test subject lines" },
    ],
  },
  {
    category: "Admin",
    prompts: [
      { title: "Meeting notes → action items", template: "Extract clear action items from these meeting notes:\n\n[PASTE MEETING NOTES]\n\nFormat as: WHO does WHAT by WHEN. Group by person. Flag any unclear owners.", example: "Meetings → tasks" },
      { title: "Complaint → professional response", template: "Write a professional, empathetic response to this customer complaint:\n\n[PASTE COMPLAINT]\n\nMy business: [BUSINESS]\nResolution I can offer: [RESOLUTION]\n\nBe sincere, not robotic. Under 150 words.", example: "Handle complaints" },
      { title: "Job description writer", template: "Write a concise job description for:\n\nRole: [ROLE TITLE]\nKey responsibilities: [3-5 BULLET POINTS]\nRequired skills: [SKILLS]\nCompany culture: [CULTURE NOTE]\n\nTone: direct and honest. No corporate fluff. Max 250 words.", example: "Write job descriptions" },
    ],
  },
  {
    category: "Operations",
    prompts: [
      { title: "SOP from process description", template: "Turn this process description into a numbered SOP:\n\n[DESCRIBE THE PROCESS]\n\nFormat: numbered steps, each under 2 sentences, include decision points and who is responsible.", example: "Document any process" },
      { title: "Proposal from call notes", template: "Write a project proposal based on these discovery call notes:\n\n[PASTE CALL NOTES]\n\nMy service: [SERVICE]\n\nInclude: problem statement, proposed solution, timeline, price range (use [PRICE] as placeholder), next steps.", example: "Call notes → proposal" },
    ],
  },
];

const WORKFLOWS = [
  {
    name: "Prospect Brief",
    description: "Paste a LinkedIn profile, website bio, or any company info → get a full sales brief",
    category: "Sales",
    apiEndpoint: "/api/ai-tools/prospect-brief",
    inputLabel: "Paste prospect information",
    inputPlaceholder: "Paste LinkedIn profile, company website copy, email, or any info about the prospect or company…",
  },
];

export default function AIToolsPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>("Sales");
  const [workflowInput, setWorkflowInput] = useState<Record<string, string>>({});
  const [workflowResult, setWorkflowResult] = useState<Record<string, string>>({});
  const [workflowLoading, setWorkflowLoading] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"prompts" | "workflows">("prompts");

  async function copyPrompt(text: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function runWorkflow(name: string, endpoint: string) {
    const input = workflowInput[name] ?? "";
    if (!input.trim()) return;
    setWorkflowLoading((p) => ({ ...p, [name]: true }));
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input }),
      });
      const data = await res.json();
      setWorkflowResult((p) => ({
        ...p,
        [name]: data.result ?? JSON.stringify(data, null, 2),
      }));
    } catch (err) {
      setWorkflowResult((p) => ({ ...p, [name]: "Error running workflow. Please try again." }));
    } finally {
      setWorkflowLoading((p) => ({ ...p, [name]: false }));
    }
  }

  return (
    <div className="page-md">
      <div className="page-header">
        <h1>
          <Sparkles size={18} style={{ color: "var(--color-accent)" }} /> AI Tools
        </h1>
        <p>Ready-to-use prompts and workflows for sales, marketing, operations, and admin.</p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}>
        {(["prompts", "workflows"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`btn ${activeTab === tab ? "btn-primary" : "btn-ghost"}`}
            style={{ textTransform: "capitalize" }}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "prompts" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          {PROMPT_LIBRARY.map((cat) => (
            <div key={cat.category} className="surface">
              <button
                type="button"
                onClick={() => setExpandedCategory((p) => p === cat.category ? null : cat.category)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  padding: "1rem 1.25rem",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--color-text)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                  <span style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{cat.category}</span>
                  <span className="badge badge-info">{cat.prompts.length} prompts</span>
                </div>
                {expandedCategory === cat.category ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {expandedCategory === cat.category && (
                <div style={{ borderTop: "1px solid var(--color-border)" }}>
                  {cat.prompts.map((p) => {
                    const id = `${cat.category}-${p.title}`;
                    return (
                      <div
                        key={p.title}
                        style={{
                          padding: "1.25rem",
                          borderBottom: "1px solid var(--color-border)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" }}>
                          <div>
                            <p style={{ fontWeight: 600, fontSize: "0.9375rem", marginBottom: "0.2rem" }}>{p.title}</p>
                            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{p.example}</p>
                          </div>
                          <button
                            onClick={() => copyPrompt(p.template, id)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.375rem",
                              padding: "0.4rem 0.75rem",
                              background: copiedId === id ? "rgba(16,185,129,0.1)" : "var(--color-surface-2)",
                              border: `1px solid ${copiedId === id ? "rgba(16,185,129,0.3)" : "var(--color-border)"}`,
                              borderRadius: "5px",
                              color: copiedId === id ? "var(--color-accent-2)" : "var(--color-text-muted)",
                              cursor: "pointer",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              flexShrink: 0,
                              marginLeft: "1rem",
                            }}
                          >
                            {copiedId === id ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                          </button>
                        </div>
                        <pre
                          style={{
                            fontSize: "0.8125rem",
                            color: "var(--color-text-3)",
                            background: "var(--color-surface-2)",
                            padding: "0.75rem",
                            borderRadius: "6px",
                            whiteSpace: "pre-wrap",
                            fontFamily: "monospace",
                            margin: 0,
                            lineHeight: 1.6,
                          }}
                        >
                          {p.template}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === "workflows" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {WORKFLOWS.map((wf) => (
            <div key={wf.name} className="surface" style={{ padding: "1.5rem" }}>
              <div style={{ marginBottom: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.375rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{wf.name}</h3>
                  <span className="badge badge-info">{wf.category}</span>
                </div>
                <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>{wf.description}</p>
              </div>

              <div style={{ marginBottom: "0.875rem" }}>
                <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-2)", marginBottom: "0.375rem" }}>
                  {wf.inputLabel}
                </label>
                <textarea
                  value={workflowInput[wf.name] ?? ""}
                  onChange={(e) => setWorkflowInput((p) => ({ ...p, [wf.name]: e.target.value }))}
                  rows={4}
                  placeholder={wf.inputPlaceholder}
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    background: "var(--color-surface-2)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "6px",
                    color: "var(--color-text)",
                    fontSize: "0.875rem",
                    outline: "none",
                    resize: "none",
                    boxSizing: "border-box",
                    marginBottom: "0.75rem",
                  }}
                />
                <button
                  type="button"
                  onClick={() => runWorkflow(wf.name, wf.apiEndpoint)}
                  disabled={!workflowInput[wf.name]?.trim() || workflowLoading[wf.name]}
                  className="btn btn-primary"
                >
                  {workflowLoading[wf.name] ? <><span className="spinner" /> Running…</> : <><Sparkles size={14} /> Run Workflow</>}
                </button>
              </div>

              {workflowResult[wf.name] && (
                <div style={{ marginTop: "1rem", padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>Result</p>
                  <pre style={{ fontSize: "0.875rem", color: "var(--color-text-2)", whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0, lineHeight: 1.7 }}>
                    {workflowResult[wf.name]}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}