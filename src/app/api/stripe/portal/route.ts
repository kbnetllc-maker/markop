/**
 * POST /api/stripe/portal
 * Creates a Stripe Customer Portal session so subscribers can
 * upgrade, downgrade, cancel, and update payment without contacting support.
 * Returns { url } — the caller redirects there.
 */
import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2025-02-24.acacia" })
}

export async function POST(req: NextRequest) {
  void req // no body needed

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const workspace = await getWorkspace(supabase, user.id)
  if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 })

  if (!workspace.stripe_customer_id) {
    return NextResponse.json(
      { error: "No active subscription to manage. Upgrade to a paid plan first." },
      { status: 400 }
    )
  }

  const stripe = getStripe()
  const session = await stripe.billingPortal.sessions.create({
    customer: workspace.stripe_customer_id,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings`,
  })

  return NextResponse.json({ url: session.url })
}
