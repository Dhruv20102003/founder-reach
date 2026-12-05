export {
  type FounderProfileDetailDto,
  type MatchingPersonCandidate,
  type MatchingSignal,
  type MatchingUserFact,
  type MatchingUserInput,
  type RankedPersonDto,
  type SignalMatchResult,
} from "./types";

export {
  MATCHING_SIGNALS,
  citySignal,
  educationSignal,
  interestsSignal,
  pastCompanySignal,
  scoreCandidate,
  sectorSignal,
  skillsSignal,
} from "./signals";

export {
  CAMPAIGN_REGISTRY,
  getCampaignConfig,
  startupInternshipCampaign,
  type CampaignConfig,
  type OutreachStageName,
} from "./campaigns";

export { getFounderProfileDetail, listRankedMatches } from "./service";
