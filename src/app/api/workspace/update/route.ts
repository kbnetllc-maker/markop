import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/workspace";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const workspace = await getWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const body = await req.json();

    // Allowlist of fields that can be updated
    const allowed = [
      "name", "description", "industry", "website",
      "target_customer", "products_services", "tone",
      "preferred_words", "banned_words", "competitors",
      "proof_points", "case_studies", "pricing_notes",
      "faqs", "objections", "compliance_rules", "do_not_say",
    ] as const;

    const update: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) {
        if (key === "description") {
          update["business_description"] = body[key];
        } else {
          update[key] = body[key];
        }
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: "No valid fields provided" }, { status: 400 });
    }

    const { error } = await supabase
      .from("workspaces")
      .update(update)
      .eq("id", workspace.id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}