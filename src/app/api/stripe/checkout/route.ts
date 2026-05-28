import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2025-02-24.acacia" });
}

const PLANS: Record<string, { price: string; ops_limit: number }> = {
  starter: { price: process.env.STRIPE_STARTER_PRICE_ID ?? "", ops_limit: 50 },
  growth:  { price: process.env.STRIPE_GROWTH_PRICE_ID ?? "",  ops_limit: 200 },
  scale:   { price: process.env.STRIPE_SCALE_PRICE_ID  ?? "",  ops_limit: 99999 },
};

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const schema = z.object({ plan: z.enum(["starter", "growth", "scale"]) });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid plan" }, { status: 400 });

  const { plan } = parsed.data;
  const planConfig = PLANS[plan];

  const { data: ws } = await supabase
    .from("workspace_users")
    .select("workspaces(id, stripe_customer_id)")
    .eq("user_id", user.id)
    .single();

  const workspace = (ws as unknown as { workspaces: { id: string; stripe_customer_id: string | null } })?.workspaces;
  if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: planConfig.price, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings?upgraded=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings`,
    ...(workspace.stripe_customer_id ? { customer: workspace.stripe_customer_id } : {}),
    metadata: {
      workspace_id: workspace.id,
      plan,
      ops_limit: String(planConfig.ops_limit),
    },
  });

  return NextResponse.json({ url: session.url });
}