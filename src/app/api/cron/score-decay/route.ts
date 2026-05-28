import { NextRequest, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"

const DECAY_RULES = [
  { days: 30, penalty: 15 },
  { days: 14, penalty: 10 },
  { days: 7, penalty: 5 },
]

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createServiceClient()
  const now = Date.now()

  for (const rule of DECAY_RULES) {
    const cutoff = new Date(now - rule.days * 86_400_000).toISOString()
    const { error } = await supabase.rpc("apply_score_decay", {
      cutoff_date: cutoff,
      penalty: rule.penalty,
    })
    if (error) console.error(`Decay rule (${rule.days}d / -${rule.penalty}) failed:`, error)
  }

  // Clear hot window flags older than 48 hours
  const hotCutoff = new Date(now - 48 * 3_600_000).toISOString()
  await supabase
    .from("leads")
    .update({ hot_window_detected_at: null, email_opens_24h: 0 })
    .lt("hot_window_detected_at", hotCutoff)

  return NextResponse.json({ success: true })
}
