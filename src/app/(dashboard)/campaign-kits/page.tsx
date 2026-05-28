import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import Link from "next/link";
import { Plus, TrendingUp, Star, Clock, ArrowRight } from "lucide-react";

export default async function CampaignKitsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const workspace = await getWorkspace(supabase, user.id);
  if (!workspace) redirect("/onboarding");

  const { data: kits } = await supabase
    .from("campaign_kits")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("created_at", { ascending: false });

  const allKits = kits ?? [];
  const activeKits = allKits.filter((k) => k.status === "active");
  const draftKits = allKits.filter((k) => k.status === "draft");

  function scoreColor(score: number) {
    if (score >= 80) return "var(--color-accent-2)";
    if (score >= 60) return "var(--color-warning)";
    return "var(--color-danger)";
  }

  return (
    <div className="page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.75rem" }}>
        <div className="page-header page-header--flush">
          <h1>Campaign Kits</h1>
          <p>Complete campaign packages — strategy, emails, ads, social, landing page.</p>
        </div>
        <Link href="/campaign-kits/new" className="btn btn-primary">
          <Plus size={13} /> Create Campaign Kit
        </Link>
      </div>

      {allKits.length === 0 ? (
        <div className="surface empty-state">
          <TrendingUp size={28} style={{ color: "var(--color-text-3)", margin: "0 auto 0.75rem" }} />
          <p style={{ marginBottom: "0.75rem" }}>No campaign kits yet.</p>
          <Link href="/campaign-kits/new" className="btn btn-primary btn-sm">
            <Plus size={13} /> Create your first kit
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {activeKits.length > 0 && (
            <section>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.875rem" }}>
                <Star size={14} style={{ color: "var(--color-accent-2)" }} />
                <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Active
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1rem" }}>
                {activeKits.map((kit) => <KitCard key={kit.id} kit={kit} scoreColor={scoreColor} />)}
              </div>
            </section>
          )}

          {draftKits.length > 0 && (
            <section>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.875rem" }}>
                <Clock size={14} style={{ color: "var(--color-text-muted)" }} />
                <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Drafts
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1rem" }}>
                {draftKits.map((kit) => <KitCard key={kit.id} kit={kit} scoreColor={scoreColor} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function KitCard({ kit, scoreColor }: { kit: Record<string, unknown>; scoreColor: (s: number) => string }) {
  const scores = kit.quality_scores as Record<string, { overall: number }> | null;
  const avgScore = scores
    ? Math.round(Object.values(scores).reduce((sum, s) => sum + s.overall, 0) / Object.values(scores).length)
    : null;
  const channels = (kit.channels as string[]) ?? [];
  const createdAt = new Date(kit.created_at as string).toLocaleDateString();

  return (
    <Link
      href={`/campaign-kits/${kit.id}`}
      className="stat-card"
    >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.625rem" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "0.25rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {kit.name as string}
            </h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {kit.goal as string}
            </p>
          </div>
          {avgScore !== null && (
            <div style={{ textAlign: "center", marginLeft: "1rem", flexShrink: 0 }}>
              <div style={{ fontSize: "1.25rem", fontWeight: 700, color: scoreColor(avgScore), lineHeight: 1 }}>{avgScore}</div>
              <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>quality</div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", marginBottom: "0.875rem" }}>
          {channels.map((ch) => (
            <span key={ch} className="badge badge-info">{ch}</span>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.75rem", color: "var(--color-text-3)" }}>{createdAt}</span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.75rem", color: "var(--color-accent)" }}>
            View kit <ArrowRight size={11} />
          </span>
        </div>
    </Link>
  );
}