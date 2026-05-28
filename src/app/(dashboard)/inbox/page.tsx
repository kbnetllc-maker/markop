import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getWorkspace } from "@/lib/workspace"
import InboxClient from "./InboxClient"

export default async function InboxPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) redirect("/onboarding")

  const { data: items } = await supabase
    .from("approval_queue")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("created_at", { ascending: false })

  return (
    <div className="page-md">
      <div className="page-header">
        <h1>Inbox</h1>
        <p>AI-drafted actions waiting for your approval. Nothing is sent without your sign-off.</p>
      </div>
      <InboxClient items={items ?? []} />
    </div>
  )
}