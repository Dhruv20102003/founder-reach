import { parseNormalizedListTokens } from "@/platform/text/lists";
import type {
  MatchingPersonCandidate,
  MatchingSignal,
  MatchingUserFact,
  MatchingUserInput,
} from "./types";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "built",
  "build",
  "building",
  "work",
  "worked",
  "working",
  "intern",
  "internship",
  "engineering",
  "engineer",
  "developer",
  "software",
  "systems",
  "tools",
  "b.tech",
  "b.e",
  "btech",
  "m.tech",
  "degree",
  "computer",
  "science",
  "india",
  "indian",
]);

const CITY_ALIASES: Record<string, string> = {
  bangalore: "bengaluru",
  bengaluru: "bengaluru",
  bombay: "mumbai",
  mumbai: "mumbai",
  gurgaon: "delhi ncr",
  gurugram: "delhi ncr",
  noida: "delhi ncr",
  delhi: "delhi ncr",
  "new delhi": "delhi ncr",
  "delhi ncr": "delhi ncr",
  ncr: "delhi ncr",
  pune: "pune",
  hyderabad: "hyderabad",
  chennai: "chennai",
};

function normalizeCity(raw: string): string {
  const lower = raw.trim().toLowerCase();
  return CITY_ALIASES[lower] ?? lower;
}

function stripParenthetical(raw: string): string {
  return raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

function tokenizeMeaningful(raw: string): string[] {
  return raw
    .toLowerCase()
    .split(/[^a-z0-9.+#-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholeToken(haystackLower: string, needleLower: string): boolean {
  if (!needleLower) return false;
  const pattern = new RegExp(
    `(^|[^a-z0-9])${escapeRegExp(needleLower)}([^a-z0-9]|$)`
  );
  return pattern.test(haystackLower);
}

function confirmedFactsOfType(
  user: MatchingUserInput,
  types: MatchingUserFact["type"][]
): MatchingUserFact[] {
  return user.facts.filter((f) => f.confirmed && types.includes(f.type));
}

export const skillsSignal: MatchingSignal = {
  id: "skills",
  label: "Tech & Skills Overlap",
  maxPoints: 30,
  score(user, person) {
    const userSkills = confirmedFactsOfType(user, ["skill", "project"]);
    if (userSkills.length === 0) return null;

    const stackTokens = parseNormalizedListTokens(person.companyTechStack);
    const secondaryText = [
      person.companyOneLineProduct,
      person.personBackground,
      person.personExperience,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (stackTokens.length === 0 && !secondaryText) return null;

    const matchedLabels: string[] = [];
    const factIds = new Set<string>();
    const recipientFieldIds = new Set<string>();

    for (const fact of userSkills) {
      if (fact.type === "skill") {
        const needle = fact.value.trim().toLowerCase();
        if (!needle) continue;
        if (stackTokens.includes(needle)) {
          matchedLabels.push(fact.value.trim());
          factIds.add(fact.id);
          recipientFieldIds.add("company.tech_stack");
        } else if (
          needle.length >= 2 &&
          containsWholeToken(secondaryText, needle)
        ) {
          matchedLabels.push(fact.value.trim());
          factIds.add(fact.id);
          recipientFieldIds.add("company.one_line_product");
        }
      }
    }

    if (matchedLabels.length === 0) return null;

    const uniqueSkills = Array.from(new Set(matchedLabels));
    const points = Math.min(30, uniqueSkills.length * 10);
    return {
      points,
      reason: `Shared tech stack/skills: ${uniqueSkills.join(", ")}`,
      evidenceFactIds: Array.from(factIds),
      recipientFieldIds: Array.from(recipientFieldIds),
    };
  },
};

export const sectorSignal: MatchingSignal = {
  id: "sector",
  label: "Sector Alignment",
  maxPoints: 20,
  score(user, person) {
    const companySector = person.companySector?.trim();
    if (!companySector) return null;
    const targetSector = companySector.toLowerCase();

    const userSectors = confirmedFactsOfType(user, ["sector"]);
    const matched = userSectors.filter((f) => {
      const val = f.value.trim().toLowerCase();
      return (
        val === targetSector ||
        targetSector.includes(val) ||
        val.includes(targetSector)
      );
    });

    if (matched.length === 0) return null;

    return {
      points: 20,
      reason: `Target sector matches company sector (${companySector})`,
      evidenceFactIds: matched.map((m) => m.id),
      recipientFieldIds: ["company.sector"],
    };
  },
};

export const citySignal: MatchingSignal = {
  id: "city",
  label: "City Match",
  maxPoints: 15,
  score(user, person) {
    const companyCity = person.companyCity?.trim();
    if (!companyCity) return null;
    const normalizedCompanyCity = normalizeCity(companyCity);

    const userCities = confirmedFactsOfType(user, ["city"]);
    const matched = userCities.filter(
      (f) => normalizeCity(f.value) === normalizedCompanyCity
    );

    if (matched.length === 0) return null;

    return {
      points: 15,
      reason: `Preferred city matches company location (${companyCity})`,
      evidenceFactIds: matched.map((m) => m.id),
      recipientFieldIds: ["company.city"],
    };
  },
};

export const educationSignal: MatchingSignal = {
  id: "education",
  label: "College & Education",
  maxPoints: 15,
  score(user, person) {
    const founderEduTokens = parseNormalizedListTokens(person.personEducation);
    if (founderEduTokens.length === 0) return null;

    const userEduFacts = confirmedFactsOfType(user, ["education"]);
    if (userEduFacts.length === 0) return null;

    const matchedIds: string[] = [];
    const matchedTerms: string[] = [];

    for (const fact of userEduFacts) {
      const userInst = stripParenthetical(fact.value).toLowerCase();
      const userWords = tokenizeMeaningful(userInst);
      for (const rawEntry of founderEduTokens) {
        const entryInst = stripParenthetical(rawEntry);
        if (!entryInst) continue;
        const entryWords = tokenizeMeaningful(entryInst);
        const exactInst =
          userInst === entryInst ||
          (userInst.length >= 4 && entryInst.includes(userInst)) ||
          (entryInst.length >= 4 && userInst.includes(entryInst));

        const sharedMeaningful = userWords.filter((w) =>
          entryWords.includes(w)
        );

        if (exactInst || sharedMeaningful.length >= 2) {
          matchedIds.push(fact.id);
          matchedTerms.push(stripParenthetical(fact.value));
          break;
        }
      }
    }

    if (matchedIds.length === 0) return null;

    return {
      points: 15,
      reason: `Shared educational background (${Array.from(new Set(matchedTerms)).join(", ")})`,
      evidenceFactIds: Array.from(new Set(matchedIds)),
      recipientFieldIds: ["person.education"],
    };
  },
};

export const pastCompanySignal: MatchingSignal = {
  id: "company",
  label: "Past Company Overlap",
  maxPoints: 15,
  score(user, person) {
    const founderExpEntries = parseNormalizedListTokens(person.personExperience);
    if (founderExpEntries.length === 0) return null;

    const userCompanies = confirmedFactsOfType(user, ["company"]);
    if (userCompanies.length === 0) return null;

    const matchedIds: string[] = [];
    const matchedNames: string[] = [];

    for (const fact of userCompanies) {
      const userOrg = stripParenthetical(fact.value).toLowerCase();
      if (userOrg.length < 3) continue;
      for (const expEntry of founderExpEntries) {
        const founderOrg = stripParenthetical(expEntry);
        if (
          founderOrg === userOrg ||
          (userOrg.length >= 4 && founderOrg.includes(userOrg)) ||
          (founderOrg.length >= 4 && userOrg.includes(founderOrg))
        ) {
          matchedIds.push(fact.id);
          matchedNames.push(stripParenthetical(fact.value));
          break;
        }
      }
    }

    if (matchedIds.length === 0) return null;

    return {
      points: 15,
      reason: `Past company overlap (${Array.from(new Set(matchedNames)).join(", ")})`,
      evidenceFactIds: Array.from(new Set(matchedIds)),
      recipientFieldIds: ["person.experience"],
    };
  },
};

export const interestsSignal: MatchingSignal = {
  id: "interests",
  label: "Shared Interests",
  maxPoints: 10,
  score(user, person) {
    const userInterests = confirmedFactsOfType(user, ["interest", "project"]);
    if (userInterests.length === 0) return null;

    const recipientText = [
      person.companyOneLineProduct,
      person.companyWhyChosen,
      person.personBackground,
      person.companySector,
    ]
      .filter(Boolean)
      .join(" ");

    if (!recipientText) return null;
    const recipientTokens = new Set(tokenizeMeaningful(recipientText));
    if (recipientTokens.size === 0) return null;

    const matchedIds: string[] = [];
    const sharedKeywords = new Set<string>();

    for (const fact of userInterests) {
      const words = tokenizeMeaningful(fact.value).filter((w) => w.length >= 4);
      const hits = words.filter((w) => recipientTokens.has(w));
      if (hits.length > 0) {
        matchedIds.push(fact.id);
        hits.forEach((h) => sharedKeywords.add(h));
      }
    }

    if (matchedIds.length === 0) return null;

    const keywords = Array.from(sharedKeywords).slice(0, 4);
    return {
      points: Math.min(10, keywords.length * 5),
      reason: `Shared domain focus: ${keywords.join(", ")}`,
      evidenceFactIds: Array.from(new Set(matchedIds)),
      recipientFieldIds: ["company.one_line_product", "person.background"],
    };
  },
};

export const MATCHING_SIGNALS: readonly MatchingSignal[] = [
  skillsSignal,
  sectorSignal,
  citySignal,
  educationSignal,
  pastCompanySignal,
  interestsSignal,
];

export function scoreCandidate(
  user: MatchingUserInput,
  person: MatchingPersonCandidate,
  signals: readonly MatchingSignal[] = MATCHING_SIGNALS
): {
  score: number;
  reasons: ReturnType<typeof toSignalResult>[];
} {
  const reasons: ReturnType<typeof toSignalResult>[] = [];
  let total = 0;

  for (const signal of signals) {
    const result = signal.score(user, person);
    if (result && result.points > 0 && result.evidenceFactIds.length > 0) {
      total += result.points;
      reasons.push(toSignalResult(signal, result));
    }
  }

  return { score: total, reasons };
}

function toSignalResult(
  signal: MatchingSignal,
  result: NonNullable<ReturnType<MatchingSignal["score"]>>
) {
  return {
    signalId: signal.id,
    label: signal.label,
    points: result.points,
    reason: result.reason,
    evidenceFactIds: result.evidenceFactIds,
    recipientFieldIds: result.recipientFieldIds,
  };
}
