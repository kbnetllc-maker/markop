import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"
import { recordAIOperation } from "@/lib/claude"
import { getAnthropicClient, MODEL } from "@/lib/anthropic-client"
import { z } from "zod"

const schema = z.object({
  transcript: z.string().min(20).max(50_000),
  call_date: z.string().datetime().optional(),
  call_duration_minutes: z.number().int().min(0).max(600).nullable().optional(),
})

interface ExtractedCall {
  pain_points: string[]
  objections_raised: string[]
  budget_signal: string | null
  decision_timeline: string | null
  next_steps_promised: string[]
  proof_points_that_resonated: string[]
  lead_temperature: "hot" | "warm" | "cold" | "unknown"
  recommended_score_adjustment: number
  score_reason: string
  summary: string
}

function parseJSON<T>(text: string): T {
  const clean = text.replace(/```json|```/g, "").trim()
  const match = clean.match(/[\[{][\s\S]*[\]}]/)
  if (!match) throw new Error("No JSON in response")
  return JSON.parse(match[0]) as T
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const workspace = await getWorkspace(supabase, user.id)
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

    if (workspace.ai_ops_used >= workspace.ai_ops_limit && workspace.plan !== "scale") {
      return NextResponse.json({ error: "AI operations limit reached." }, { status: 403 })
    }

    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    const { transcript, call_date, call_duration_minutes } = parsed.data

    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", params.id)
      .single()

    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    if (lead.workspace_id !== workspace.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const businessDesc = workspace.business_description ?? workspace.name

    // Step 1: Extract structured data
    const extractRes = await getAnthropicClient().messages.create({
      model: MODEL,
      max_tokens: 1500,
      messages: [{
        role: "user",
        content: `Analyze this sales call transcript. Extract all structured data that should update the CRM record.

Business selling: ${businessDesc}
Lead: ${lead.name} at ${lead.company ?? "unknown company"} (${lead.title ?? "unknown title"})

TRANSCRIPT:
${transcript.slice(0, 8000)}

Return ONLY valid JSON:
{
  "pain_points": ["specific pain points mentioned by the prospect"],
  "objections_raised": ["specific objections they raised"],
  "budget_signal": "what they said about budget, or null",
  "decision_timeline": "when they said they'd decide, or null",
  "next_steps_promised": ["specific next steps you committed to"],
  "proof_points_that_resonated": ["things you said that they responded positively to"],
  "lead_temperature": "hot|warm|cold|unknown",
  "recommended_score_adjustment": -20 to +30,
  "score_reason": "one sentence why",
  "summary": "2-3 sentence plain English summary of the call outcome"
}`,
      }],
    })

    const extracted = parseJSON<ExtractedCall>((extractRes.content[0] as { type: string; text: string }).text)
    await recordAIOperation(workspace.id, supabase) // bill the extract call now
    const newScore = Math.max(0, Math.min(100, (lead.score ?? 0) + (extracted.recommended_score_adjustment ?? 0)))

    // Step 2: Update lead record
    await supabase.from("leads").update({
      pain_points: extracted.pain_points,
      objections_raised: extracted.objections_raised,
      budget_signal: extracted.budget_signal,
      decision_timeline: extracted.decision_timeline,
      next_steps_promised: extracted.next_steps_promised,
      score: newScore,
      last_contacted_at: call_date ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", params.id)

    // Step 3: Activity log
    await supabase.from("lead_activities").insert({
      lead_id: params.id,
      workspace_id: workspace.id,
      type: "call_transcript",
      description: extracted.summary,
      metadata: {
        transcript: transcript.slice(0, 5000),
        extracted_data: extracted,
        call_duration_minutes,
      },
    })

    // Step 4: Draft follow-up
    const followupRes = await getAnthropicClient().messages.create({
      model: MODEL,
      max_tokens: 600,
      messages: [{
        role: "user",
        content: `Write a follow-up email for this sales call. Reference specific things discussed.

Business: ${businessDesc}
Lead: ${lead.name} at ${lead.company ?? "their company"}
Call summary: ${extracted.summary}
Next steps promised: ${extracted.next_steps_promised?.join(", ") ?? "none"}
Objections raised: ${extracted.objections_raised?.join(", ") ?? "none"}
Pain points: ${extracted.pain_points?.join(", ") ?? "none"}

Rules: under 120 words, reference the call naturally, address at least one objection or next step, no generic openers.

Return ONLY valid JSON: {"subject": "...", "body": "..."}`,
      }],
    })

    const followup = parseJSON<{ subject: string; body: string }>(
      (followupRes.content[0] as { type: string; text: string }).text
    )
    await recordAIOperation(workspace.id, supabase) // bill the follow-up draft call

    await supabase.from("approval_queue").insert({
      workspace_id: workspace.id,
      type: "email_draft",
      title: `Post-call follow-up: ${lead.name}`,
      description: `Score updated ${lead.score ?? 0} → ${newScore}. ${extracted.score_reason}`,
      payload: {
        lead_id: params.id,
        ...followup,
        reasoning: extracted.score_reason,
        risk_level: "medium",
      },
      related_lead_id: params.id,
    })

    // Step 5: Update brand brain with objections + proof points
    let brainUpdates = 0
    for (const objection of (extracted.objections_raised ?? [])) {
      const { data: existing } = await supabase
        .from("brand_learnings")
        .select("id, weight")
        .eq("workspace_id", workspace.id)
        .eq("signal", objection)
        .maybeSingle()
      if (existing) {
        await supabase.from("brand_learnings")
          .update({ weight: existing.weight + 1, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
      } else {
        await supabase.from("brand_learnings").insert({
          workspace_id: workspace.id,
          type: "objection",
          signal: objection,
          source: "transcript",
        })
      }
      brainUpdates++
    }
    for (const proof of (extracted.proof_points_that_resonated ?? [])) {
      const { data: existing } = await supabase
        .from("brand_learnings")
        .select("id, weight")
        .eq("workspace_id", workspace.id)
        .eq("signal", proof)
        .maybeSingle()
      if (existing) {
        await supabase.from("brand_learnings")
          .update({ weight: existing.weight + 1, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
      } else {
        await supabase.from("brand_learnings").insert({
          workspace_id: workspace.id,
          type: "proof_point",
          signal: proof,
          source: "transcript",
        })
      }
      brainUpdates++
    }

    return NextResponse.json({
      success: true,
      extracted,
      old_score: lead.score ?? 0,
      new_score: newScore,
      follow_up_queued: true,
      brand_brain_updated: brainUpdates,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
