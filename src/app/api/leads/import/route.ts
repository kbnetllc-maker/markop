import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { z } from "zod"

const leadSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email().nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  company: z.string().max(255).nullable().optional(),
  title: z.string().max(255).nullable().optional(),
  source: z.string().max(100).default("csv_import"),
  notes: z.string().max(2000).nullable().optional(),
})

const bodySchema = z.object({
  leads: z.array(leadSchema).min(1).max(1000),
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    const parsed = bodySchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 })
    }

    const { leads } = parsed.data

    const { data: existing } = await supabase
      .from("leads")
      .select("email")
      .eq("workspace_id", workspace.id)
      .not("email", "is", null)

    const existingEmails = new Set((existing ?? []).map((r) => r.email?.toLowerCase()))

    const toInsert: typeof leads = []
    const skipped: number[] = []

    leads.forEach((lead, i) => {
      const email = lead.email?.toLowerCase()
      if (email && existingEmails.has(email)) {
        skipped.push(i)
      } else {
        if (email) existingEmails.add(email)
        toInsert.push(lead)
      }
    })

    const rows = toInsert.map((lead) => ({
      workspace_id: workspace.id,
      name: lead.name,
      email: lead.email ?? null,
      phone: lead.phone ?? null,
      company: lead.company ?? null,
      title: lead.title ?? null,
      source: lead.source,
      notes: lead.notes ?? null,
      status: "new" as const,
    }))

    const { error } = await supabase.from("leads").insert(rows)
    if (error) throw error

    return NextResponse.json({
      imported: rows.length,
      skipped: skipped.length,
      errors: [],
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
