"use client";
import { useState } from "react";
import type { DailyDigest } from "@/lib/types";

const URGENCY_DOT: Record<string, string> = { high: "text-rose-400", medium: "text-amber-400", low: "text-slate-500" };
const URGENCY_CHAR: Record<string, string> = { high: "●", medium: "◐", low: "○" };

interface Props { digest: DailyDigest | null; workspaceId: string; }

export default function DailyBrief({ digest, workspaceId }: Props) {
  const [generating, setGenerating] = useState(false);

  async function regenerate() {
    setGenerating(true);
    await fetch("/api/digest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId }) });
    window.location.reload();
  }

  if (!digest) {
    return (
      <div className="surface p-6">
        <div className="text-xs text-slate-400 uppercase tracking-wide mb-3">Today&apos;s Brief</div>
        <p className="text-slate-500 text-sm mb-4">No brief generated yet today.</p>
        <button onClick={regenerate} disabled={generating}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
          {generating ? "Generating..." : "Generate Brief"}
        </button>
      </div>
    );
  }

  return (
    <div className="surface p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="text-xs text-slate-400 uppercase tracking-wide">Today&apos;s Brief</div>
        <button onClick={regenerate} disabled={generating}
          className="text-xs text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-50">
          {generating ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <p className="text-slate-300 text-sm leading-relaxed mb-6">{digest.summary}</p>

      {digest.priority_actions?.length > 0 && (
        <div className="mb-6">
          <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">Priority Actions</div>
          <div className="space-y-2">
            {digest.priority_actions.map((action, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className={`text-xs mt-0.5 shrink-0 ${URGENCY_DOT[action.urgency]}`}>{URGENCY_CHAR[action.urgency]}</span>
                <span className="text-sm text-slate-300">{action.action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {digest.pipeline_leaks?.length > 0 && (
        <div className="mb-4">
          <div className="text-xs text-slate-500 uppercase tracking-wide mb-2">Pipeline Leaks</div>
          <div className="space-y-2">
            {digest.pipeline_leaks.map((leak, i) => (
              <div key={i} className="surface-2 p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-white text-sm font-medium">{leak.stage}</span>
                  <span className="text-xs text-slate-400">{leak.count} leads · {leak.avg_days_stuck}d avg</span>
                </div>
                <div className="text-xs text-indigo-400">{leak.recommendation}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {digest.pending_approvals_count > 0 && (
        <div className="border border-amber-500/20 bg-amber-500/5 rounded-lg px-3 py-2 text-amber-300 text-sm">
          {digest.pending_approvals_count} action{digest.pending_approvals_count > 1 ? "s" : ""} waiting for approval
        </div>
      )}
    </div>
  );
}