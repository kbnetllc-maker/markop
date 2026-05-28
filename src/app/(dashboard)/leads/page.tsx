import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import { Users, Plus } from "lucide-react"
import LeadsTable from "./LeadsTable"

export default async function LeadsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("score", { ascending: false, nullsFirst: false })

  return (
    <div className="page" style={{ maxWidth: "1200px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.75rem" }}>
        <div className="page-header page-header--flush">
          <h1>Leads</h1>
          <p>{(leads ?? []).length} contacts in your pipeline</p>
        </div>
        <a href="/leads/import" className="btn btn-primary">
          <Plus size={13} /> Import Leads
        </a>
      </div>

      {(leads ?? []).length === 0 ? (
        <div className="surface empty-state">
          <Users size={28} style={{ color: "var(--color-text-3)", margin: "0 auto 0.75rem" }} />
          <p style={{ marginBottom: "0.75rem" }}>No leads yet.</p>
          <a href="/leads/import" className="btn btn-primary btn-sm">Import leads →</a>
        </div>
      ) : (
        <LeadsTable leads={leads ?? []} />
      )}
    </div>
  )
}