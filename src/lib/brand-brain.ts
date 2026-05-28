import type { SupabaseClient } from "@supabase/supabase-js"
import Anthropic from "@anthropic-ai/sdk"
import fs from "fs"
import path from "path"

const MODEL = "claude-sonnet-4-6"

function readKeyFromEnvLocal(): string | undefined {
  try {
    const content = fs.readFileSync(path.join(process.cwd(), ".env.local"), "utf8")
    return content.match(/^ANTHROPIC_API_KEY=(.+)$/m)?.[1]?.trim()
  } catch { return undefined }
}

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY || readKeyFromEnvLocal()
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured")
  return new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" })
}

// Stable system prompt cached for 5 min — saves ~90% of input tokens
// across rapid approval/reject sequences.
const LEARNING_SYSTEM = [{ type: "text" as const, text: "You are MarkOp's brand voice learning engine. Extract reusable brand voice patterns from marketing content signals. Focus on: tone, length, formality, word choices, offer framing, CTA style.", cache_control: { type: "ephemeral" } as const }]

export type LearnAction = "approved" | "rejected_and_edited" | "deal_closed" | "deal_lost"

export interface LearnInput {
  action: LearnAction
  original_content?: string | null
  edited_content?: string | null
  outcome?: string | null
  source?: string
}

interface ExtractedLearning {
  type: "approved_pattern" | "rejected_pattern" | "winning_offer" | "losing_offer"
  signal: string
  example?: string
}

/**
 * Extract learnings from a signal and persist them to brand_learnings.
 * Returns the number of learnings added or strengthened.
 */
export async function learnFromAction(
  supabase: SupabaseClient,
  workspaceId: string,
  input: LearnInput
): Promise<number> {
  const { action, original_content, edited_content, outcome, source = "approval_action" } = input

  if (!original_content && !outcome) return 0

  // Check AI ops budget before spending an op on learning. Scale plan
  // is treated as unlimited; everyone else is capped.
  const { data: ws } = await supabase
    .from("workspaces")
    .select("ai_ops_used, ai_ops_limit, plan")
    .eq("id", workspaceId)
    .maybeSingle()
  if (!ws) return 0
  if (ws.plan !== "scale" && (ws.ai_ops_used ?? 0) >= (ws.ai_ops_limit ?? 0)) {
    // Budget exhausted — silently skip learning rather than failing the approval.
    return 0
  }

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 600,
    system: LEARNING_SYSTEM,
    messages: [{
      role: "user",
      content: `Action: ${action}
Original content: ${original_content?.slice(0, 500) ?? "N/A"}
${edited_content ? `Edited to: ${edited_content.slice(0, 500)}` : ""}
${outcome ? `Business outcome: ${outcome}` : ""}
Source: ${source}

Extract 1-3 specific, reusable brand voice learnings from this signal.

Return ONLY valid JSON array:
[
  {
    "type": "approved_pattern|rejected_pattern|winning_offer|losing_offer",
    "signal": "concise pattern description, under 15 words",
    "example": "short quote or example from the content"
  }
]

If no clear learning exists, return an empty array: []`,
    }],
  })

  const text = (response.content[0] as { type: string; text: string }).text
  const clean = text.replace(/```json|```/g, "").trim()
  const match = clean.match(/\[[\s\S]*\]/)
  const learnings: ExtractedLearning[] = match ? JSON.parse(match[0]) : []

  let added = 0
  for (const learning of learnings) {
    const { data: existing } = await supabase
      .from("brand_learnings")
      .select("id, weight")
      .eq("workspace_id", workspaceId)
      .eq("signal", learning.signal)
      .maybeSingle()

    if (existing) {
      await supabase.from("brand_learnings")
        .update({ weight: existing.weight + 1, updated_at: new Date().toISOString() })
        .eq("id", existing.id)
    } else {
      await supabase.from("brand_learnings").insert({
        workspace_id: workspaceId,
        type: learning.type,
        signal: learning.signal,
        example: learning.example ?? null,
        source,
      })
    }
    added++
  }

  // Always record the AI op — we spent a Claude call whether or not the
  // model returned learnings. Without this, approval spam would silently
  // exhaust the ANTHROPIC bill outside the workspace's metered budget.
  await supabase.rpc("increment_ai_ops", { workspace_id: workspaceId })

  if (added > 0) {
    const { count } = await supabase
      .from("brand_learnings")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)

    const score = Math.min(100, Math.floor((count ?? 0) * 2.5))

    await supabase.from("brand_voice_scores").upsert({
      workspace_id: workspaceId,
      score,
      total_learnings: count ?? 0,
      last_calculated: new Date().toISOString(),
    })
  }

  return added
}

/**
 * Fetch top brand learnings as a context string for AI prompts.
 * Returns empty string if no learnings exist.
 */
export async function getBrandLearnings(
  supabase: SupabaseClient,
  workspaceId: string
): Promise<string> {
  const { data: learnings } = await supabase
    .from("brand_learnings")
    .select("type, signal, example, weight")
    .eq("workspace_id", workspaceId)
    .order("weight", { ascending: false })
    .limit(10)

  if (!learnings?.length) return ""

  const approved = learnings.filter((l) => l.type === "approved_pattern" || l.type === "winning_offer")
  const rejected = learnings.filter((l) => l.type === "rejected_pattern" || l.type === "losing_offer")

  const lines: string[] = ["", "BRAND VOICE LEARNINGS (from past approved content — follow these):"]
  if (approved.length) {
    lines.push("DO:")
    for (const l of approved) {
      lines.push(`- ${l.signal}${l.example ? ` (e.g. "${l.example}")` : ""}`)
    }
  }
  if (rejected.length) {
    lines.push("AVOID:")
    for (const l of rejected) {
      lines.push(`- ${l.signal}${l.example ? ` (e.g. "${l.example}")` : ""}`)
    }
  }
  return lines.join("\n")
}
