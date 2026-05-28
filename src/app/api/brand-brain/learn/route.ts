import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { learnFromAction } from "@/lib/brand-brain"
import { z } from "zod"

const schema = z.object({
  action: z.enum(["approved", "rejected_and_edited", "deal_closed", "deal_lost"]),
  original_content: z.string().nullable().optional(),
  edited_content: z.string().nullable().optional(),
  outcome: z.string().nullable().optional(),
  source: z.string().default("approval_action"),
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 })
    }

    const added = await learnFromAction(supabase, workspace.id, parsed.data)
    return NextResponse.json({ success: true, learnings_added: added })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
