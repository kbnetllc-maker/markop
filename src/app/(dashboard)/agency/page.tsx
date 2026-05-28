import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import AgencyClient from "./AgencyClient"

export default async function AgencyPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: agency } = await supabase
    .from("agencies")
    .select("id, name, brand_color")
    .eq("owner_user_id", user.id)
    .maybeSingle()

  if (!agency) redirect("/dashboard")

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

  const { data: templates } = await supabase
    .from("campaign_templates")
    .select("id, name, industry, description, use_count, created_at")
    .eq("agency_id", agency.id)
    .order("use_count", { ascending: false })
    .limit(20)

  const enriched = list.map((w) => ({
    ...w,
    lead_count: leadCounts[w.id] ?? 0,
    pending_approvals: approvalCounts[w.id] ?? 0,
  }))

  return (
    <AgencyClient
      agency={agency}
      workspaces={enriched}
      templates={templates ?? []}
    />
  )
}
