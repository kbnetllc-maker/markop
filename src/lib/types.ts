export type Plan = "trial" | "starter" | "growth" | "scale";
export type LeadStatus = "new" | "contacted" | "qualified" | "proposal" | "closed_won" | "closed_lost";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "edited";
export type CampaignStatus = "draft" | "active" | "paused" | "completed";
export type RiskLevel = "low" | "medium" | "high";
export type OperatorMode = "strategist" | "prospector" | "closer" | "content" | "analyst" | "admin";

export interface Workspace {
  id: string;
  name: string;
  owner_email: string;
  industry: string | null;
  business_description: string | null;
  website: string | null;
  plan: Plan;
  ai_ops_used: number;
  ai_ops_limit: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  trial_expires_at: string;
  created_at: string;
  // Brand Brain fields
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

export interface Lead {
  id: string;
  workspace_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  title: string | null;
  source: string;
  status: LeadStatus;
  score: number;
  score_breakdown: { recency: number; engagement: number; fit: number } | null;
  tags: string[];
  notes: string | null;
  last_contacted_at: string | null;
  next_followup_at: string | null;
  campaign_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  workspace_id: string;
  type: "email_sent" | "email_opened" | "email_replied" | "call" | "meeting" | "note" | "status_change";
  description: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CampaignStrategy {
  summary: string;
  target_persona: string;
  key_message: string;
  channels: string[];
  budget_breakdown: Record<string, string>;
  timeline: string;
  kpis: string[];
}

export interface CampaignAssets {
  subject_lines: string[];
  email_bodies: string[];
  ad_copy: string[];
  cta_options: string[];
  landing_page_headline: string;
  landing_page_subheadline: string;
}

export interface FollowUpEmail {
  day: number;
  subject: string;
  body: string;
  trigger: "no_reply" | "opened_not_replied" | "clicked";
}

export interface CampaignMetrics {
  sent: number;
  opened: number;
  clicked: number;
  replied: number;
  converted: number;
}

export interface Campaign {
  id: string;
  workspace_id: string;
  name: string;
  goal: string;
  type: string;
  status: CampaignStatus;
  target_audience: string | null;
  geography: string | null;
  budget_usd: number | null;
  strategy: CampaignStrategy | null;
  assets: CampaignAssets | null;
  follow_up_sequence: FollowUpEmail[] | null;
  metrics: CampaignMetrics | null;
  ai_recommendations: string[] | null;
  created_at: string;
  updated_at: string;
}

export type ApprovalItemType =
  | "email_draft"
  | "campaign_launch"
  | "follow_up"
  | "status_change"
  | "social_post"
  | "ad_copy"
  | "lead_import"
  | "lead_score_update"
  | "crm_update"
  | "campaign_plan"
  | "follow_up_task"
  | "website_recommendation"
  | "budget_recommendation"
  | "internal_analysis"
  | "campaign_kit"
  | "pipeline_analysis";

export interface ApprovalItem {
  id: string;
  workspace_id: string;
  type: ApprovalItemType;
  title: string;
  description: string | null;
  payload: Record<string, unknown>;
  related_lead_id: string | null;
  related_campaign_id: string | null;
  status: ApprovalStatus;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
}

export interface DailyDigest {
  summary: string;
  hot_leads: Array<{ id: string; name: string; score: number; reason: string }>;
  pipeline_leaks: Array<{ stage: string; count: number; avg_days_stuck: number; recommendation: string }>;
  campaign_recommendations: Array<{ campaign_id: string; name: string; recommendation: string }>;
  priority_actions: Array<{ action: string; urgency: "high" | "medium" | "low"; lead_id?: string }>;
  pending_approvals_count: number;
  suggested_command?: string;
}

export interface CommandResult {
  plan: {
    goal: string;
    interpreted_as: string;
    strategy_summary: string;
    estimated_leads: number;
    timeline: string;
  };
  campaign: Partial<Campaign> & {
    name: string;
    type: string;
    target_audience: string | null;
    geography: string | null;
    budget_usd: number | null;
    strategy: CampaignStrategy;
    assets: CampaignAssets;
  };
  follow_up_sequence: FollowUpEmail[];
  pipeline_stages_created: string[];
  budget_allocation: Record<string, string>;
  approval_items_queued: number;
  warnings: string[];
  next_best_command?: string;
  campaign_id?: string;
}

export interface PipelineLeakResult {
  stage: string;
  severity: "high" | "medium" | "low";
  problem: string;
  recommendation: string;
}

export interface ScoreResult {
  score: number;
  breakdown: { recency: number; engagement: number; fit: number };
  reasoning: string;
}

export interface FollowUpDraft {
  subject: string;
  body: string;
  reasoning: string;
}

export interface CampaignAnalysis {
  analysis: string;
  recommendations: string[];
  offer_feedback: string;
  messaging_feedback: string;
}

// ─── Campaign Kit ─────────────────────────────────────────────────────────────

export interface KitEmailStep {
  day: number;
  subject: string;
  body: string;
  purpose: string;
}

export interface KitAdCopy {
  headline: string;
  body: string;
  cta: string;
  platform: string;
}

export interface KitLandingPage {
  headline: string;
  subheadline: string;
  body_sections: string[];
  cta: string;
  social_proof: string;
}

export interface KitAssets {
  email_sequence: KitEmailStep[];
  social_posts: string[];
  ad_copy: KitAdCopy[];
  landing_page: KitLandingPage;
  call_script_opener: string;
  follow_up_plan: string;
}

export interface KitStrategy {
  name: string;
  goal: string;
  target_customer: string;
  offer: string;
  core_message: string;
  channels: string[];
  timeline: string;
  kpis: string[];
  risks: string[];
  assumptions: string[];
}

export interface QualityScore {
  overall: number;
  clarity: number;
  specificity: number;
  audience_fit: number;
  offer_strength: number;
  cta_strength: number;
  brand_fit: number;
  weakest_area: string;
  recommended_fix: string;
}

export interface CampaignKit {
  id: string;
  workspace_id: string;
  created_by: string | null;
  name: string;
  goal: string;
  target_customer: string;
  offer: string;
  channels: string[];
  tone: string | null;
  budget_usd: number | null;
  strategy: KitStrategy | null;
  assets: KitAssets | null;
  quality_scores: Record<string, QualityScore> | null;
  status: "draft" | "active" | "archived";
  created_at: string;
  updated_at: string;
}

// ─── AI Tools / Knowledge Base ────────────────────────────────────────────────

export interface KnowledgeItem {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface SavedWorkflow {
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  category: string;
  prompt_template: string;
  example_input: string | null;
  created_at: string;
}

export interface ProspectBrief {
  summary: string;
  pain_points: string[];
  suggested_offer_angle: string;
  first_email_draft: { subject: string; body: string };
  objections: string[];
  follow_up_plan: string;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export interface AuditLog {
  id: string;
  workspace_id: string;
  user_id: string | null;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}