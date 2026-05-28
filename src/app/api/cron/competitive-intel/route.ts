import { NextRequest, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"
import { assertPublicHttpUrl } from "@/lib/url-safety"
import { getAnthropicClient, MODEL } from "@/lib/anthropic-client"

interface IntelAnalysis {
  key_messages: string[]
  counter_angles: string[]
  positioning_gaps: string[]
}

function parseJSON<T>(text: string): T {
  const clean = text.replace(/```json|```/g, "").trim()
  const match = clean.match(/[\[{][\s\S]*[\]}]/)
  if (!match) throw new Error("No JSON in response")
  return JSON.parse(match[0]) as T
}

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createServiceClient()
  const weekOf = new Date().toISOString().split("T")[0]

  const { data: competitors } = await supabase
    .from("competitors")
    .select("id, workspace_id, name, url, last_headline, workspaces(business_description)")

  let processed = 0
  let failures = 0

  for (const competitor of competitors ?? []) {
    try {
      // Re-validate at fetch time: the host record may have changed
      // since the URL was first inserted (DNS rebinding mitigation).
      try {
        assertPublicHttpUrl(competitor.url)
      } catch (err) {
        console.warn(`Skipping unsafe competitor URL ${competitor.url}:`, err instanceof Error ? err.message : err)
        failures++
        continue
      }

      const res = await fetch(competitor.url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MarkOpBot/1.0)" },
        signal: AbortSignal.timeout(10_000),
        redirect: "manual", // do not follow redirects — a 30x can re-target a private IP
      })
      if (res.status >= 300 && res.status < 400) {
        failures++
        continue
      }
      if (!res.ok) {
        failures++
        continue
      }
      const html = await res.text()

      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
      const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i)
      const headline = (h1Match?.[1] ?? titleMatch?.[1] ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 300)

      if (!headline) {
        failures++
        continue
      }

      const changed = competitor.last_headline && headline !== competitor.last_headline
      const businessDesc = (competitor.workspaces as unknown as { business_description: string | null })?.business_description ?? ""

      const aiResponse = await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 800,
        messages: [{
          role: "user",
          content: `Analyze this competitor's positioning and generate counter-messaging angles.

Our business: ${businessDesc}
Competitor: ${competitor.name} (${competitor.url})
Their current headline: ${headline}
${changed ? `CHANGE DETECTED: Was "${competitor.last_headline}", now "${headline}"` : ""}

Return ONLY valid JSON:
{
  "key_messages": ["their main claims"],
  "counter_angles": ["3 specific counter-positioning statements for our campaigns"],
  "positioning_gaps": ["things they're not saying that we could own"]
}`,
        }],
      })

      const analysis = parseJSON<IntelAnalysis>((aiResponse.content[0] as { type: string; text: string }).text)

      await supabase.from("competitor_intel").insert({
        workspace_id: competitor.workspace_id,
        competitor_id: competitor.id,
        week_of: weekOf,
        headline,
        key_messages: analysis.key_messages,
        changes_from_last: changed ? `Headline changed from "${competitor.last_headline}" to "${headline}"` : null,
        counter_angles: analysis.counter_angles,
      })

      await supabase.from("competitors").update({
        last_scraped_at: new Date().toISOString(),
        last_headline: headline,
        change_detected: !!changed,
      }).eq("id", competitor.id)

      if (changed) {
        await supabase.from("approval_queue").insert({
          workspace_id: competitor.workspace_id,
          type: "competitive_intel",
          title: `${competitor.name} changed their messaging`,
          description: `Was: "${competitor.last_headline}" → Now: "${headline}"`,
          payload: {
            competitor_id: competitor.id,
            counter_angles: analysis.counter_angles,
            positioning_gaps: analysis.positioning_gaps,
            change: true,
            reasoning: "Competitor shifted positioning; counter-angles generated for your next campaign.",
            risk_level: "low",
          },
        })
      }

      processed++
    } catch (err) {
      console.error(`Intel scrape failed for ${competitor.url}:`, err)
      failures++
    }
  }

  return NextResponse.json({ success: true, processed, failures })
}
