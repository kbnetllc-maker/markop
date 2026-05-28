import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { data: agency } = await supabase
      .from("agencies")
      .select("id, name")
      .eq("owner_user_id", user.id)
      .maybeSingle()

    if (!agency) return NextResponse.json({ error: "Not an agency account" }, { status: 403 })

    const { data: workspaces } = await supabase
      .from("workspaces")
      .select("id, name, client_name, plan, ai_ops_used, ai_ops_limit, created_at")
      .eq("agency_id", agency.id)
      .order("created_at", { ascending: false })

    const list = workspaces ?? []
    const ids = list.map((w) => w.id)

    let leadCounts: Record<string, number> = {}
    let approvalCounts: Record<string, number> = {}

    if (ids.length > 0) {
      const [{ data: leadRows }, { data: approvalRows }] = await Promise.all([
        supabase.from("leads").select("workspace_id").in("workspace_id", ids),
        supabase.from("approval_queue").select("workspace_id").in("workspace_id", ids).eq("status", "pending"),
      ])
      leadCounts = (leadRows ?? []).reduce<Record<string, number>>((acc, r) => {
        acc[r.workspace_id] = (acc[r.workspace_id] ?? 0) + 1
        return acc
      }, {})
      approvalCounts = (approvalRows ?? []).reduce<Record<string, number>>((acc, r) => {
        acc[r.workspace_id] = (acc[r.workspace_id] ?? 0) + 1
        return acc
      }, {})
    }

    return NextResponse.json({
      agency: { id: agency.id, name: agency.name },
      workspaces: list.map((w) => ({
        ...w,
        lead_count: leadCounts[w.id] ?? 0,
        pending_approvals: approvalCounts[w.id] ?? 0,
      })),
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
