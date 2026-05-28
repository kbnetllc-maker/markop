import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { detectPipelineLeaks, recordAIOperation } from "@/lib/claude"

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    if (workspace.ai_ops_used >= workspace.ai_ops_limit) {
      return NextResponse.json({ error: "AI ops limit reached. Please upgrade your plan." }, { status: 402 })
    }

    const { data: leads } = await supabase
      .from("leads")
      .select("pipeline_stage_id, last_contacted_at, created_at")
      .eq("workspace_id", workspace.id)

    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name")
      .eq("workspace_id", workspace.id)

    const now = Date.now()
    const stageData = (stages ?? []).map((s) => {
      const stageLeads = (leads ?? []).filter((l) => l.pipeline_stage_id === s.id)
      const days = stageLeads.map((l) => {
        const ref = l.last_contacted_at ?? l.created_at
        return Math.floor((now - new Date(ref).getTime()) / 86400000)
      })
      return {
        stage: s.name,
        leads: stageLeads.length,
        avg_days: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : 0,
        oldest_days: days.length ? Math.max(...days) : 0,
      }
    })

    const leaks = await detectPipelineLeaks({
      stageData,
      businessDescription: workspace.business_description ?? "",
    })

    await recordAIOperation(workspace.id, supabase)

    await supabase.from("approval_queue").insert({
      workspace_id: workspace.id,
      type: "pipeline_analysis",
      title: `Pipeline leak report — ${leaks.length} issues found`,
      description: `Detected ${leaks.length} potential pipeline bottlenecks across your stages.`,
      payload: { leaks },
      status: "pending",
    })

    return NextResponse.json({ leaks })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}