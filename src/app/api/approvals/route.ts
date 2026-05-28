import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { learnFromAction } from "@/lib/brand-brain"

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const { id, action } = await req.json() as { id: string; action: "approve" | "reject" }
    if (!id || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    }

    const status = action === "approve" ? "approved" : "rejected"

    const { data: item, error } = await supabase
      .from("approval_queue")
      .update({
        status,
        approved_at: new Date().toISOString(),
        approved_by: user.id,
      })
      .eq("id", id)
      .eq("workspace_id", workspace.id)
      .eq("status", "pending")
      .select("type, title, description, payload")
      .single()

    if (error) throw error

    await supabase.from("audit_logs").insert({
      workspace_id: workspace.id,
      user_id: user.id,
      action_type: action,
      entity_type: "approval_queue",
      entity_id: id,
      description: `${action === "approve" ? "Approved" : "Rejected"} ${item?.type ?? "item"}: ${item?.title ?? id}`,
      metadata: { status },
    })

    // Fire-and-forget brand brain learning — never block the user response
    if (item) {
      const payload = (item.payload ?? {}) as Record<string, unknown>
      const original = (payload.body as string | undefined)
        ?? (payload.email_body as string | undefined)
        ?? (payload.content as string | undefined)
        ?? item.description
        ?? ""

      void learnFromAction(supabase, workspace.id, {
        action: action === "approve" ? "approved" : "rejected_and_edited",
        original_content: original,
        source: "approval_action",
      }).catch(() => {})
    }

    return NextResponse.json({ success: true, status })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
