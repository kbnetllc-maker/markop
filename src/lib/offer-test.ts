import type { SupabaseClient } from "@supabase/supabase-js"

/**
 * Offer test counter helpers.
 *
 * `offer_variants` carries `leads_sent`, `leads_replied`, `leads_converted`,
 * and `revenue_attributed` — these are bumped from the activity, close, and
 * variant-assignment paths so the Offer Test tab shows real conversion data.
 *
 * Increments use read-then-update. The race window is small (a single
 * user driving activity events) and the worst-case loss is one undercount;
 * acceptable for an attribution dashboard. Upgrade to a Postgres function
 * with `update ... returning` if higher concurrency becomes a concern.
 */

export type VariantCounter = "leads_sent" | "leads_replied" | "leads_converted"

export async function bumpVariantCounter(
  supabase: SupabaseClient,
  variantId: string,
  counter: VariantCounter,
  delta = 1
): Promise<void> {
  const { data } = await supabase
    .from("offer_variants")
    .select(counter)
    .eq("id", variantId)
    .maybeSingle()
  if (!data) return
  const current = ((data as Record<string, number | null>)[counter] ?? 0) as number
  await supabase
    .from("offer_variants")
    .update({ [counter]: current + delta })
    .eq("id", variantId)
}

export async function addVariantRevenue(
  supabase: SupabaseClient,
  variantId: string,
  amountUsd: number
): Promise<void> {
  if (!amountUsd || amountUsd <= 0) return
  const { data } = await supabase
    .from("offer_variants")
    .select("revenue_attributed")
    .eq("id", variantId)
    .maybeSingle()
  if (!data) return
  const current = (data.revenue_attributed as number | null) ?? 0
  await supabase
    .from("offer_variants")
    .update({ revenue_attributed: current + amountUsd })
    .eq("id", variantId)
}

/**
 * Round-robin assign newly created variants to all unassigned leads in the
 * campaign. Called once at variant creation so subsequent close / reply
 * events flow into the right variant's counters.
 */
export async function assignVariantsToCampaignLeads(
  supabase: SupabaseClient,
  workspaceId: string,
  campaignId: string,
  variantIds: string[]
): Promise<number> {
  if (variantIds.length === 0) return 0

  const { data: leads } = await supabase
    .from("leads")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("campaign_id", campaignId)
    .is("offer_variant_id", null)

  if (!leads?.length) return 0

  let assigned = 0
  for (let i = 0; i < leads.length; i++) {
    const variantId = variantIds[i % variantIds.length]
    const { error } = await supabase
      .from("leads")
      .update({ offer_variant_id: variantId })
      .eq("id", leads[i].id)
    if (!error) assigned++
  }
  return assigned
}
