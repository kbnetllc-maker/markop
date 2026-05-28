import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import { ArrowLeft, Mail, Share2, Target, BarChart3, AlertTriangle, CheckCircle, FileText, Phone } from "lucide-react";
import Link from "next/link";
import type { KitStrategy, KitAssets, QualityScore } from "@/lib/types";

export default async function CampaignKitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const workspace = await getWorkspace(supabase, user.id);
  if (!workspace) redirect("/onboarding");

  const { data: kit } = await supabase
    .from("campaign_kits")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .single();

  if (!kit) notFound();

  const strategy = kit.strategy as KitStrategy | null;
  const assets = kit.assets as KitAssets | null;
  const scores = kit.quality_scores as Record<string, QualityScore> | null;
  const channels = (kit.channels as string[]) ?? [];

  const avgScore = scores
    ? Math.round(Object.values(scores).reduce((sum, s) => sum + s.overall, 0) / Object.values(scores).length)
    : null;

  function scoreColor(score: number) {
    if (score >= 80) return "var(--color-accent-2)";
    if (score >= 60) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  return (
    <div style={{ padding: "2rem", maxWidth: "1000px" }}>
      {/* Header */}
      <div style={{ marginBottom: "2rem" }}>
        <Link href="/campaign-kits" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-muted)", textDecoration: "none", fontSize: "0.875rem", marginBottom: "1rem" }}>
          <ArrowLeft size={14} /> Back
        </Link>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>{kit.name}</h1>
              <span className={`badge ${kit.status === "active" ? "badge-approved" : "badge-info"}`}>{kit.status}</span>
            </div>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>{kit.goal}</p>
          </div>
          {avgScore !== null && (
            <div style={{ textAlign: "center", background: "var(--color-surface-2)", padding: "0.875rem 1.25rem", borderRadius: "8px", border: "1px solid var(--color-border)" }}>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: scoreColor(avgScore), lineHeight: 1 }}>{avgScore}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.25rem" }}>Avg Quality</div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", marginTop: "0.75rem" }}>
          {channels.map((ch) => (
            <span key={ch} className="badge badge-info">{ch}</span>
          ))}
          {kit.tone && <span className="badge badge-info">{kit.tone}</span>}
          {kit.budget_usd && <span className="badge badge-info">${kit.budget_usd}/mo</span>}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {/* Strategy */}
        {strategy && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <Target size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Strategy</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem" }}>
              <InfoBlock label="Core Message" value={strategy.core_message} />
              <InfoBlock label="Target Customer" value={strategy.target_customer} />
              <InfoBlock label="Offer" value={strategy.offer} />
              <InfoBlock label="Timeline" value={strategy.timeline} />
            </div>
            {strategy.kpis?.length > 0 && (
              <div style={{ marginTop: "1.25rem" }}>
                <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>KPI Targets</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                  {strategy.kpis.map((kpi, i) => (
                    <span key={i} style={{ padding: "0.3rem 0.625rem", background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)", borderRadius: "4px", fontSize: "0.8125rem", color: "var(--color-accent-2)" }}>
                      {kpi}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {strategy.risks?.length > 0 && (
              <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", background: "rgba(245,158,11,0.06)", borderRadius: "6px", border: "1px solid rgba(245,158,11,0.15)" }}>
                <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-warning)", marginBottom: "0.375rem" }}>⚠ Risks & Assumptions</p>
                {strategy.risks.map((r, i) => <p key={i} style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", marginBottom: "0.2rem" }}>• {r}</p>)}
              </div>
            )}
          </section>
        )}

        {/* Quality Scores */}
        {scores && Object.keys(scores).length > 0 && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <BarChart3 size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Asset Quality Scores</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
              {Object.entries(scores).map(([key, score]) => (
                <div key={key} style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <span style={{ fontSize: "0.8125rem", fontWeight: 500, textTransform: "capitalize" }}>{key.replace("_", " ")}</span>
                    <span style={{ fontSize: "1.125rem", fontWeight: 700, color: scoreColor(score.overall) }}>{score.overall}</span>
                  </div>
                  <div style={{ height: "4px", background: "var(--color-border)", borderRadius: "2px", overflow: "hidden" }}>
                    <div style={{ width: `${score.overall}%`, height: "100%", background: scoreColor(score.overall), borderRadius: "2px" }} />
                  </div>
                  {score.weakest_area && (
                    <p style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)", marginTop: "0.5rem" }}>
                      Fix: {score.recommended_fix}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Email Sequence */}
        {assets?.email_sequence && assets.email_sequence.length > 0 && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <Mail size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Email Sequence ({assets.email_sequence.length} emails)</h2>
              {scores?.email_sequence && <ScoreBadge score={scores.email_sequence.overall} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {assets.email_sequence.map((email, i) => (
                <div key={i} style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>Day {email.day} · {email.purpose}</span>
                  </div>
                  <p style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>Subject: {email.subject}</p>
                  <pre style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", lineHeight: 1.6, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{email.body}</pre>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Social Posts */}
        {assets?.social_posts && assets.social_posts.length > 0 && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <Share2 size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Social Posts ({assets.social_posts.length})</h2>
              {scores?.social_posts && <ScoreBadge score={scores.social_posts.overall} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
              {assets.social_posts.map((post, i) => (
                <div key={i} style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{post}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Ad Copy */}
        {assets?.ad_copy && assets.ad_copy.length > 0 && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <Target size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Ad Copy ({assets.ad_copy.length} variations)</h2>
              {scores?.ad_copy && <ScoreBadge score={scores.ad_copy.overall} />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
              {assets.ad_copy.map((ad, i) => (
                <div key={i} style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <span className="badge badge-info" style={{ marginBottom: "0.5rem" }}>{ad.platform}</span>
                  <p style={{ fontSize: "0.9375rem", fontWeight: 700, marginBottom: "0.375rem" }}>{ad.headline}</p>
                  <p style={{ fontSize: "0.8125rem", color: "var(--color-text-2)", marginBottom: "0.5rem", lineHeight: 1.5 }}>{ad.body}</p>
                  <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-accent)" }}>→ {ad.cta}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Landing Page */}
        {assets?.landing_page && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <FileText size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Landing Page Copy</h2>
              {scores?.landing_page && <ScoreBadge score={scores.landing_page.overall} />}
            </div>
            <div style={{ padding: "1.25rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
              <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.375rem" }}>{assets.landing_page.headline}</h3>
              <p style={{ fontSize: "1rem", color: "var(--color-text-2)", marginBottom: "1rem" }}>{assets.landing_page.subheadline}</p>
              {assets.landing_page.body_sections?.map((section, i) => (
                <p key={i} style={{ fontSize: "0.875rem", color: "var(--color-text-2)", marginBottom: "0.75rem", lineHeight: 1.6 }}>{section}</p>
              ))}
              <div style={{ marginTop: "0.75rem", padding: "0.75rem 1.25rem", background: "var(--color-accent)", borderRadius: "6px", display: "inline-block" }}>
                <p style={{ fontWeight: 700, fontSize: "0.9375rem" }}>{assets.landing_page.cta}</p>
              </div>
              {assets.landing_page.social_proof && (
                <p style={{ marginTop: "0.75rem", fontSize: "0.8125rem", color: "var(--color-accent-2)", fontStyle: "italic" }}>
                  "{assets.landing_page.social_proof}"
                </p>
              )}
            </div>
          </section>
        )}

        {/* Call Script + Follow-up */}
        {(assets?.call_script_opener || assets?.follow_up_plan) && (
          <section className="surface" style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <Phone size={16} style={{ color: "var(--color-accent)" }} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Call Script & Follow-up Plan</h2>
            </div>
            {assets.call_script_opener && (
              <div style={{ marginBottom: "1.25rem" }}>
                <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>Cold Call Opener</p>
                <div style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <p style={{ fontSize: "0.875rem", color: "var(--color-text-2)", lineHeight: 1.6 }}>{assets.call_script_opener}</p>
                </div>
              </div>
            )}
            {assets.follow_up_plan && (
              <div>
                <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>Follow-up Plan</p>
                <div style={{ padding: "1rem", background: "var(--color-surface-2)", borderRadius: "6px", border: "1px solid var(--color-border)" }}>
                  <p style={{ fontSize: "0.875rem", color: "var(--color-text-2)", lineHeight: 1.6 }}>{assets.follow_up_plan}</p>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 500, marginBottom: "0.25rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</p>
      <p style={{ fontSize: "0.875rem", color: "var(--color-text-2)", lineHeight: 1.5 }}>{value}</p>
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 80 ? "var(--color-accent-2)" : score >= 60 ? "var(--color-warning)" : "var(--color-danger)";
  const bg = score >= 80 ? "rgba(16,185,129,0.1)" : score >= 60 ? "rgba(245,158,11,0.1)" : "rgba(244,63,94,0.1)";
  return (
    <span style={{ padding: "0.2rem 0.5rem", background: bg, color, borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
      {score >= 80 ? <CheckCircle size={10} style={{ display: "inline", marginRight: "0.2rem" }} /> : <AlertTriangle size={10} style={{ display: "inline", marginRight: "0.2rem" }} />}
      {score}
    </span>
  );
}