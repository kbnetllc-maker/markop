import type { SupabaseClient } from "@supabase/supabase-js";

export interface WorkspaceRow {
  id: string;
  name: string;
  business_description: string | null;
  industry: string | null;
  plan: string;
  ai_ops_used: number;
  ai_ops_limit: number;
  website: string | null;
  owner_email: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  trial_expires_at: string;
  created_at: string;
  // Brand Brain
  target_customer: string | null;
  products_services: string | null;
  tone: string | null;
  preferred_words: string[] | null;
  banned_words: string[] | null;
  competitors: string[] | null;
  proof_points: string[] | null;
  case_studies: string | null;
  pricing_notes: string | null;
  faqs: string | null;
  objections: string[] | null;
  compliance_rules: string | null;
  do_not_say: string[] | null;
}

export async function getWorkspace(
  supabase: SupabaseClient,
  userId: string
): Promise<WorkspaceRow | null> {
  const { data } = await supabase
    .from("workspace_users")
    .select("workspaces(*)")
    .eq("user_id", userId)
    .single();
  return (data as unknown as { workspaces: WorkspaceRow })?.workspaces ?? null;
}

/** Build brand context string for AI prompts */
export function buildBrandContext(workspace: WorkspaceRow): string {
  const parts: string[] = [];
  if (workspace.business_description) parts.push(`Business: ${workspace.business_description}`);
  if (workspace.industry) parts.push(`Industry: ${workspace.industry}`);
  if (workspace.target_customer) parts.push(`Target customer: ${workspace.target_customer}`);
  if (workspace.products_services) parts.push(`Products/services: ${workspace.products_services}`);
  if (workspace.tone) parts.push(`Tone: ${workspace.tone}`);
  if (workspace.proof_points?.length) parts.push(`Proof points: ${workspace.proof_points.join("; ")}`);
  if (workspace.pricing_notes) parts.push(`Pricing: ${workspace.pricing_notes}`);
  if (workspace.objections?.length) parts.push(`Common objections: ${workspace.objections.join("; ")}`);
  if (workspace.banned_words?.length) parts.push(`NEVER use these words: ${workspace.banned_words.join(", ")}`);
  if (workspace.do_not_say?.length) parts.push(`Do not say: ${workspace.do_not_say.join("; ")}`);
  if (workspace.compliance_rules) parts.push(`Compliance rules: ${workspace.compliance_rules}`);
  return parts.join("\n");
}