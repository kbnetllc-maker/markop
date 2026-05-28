import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"
import { v4 as uuidv4 } from "uuid"

export async function POST(req: NextRequest) {
  try {
    // Use user client only for auth check, service client for inserts
    // (RLS on workspaces uses get_user_workspace_id() which returns NULL for new users,
    //  blocking the bootstrap insert — service client bypasses RLS safely here)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { name, industry, description } = await req.json() as {
      name: string
      industry?: string
      description?: string
    }

    if (!name?.trim()) {
      return NextResponse.json({ error: "Workspace name is required" }, { status: 400 })
    }

    const serviceClient = createServiceClient()

    // Check if workspace already exists for this user
    const { data: existing } = await serviceClient
      .from("workspace_users")
      .select("workspace_id")
      .eq("user_id", user.id)
      .single()

    if (existing) {
      return NextResponse.json({ error: "Workspace already exists" }, { status: 409 })
    }

    const workspaceId = uuidv4()

    const { error: wsError } = await serviceClient.from("workspaces").insert({
      id: workspaceId,
      name: name.trim(),
      owner_email: user.email ?? "",
      industry: industry || null,
      business_description: description || null,
      plan: "trial",
      ai_ops_used: 0,
      ai_ops_limit: 10,
    })

    if (wsError) throw wsError

    const { error: wuError } = await serviceClient.from("workspace_users").insert({
      workspace_id: workspaceId,
      user_id: user.id,
      role: "owner",
    })

    if (wuError) throw wuError

    return NextResponse.json({ workspace_id: workspaceId })
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}