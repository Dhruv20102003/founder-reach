import { NotFoundError } from "@/platform/errors";
import { getCampaignConfig } from "./campaigns";
import { createMatchingRepo, type MatchingRepo } from "./repo";
import { scoreCandidate } from "./signals";
import type {
  FounderProfileDetailDto,
  MatchingPersonCandidate,
  MatchingUserInput,
  RankedPersonDto,
} from "./types";

const EMPTY_USER_INPUT: MatchingUserInput = {
  targetRole: null,
  preferredCities: [],
  preferredSectors: [],
  interestsSummary: null,
  facts: [],
};

function matchesFilters(
  candidate: MatchingPersonCandidate,
  params: { search?: string; city?: string; sector?: string }
): boolean {
  if (params.city) {
    const c = candidate.companyCity?.trim().toLowerCase() ?? "";
    if (!c.includes(params.city.trim().toLowerCase())) {
      return false;
    }
  }
  if (params.sector) {
    const s = candidate.companySector?.trim().toLowerCase() ?? "";
    if (!s.includes(params.sector.trim().toLowerCase())) {
      return false;
    }
  }
  if (params.search) {
    const q = params.search.trim().toLowerCase();
    const haystack = [
      candidate.personName,
      candidate.personRole,
      candidate.companyName,
      candidate.companyCity,
      candidate.companySector,
      candidate.companyTechStack,
      candidate.companyOneLineProduct,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) {
      return false;
    }
  }
  return true;
}

export async function listRankedMatches(
  workspaceId: string | null,
  params: {
    campaignType?: string;
    search?: string;
    city?: string;
    sector?: string;
    page?: number;
    pageSize?: number;
  } = {},
  repo: MatchingRepo = createMatchingRepo()
): Promise<{
  items: RankedPersonDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasConfirmedFacts: boolean;
  availableCities: string[];
  availableSectors: string[];
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const campaign = getCampaignConfig(params.campaignType);

  const [userInput, allCandidates] = await Promise.all([
    workspaceId ? repo.getConfirmedUserInput(workspaceId) : Promise.resolve(null),
    repo.listAllCandidates(),
  ]);

  const effectiveUser: MatchingUserInput = userInput
    ? {
        ...userInput,
        facts: userInput.facts.filter((f) => f.confirmed),
      }
    : EMPTY_USER_INPUT;

  const availableCities = Array.from(
    new Set(
      allCandidates
        .map((c) => c.companyCity?.trim())
        .filter((v): v is string => Boolean(v))
    )
  ).sort();

  const availableSectors = Array.from(
    new Set(
      allCandidates
        .map((c) => c.companySector?.trim())
        .filter((v): v is string => Boolean(v))
    )
  ).sort();

  const filtered = allCandidates.filter((c) => matchesFilters(c, params));

  const scored: RankedPersonDto[] = filtered.map((candidate) => {
    const { score, reasons } = scoreCandidate(
      effectiveUser,
      candidate,
      campaign.signals
    );
    const primaryEmail = candidate.emails[0] ?? null;

    return {
      personId: candidate.personId,
      companyId: candidate.companyId,
      personName: candidate.personName,
      personRole: candidate.personRole,
      companyName: candidate.companyName,
      companyCity: candidate.companyCity,
      companySector: candidate.companySector,
      companyTechStack: candidate.companyTechStack,
      companyOneLineProduct: candidate.companyOneLineProduct,
      maskedEmail: primaryEmail?.maskedEmail ?? null,
      emailStatus: primaryEmail?.status ?? null,
      score,
      reasons,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const companyCmp = a.companyName.localeCompare(b.companyName);
    if (companyCmp !== 0) return companyCmp;
    return a.personName.localeCompare(b.personName);
  });

  const total = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: scored.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
    hasConfirmedFacts: effectiveUser.facts.length > 0,
    availableCities,
    availableSectors,
  };
}

export async function getFounderProfileDetail(
  workspaceId: string | null,
  personId: string,
  campaignType?: string,
  repo: MatchingRepo = createMatchingRepo()
): Promise<FounderProfileDetailDto> {
  const campaign = getCampaignConfig(campaignType);
  const [userInput, candidate] = await Promise.all([
    workspaceId ? repo.getConfirmedUserInput(workspaceId) : Promise.resolve(null),
    repo.getCandidateByPersonId(personId),
  ]);

  if (!candidate) {
    throw new NotFoundError("Founder not found");
  }

  const effectiveUser: MatchingUserInput = userInput
    ? {
        ...userInput,
        facts: userInput.facts.filter((f) => f.confirmed),
      }
    : EMPTY_USER_INPUT;

  const { score, reasons } = scoreCandidate(
    effectiveUser,
    candidate,
    campaign.signals
  );

  const usedFactIds = new Set(reasons.flatMap((r) => r.evidenceFactIds));
  const confirmedFactsUsed = effectiveUser.facts.filter((f) =>
    usedFactIds.has(f.id)
  );

  return {
    ...candidate,
    score,
    reasons,
    confirmedFactsUsed,
  };
}
