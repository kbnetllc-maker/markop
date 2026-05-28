import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";
import type {
  CommandResult, ScoreResult, FollowUpDraft,
  PipelineLeakResult, DailyDigest, CampaignAnalysis,
  Lead, LeadActivity, Campaign, Workspace, CampaignMetrics,
  KitStrategy, KitAssets, QualityScore, ProspectBrief, OperatorMode,
} from "./types";
import type { WorkspaceRow } from "./workspace";
import { buildBrandContext } from "./workspace";

// Claude Code injects its own ANTHROPIC_API_KEY="" which overrides .env.local.
// Fall back to reading directly from .env.local when the env var is blank.
function readKeyFromEnvLocal(): string | undefined {
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    const content = fs.readFileSync(envPath, "utf8");
    const match = content.match(/^ANTHROPIC_API_KEY=(.+)$/m);
    return match?.[1]?.trim();
  } catch {
    return undefined;
  }
}

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY || readKeyFromEnvLocal();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured");
  return new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });
}
const MODEL = "claude-sonnet-4-6";

// ─── Prompt caching helper ─────────────────────────────────────────────────────
// Wraps stable content in Anthropic's ephemeral prompt-cache format.
// Cache TTL: 5 min. On a warm cache, input tokens cost ~90% less.
// Per-workspace brand context is ~2-4k tokens — cache saves ~$0.025/op
// on Growth plan, scaling to ~$10/workspace/mo at 400 ops.
type CachedTextBlock = {
  type: "text"
  text: string
  cache_control: { type: "ephemeral" }
}
function cachedSystem(text: string): CachedTextBlock[] {
  return [{ type: "text", text, cache_control: { type: "ephemeral" } }]
}

function parseJSON<T>(text: string): T {
  const clean = text.replace(/```json|```/g, "").trim();
  const match = clean.match(/[\[{][\s\S]*[\]}]/);
  if (!match) throw new Error("No JSON found in response");
  return JSON.parse(match[0]) as T;
}

export async function recordAIOperation(
  workspaceId: string,
  supabase: Awaited<ReturnType<typeof import("./supabase/server").createClient>>
): Promise<void> {
  await supabase.rpc("increment_ai_ops", { workspace_id: workspaceId });
}

// ─── OPERATOR MODE SYSTEM PROMPTS ─────────────────────────────────────────────
const MODE_PROMPTS: Record<OperatorMode, string> = {
  strategist: "You are MarkOp in Strategist Mode. You focus on campaign strategy, ICP definition, offer positioning, funnel design, and content planning. You are analytical, opinionated, and strategic.",
  prospector: "You are MarkOp in Prospector Mode. You focus on lead criteria, lead scoring, CSV data cleanup, lead segmentation, and prospect briefs. You are data-driven and precise.",
  closer: "You are MarkOp in Closer Mode. You focus on follow-up emails, objection handling, call scripts, and proposal language. You are persuasive and empathetic.",
  content: "You are MarkOp in Content Mode. You focus on social posts, ad copy, emails, landing page copy, and short-form video scripts. You are creative and concise.",
  analyst: "You are MarkOp in Analyst Mode. You focus on campaign analysis, pipeline leak detection, conversion gap identification, and performance recommendations. You are rigorous and evidence-based.",
  admin: "You are MarkOp in Admin Mode. You focus on CRM cleanup, tagging suggestions, task creation, and duplicate detection. You are systematic and thorough.",
};

const BASE_SYSTEM = `You are MarkOp, an AI marketing operator. You are practical, specific, and never vague. You NEVER claim to do things automatically without human approval — you generate plans and queue actions for review. Always return valid JSON only.`;

// ─── PROMPT 1: Interpret command ──────────────────────────────────────────────
export async function interpretCommand(params: {
  command: string;
  businessDescription: string;
  industry: string;
  existingLeadCount: number;
  mode?: OperatorMode;
  brandContext?: string;
}): Promise<CommandResult> {
  const { command, businessDescription, industry, existingLeadCount, mode, brandContext } = params;
  const modePrompt = mode ? MODE_PROMPTS[mode] : BASE_SYSTEM;

  // System block: stable per-workspace context — cached for 5 min.
  const systemText = [
    modePrompt,
    `\n\nBusiness: ${businessDescription} | Industry: ${industry}`,
    brandContext ? `\n\nBrand context:\n${brandContext}` : "",
  ].join("")

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: cachedSystem(systemText),
    messages: [{
      role: "user",
      content: `Current leads in CRM: ${existingLeadCount}${mode ? ` | Active mode: ${mode}` : ""}

User command: "${command}"

Generate a complete campaign plan. Return ONLY valid JSON:
{
  "plan": {
    "goal": "restated goal",
    "interpreted_as": "what you understood",
    "strategy_summary": "2-sentence summary",
    "estimated_leads": 0,
    "timeline": "e.g. 4-week campaign"
  },
  "campaign": {
    "name": "campaign name",
    "type": "email",
    "target_audience": "specific persona",
    "geography": null,
    "budget_usd": null,
    "strategy": {
      "summary": "strategy narrative",
      "target_persona": "detailed persona",
      "key_message": "core value proposition",
      "channels": ["email"],
      "budget_breakdown": {"email_tools": "$0/mo"},
      "timeline": "week-by-week outline",
      "kpis": ["open rate >25%"]
    },
    "assets": {
      "subject_lines": ["5 subject lines"],
      "email_bodies": ["2 email body variants"],
      "ad_copy": ["3 ad copy variations"],
      "cta_options": ["4 CTA options"],
      "landing_page_headline": "headline",
      "landing_page_subheadline": "subheadline"
    }
  },
  "follow_up_sequence": [
    {"day": 3, "subject": "...", "body": "...", "trigger": "no_reply"},
    {"day": 7, "subject": "...", "body": "...", "trigger": "no_reply"},
    {"day": 14, "subject": "...", "body": "...", "trigger": "opened_not_replied"}
  ],
  "pipeline_stages_created": [],
  "budget_allocation": {"channel": "recommendation"},
  "approval_items_queued": 2,
  "warnings": [],
  "next_best_command": "one suggested follow-up command"
}`,
    }],
  });

  return parseJSON<CommandResult>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 2: Score a lead ───────────────────────────────────────────────────
export async function scoreLead(params: {
  lead: Lead;
  activities: LeadActivity[];
  businessDescription: string;
  brandContext?: string;
}): Promise<ScoreResult> {
  const { lead, activities, businessDescription, brandContext } = params;
  const daysSinceLast = lead.last_contacted_at
    ? Math.floor((Date.now() - new Date(lead.last_contacted_at).getTime()) / 86400000)
    : 999;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 500,
    system: cachedSystem(`You are MarkOp's lead scoring engine. Score leads 0-100 for recency, engagement, and ICP fit.\n\nBusiness: ${businessDescription}${brandContext ? `\n\nBrand context:\n${brandContext}` : ""}`),
    messages: [{
      role: "user",
      content: `Score this lead 0-100:

Lead: ${lead.name} | ${lead.company ?? "?"} | ${lead.title ?? "?"}
Status: ${lead.status} | Source: ${lead.source}
Days since last contact: ${daysSinceLast}
Activities (${activities.length}): ${activities.map((a) => a.type).join(", ") || "none"}
Tags: ${lead.tags?.join(", ") || "none"}

Score breakdown:
- Recency (0-33): recent engagement = high score
- Engagement (0-33): replies > opens > clicks
- Fit (0-34): title/company buying intent for this business

Return ONLY valid JSON:
{"score": 0, "breakdown": {"recency": 0, "engagement": 0, "fit": 0}, "reasoning": "one sentence"}`,
    }],
  });

  return parseJSON<ScoreResult>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 3: Draft follow-up email ─────────────────────────────────────────
export async function draftFollowUp(params: {
  lead: Lead;
  activities: LeadActivity[];
  businessDescription: string;
  context?: string;
  brandContext?: string;
}): Promise<FollowUpDraft> {
  const { lead, activities, businessDescription, context, brandContext } = params;
  const days = lead.last_contacted_at
    ? Math.floor((Date.now() - new Date(lead.last_contacted_at).getTime()) / 86400000)
    : null;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1000,
    system: cachedSystem(`You are MarkOp's follow-up email writer. Write personal, not templated, emails. Under 120 words, no generic openers, one clear CTA, warm but direct.\n\nBusiness: ${businessDescription}${brandContext ? `\n\nBrand context:\n${brandContext}` : ""}`),
    messages: [{
      role: "user",
      content: `Draft a follow-up email for this lead.

Lead: ${lead.name} at ${lead.company ?? "their company"} (${lead.title ?? "?"})
Status: ${lead.status}
Days since last contact: ${days ?? "never contacted"}
Recent activity: ${activities.slice(0, 5).map((a) => `${a.type}: ${a.description}`).join("; ") || "none"}
Context: ${context ?? "general follow-up"}

Rules: under 120 words, no generic openers, one clear CTA, warm but direct.

Return ONLY valid JSON:
{"subject": "...", "body": "...", "reasoning": "why this approach"}`,
    }],
  });

  return parseJSON<FollowUpDraft>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 4: Detect pipeline leaks ─────────────────────────────────────────
export async function detectPipelineLeaks(params: {
  stageData: Array<{ stage: string; leads: number; avg_days: number; oldest_days: number }>;
  businessDescription: string;
}): Promise<PipelineLeakResult[]> {
  const { stageData, businessDescription } = params;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 800,
    system: cachedSystem(`You are MarkOp's pipeline analysis engine. Identify leaks and stalls in sales pipelines.\n\nBusiness: ${businessDescription}`),
    messages: [{
      role: "user",
      content: `Analyze this pipeline for leaks and stalls.
${JSON.stringify(stageData, null, 2)}

Return ONLY a JSON array:
[{"stage": "...", "severity": "high|medium|low", "problem": "...", "recommendation": "..."}]`,
    }],
  });

  return parseJSON<PipelineLeakResult[]>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 5: Daily digest ───────────────────────────────────────────────────
export interface CompetitorChangeSummary {
  competitor_name: string;
  changes_from_last: string;
  counter_angles: string[] | null;
}

export async function generateDailyDigest(params: {
  workspace: Workspace | WorkspaceRow;
  hotLeads: Lead[];
  stuckLeads: Lead[];
  campaignPerformance: Array<{ name: string; metrics: CampaignMetrics }>;
  pendingApprovals: number;
  recentActivities: number;
  // Cross-lever signals (all optional — daily cron passes them)
  hotWindowLeads?: Lead[];
  competitorChanges?: CompetitorChangeSummary[];
  brandVoiceScore?: number;
  newBrandLearnings?: number;
  weeklyRevenueTracked?: number;
}): Promise<DailyDigest> {
  const {
    workspace, hotLeads, stuckLeads, campaignPerformance, pendingApprovals,
    hotWindowLeads = [], competitorChanges = [],
    brandVoiceScore = 0, newBrandLearnings = 0, weeklyRevenueTracked = 0,
  } = params;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1800,
    system: cachedSystem(`You are MarkOp's daily briefing engine. Write practical, specific briefs. No filler. Every sentence should be actionable. Be direct.`),
    messages: [{
      role: "user",
      content: `Generate a daily marketing operator brief. Be specific. No generic statements.

Business: ${workspace.business_description}
Industry: ${workspace.industry}

HOT WINDOW LEADS (opened email 2+ times in 24hrs — list FIRST as urgency "high"):
${hotWindowLeads.slice(0, 3).map((l) => `- ${l.name} at ${l.company ?? "their company"}: ${(l as Lead & { email_opens_24h?: number }).email_opens_24h ?? 0} opens, score ${l.score}`).join("\n") || "None"}

HIGH-SCORE LEADS:
${hotLeads.slice(0, 4).map((l) => `- ${l.name} (${l.company ?? "their company"}): score ${l.score}, status ${l.status}`).join("\n") || "None"}

STUCK LEADS (no activity 7+ days):
${stuckLeads.slice(0, 4).map((l) => {
  const days = l.last_contacted_at ? Math.floor((Date.now() - new Date(l.last_contacted_at).getTime()) / 86400000) : null;
  return `- ${l.name}: ${days != null ? `last contact ${days} days ago` : "never contacted"}, status ${l.status}`;
}).join("\n") || "None"}

CAMPAIGN PERFORMANCE:
${campaignPerformance.slice(0, 3).map((c) => `- ${c.name}: ${JSON.stringify(c.metrics)}`).join("\n") || "No active campaigns"}

COMPETITOR CHANGES THIS WEEK:
${competitorChanges.slice(0, 3).map((c) => `- ${c.competitor_name}: ${c.changes_from_last}`).join("\n") || "No changes detected"}

SYSTEM STATUS:
- Pending approvals: ${pendingApprovals}
- Brand Voice Score: ${brandVoiceScore}/100 (${newBrandLearnings} new learnings since yesterday)
- Revenue tracked this week: $${weeklyRevenueTracked.toLocaleString()}

Rules:
1. Hot window leads must appear first in priority_actions as urgency "high" with a specific action.
2. If competitor changes detected, surface a counter-action recommendation.
3. The summary's first sentence is the single most important thing today.
4. No filler ("keep up the great work", "stay focused").

Return ONLY valid JSON matching this exact shape:
{
  "summary": "2-3 sentence plain English summary, most important thing first",
  "hot_leads": [{"id": "...", "name": "...", "score": 0, "reason": "..."}],
  "pipeline_leaks": [{"stage": "...", "count": 0, "avg_days_stuck": 0, "recommendation": "..."}],
  "campaign_recommendations": [{"campaign_id": "general", "name": "...", "recommendation": "..."}],
  "priority_actions": [{"action": "...", "urgency": "high|medium|low", "lead_id": null}],
  "pending_approvals_count": ${pendingApprovals},
  "suggested_command": "one specific command the user should run next"
}`,
    }],
  });

  return parseJSON<DailyDigest>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 6: Analyze campaign performance ───────────────────────────────────
export async function analyzeCampaignPerformance(params: {
  campaign: Campaign;
  businessDescription: string;
}): Promise<CampaignAnalysis> {
  const { campaign, businessDescription } = params;
  const m = campaign.metrics ?? { sent: 0, opened: 0, clicked: 0, replied: 0, converted: 0 };
  const openRate = m.sent > 0 ? ((m.opened / m.sent) * 100).toFixed(1) : "0";
  const replyRate = m.sent > 0 ? ((m.replied / m.sent) * 100).toFixed(1) : "0";

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1000,
    system: cachedSystem(`You are MarkOp's campaign analysis engine. Analyze performance and recommend specific improvements.\n\nBusiness: ${businessDescription}`),
    messages: [{
      role: "user",
      content: `Analyze campaign performance and suggest improvements.
Campaign: ${campaign.name} | Goal: ${campaign.goal}
Sent: ${m.sent} | Open: ${openRate}% (avg 21%) | Reply: ${replyRate}% (avg 2.5%)
Clicked: ${m.clicked} | Converted: ${m.converted}
Subject lines: ${JSON.stringify(campaign.assets?.subject_lines?.slice(0, 2))}

Return ONLY valid JSON:
{"analysis": "...", "recommendations": ["..."], "offer_feedback": "...", "messaging_feedback": "..."}`,
    }],
  });

  return parseJSON<CampaignAnalysis>((response.content[0] as { type: string; text: string }).text);
}

// ─── PROMPT 7: Generate Campaign Kit ─────────────────────────────────────────
export async function generateCampaignKit(params: {
  goal: string;
  targetCustomer: string;
  offer: string;
  channels: string[];
  tone: string;
  budgetUsd: number | null;
  notes: string;
  brandContext: string;
}): Promise<{ strategy: KitStrategy; assets: KitAssets; qualityScores: Record<string, QualityScore> }> {
  const { goal, targetCustomer, offer, channels, tone, budgetUsd, notes, brandContext } = params;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: cachedSystem(`You are MarkOp, an expert AI marketing operator. You create complete, ready-to-use campaign kits. Every asset should be specific, actionable, and brand-appropriate. Never use placeholder text. Return only valid JSON.\n\nBrand context:\n${brandContext}`),
    messages: [{
      role: "user",
      content: `Generate a complete campaign kit.

Campaign goal: ${goal}
Target customer: ${targetCustomer}
Offer: ${offer}
Channels: ${channels.join(", ")}
Tone: ${tone}
Budget: ${budgetUsd ? `$${budgetUsd}/mo` : "minimal/free tools"}
Notes: ${notes || "none"}

Return ONLY valid JSON with this structure:
{
  "strategy": {
    "name": "campaign name",
    "goal": "restated goal",
    "target_customer": "detailed ICP description",
    "offer": "refined offer statement",
    "core_message": "one sentence that drives all content",
    "channels": ["array of channels being used"],
    "timeline": "4-week execution plan",
    "kpis": ["5 specific KPIs with targets"],
    "risks": ["2-3 risks to watch"],
    "assumptions": ["2-3 key assumptions"]
  },
  "assets": {
    "email_sequence": [
      {"day": 1, "subject": "...", "body": "full email body here", "purpose": "purpose of this email"},
      {"day": 4, "subject": "...", "body": "...", "purpose": "..."},
      {"day": 10, "subject": "...", "body": "...", "purpose": "..."}
    ],
    "social_posts": [
      "Full post 1 (ready to publish)",
      "Full post 2",
      "Full post 3",
      "Full post 4",
      "Full post 5"
    ],
    "ad_copy": [
      {"headline": "...", "body": "...", "cta": "...", "platform": "Google/Meta/LinkedIn"},
      {"headline": "...", "body": "...", "cta": "...", "platform": "..."},
      {"headline": "...", "body": "...", "cta": "...", "platform": "..."}
    ],
    "landing_page": {
      "headline": "main headline",
      "subheadline": "supporting line",
      "body_sections": ["section 1 copy", "section 2 copy", "section 3 copy"],
      "cta": "button text",
      "social_proof": "testimonial or proof point"
    },
    "call_script_opener": "full opening script for cold calls",
    "follow_up_plan": "plain English follow-up strategy after someone shows interest"
  },
  "quality_scores": {
    "email_sequence": {
      "overall": 85,
      "clarity": 88,
      "specificity": 82,
      "audience_fit": 90,
      "offer_strength": 85,
      "cta_strength": 80,
      "brand_fit": 88,
      "weakest_area": "specificity",
      "recommended_fix": "Add a specific pain point in subject line 2"
    },
    "social_posts": {
      "overall": 78,
      "clarity": 82,
      "specificity": 75,
      "audience_fit": 85,
      "offer_strength": 70,
      "cta_strength": 78,
      "brand_fit": 80,
      "weakest_area": "offer_strength",
      "recommended_fix": "Include a specific outcome or number in each post"
    },
    "ad_copy": {
      "overall": 83,
      "clarity": 85,
      "specificity": 80,
      "audience_fit": 88,
      "offer_strength": 82,
      "cta_strength": 85,
      "brand_fit": 80,
      "weakest_area": "specificity",
      "recommended_fix": "Add customer count or specific result to headline"
    },
    "landing_page": {
      "overall": 80,
      "clarity": 85,
      "specificity": 78,
      "audience_fit": 82,
      "offer_strength": 80,
      "cta_strength": 75,
      "brand_fit": 82,
      "weakest_area": "cta_strength",
      "recommended_fix": "Make CTA more specific about what happens next"
    }
  }
}`,
    }],
  });

  const result = parseJSON<{
    strategy: KitStrategy;
    assets: KitAssets;
    quality_scores: Record<string, QualityScore>;
  }>((response.content[0] as { type: string; text: string }).text);

  return {
    strategy: result.strategy,
    assets: result.assets,
    qualityScores: result.quality_scores,
  };
}

// ─── PROMPT 8: Prospect brief from pasted text ────────────────────────────────
export async function generateProspectBrief(params: {
  pastedText: string;
  businessDescription: string;
  brandContext?: string;
}): Promise<ProspectBrief> {
  const { pastedText, businessDescription, brandContext } = params;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: cachedSystem(`You are MarkOp's prospect analysis engine. Create actionable sales briefs from prospect information.\n\nBusiness: ${businessDescription}${brandContext ? `\n\nBrand context:\n${brandContext}` : ""}`),
    messages: [{
      role: "user",
      content: `Analyze this prospect information and create a sales brief.

Prospect info (pasted text):
${pastedText}

Return ONLY valid JSON:
{
  "summary": "2-3 sentence prospect summary",
  "pain_points": ["3-5 likely pain points based on their profile"],
  "suggested_offer_angle": "how to position your offer specifically for this prospect",
  "first_email_draft": {
    "subject": "personalized subject line",
    "body": "full personalized first email under 120 words"
  },
  "objections": ["3-4 likely objections and brief responses"],
  "follow_up_plan": "3-step follow-up plan specific to this prospect"
}`,
    }],
  });

  return parseJSON<ProspectBrief>((response.content[0] as { type: string; text: string }).text);
}