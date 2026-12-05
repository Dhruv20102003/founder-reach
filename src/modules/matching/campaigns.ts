import { MATCHING_SIGNALS } from "./signals";
import type { MatchingSignal } from "./types";

export type OutreachStageName =
  | "drafted"
  | "test_sent"
  | "contacted"
  | "replied"
  | "meeting"
  | "closed";

export interface CampaignConfig {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly signals: readonly MatchingSignal[];
  readonly pipelineStages: readonly OutreachStageName[];
  readonly defaultAsk: string;
}

export const startupInternshipCampaign: CampaignConfig = {
  id: "startup-internship",
  name: "Indian Startup Internship Outreach",
  description:
    "Connect students and early-career builders with founders at Indian startups for internship roles.",
  signals: MATCHING_SIGNALS,
  pipelineStages: [
    "drafted",
    "test_sent",
    "contacted",
    "replied",
    "meeting",
    "closed",
  ],
  defaultAsk:
    "Ask for a 15-minute chat or whether they have room for an engineering/product intern this cycle.",
};

export const CAMPAIGN_REGISTRY: Record<string, CampaignConfig> = {
  [startupInternshipCampaign.id]: startupInternshipCampaign,
};

export function getCampaignConfig(campaignType = "startup-internship"): CampaignConfig {
  return CAMPAIGN_REGISTRY[campaignType] ?? startupInternshipCampaign;
}
