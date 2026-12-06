import type { FounderProfileDetailDto, SignalMatchResult } from "@/modules/matching";
import type { ProfileFactDto } from "@/modules/profile";
import type { StoredDraftFactRef } from "./schema";

export const MIN_DRAFT_WORDS = 80;
export const MAX_DRAFT_WORDS = 130;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function buildGroundedFactMap(
  confirmedUserFacts: ProfileFactDto[],
  founder: FounderProfileDetailDto,
  senderName?: string | null
): Map<string, StoredDraftFactRef> {
  const map = new Map<string, StoredDraftFactRef>();

  if (senderName?.trim()) {
    map.set("u:sender_name", {
      id: "u:sender_name",
      side: "user",
      label: "Your name",
      value: senderName.trim(),
    });
  }

  for (const fact of confirmedUserFacts) {
    if (!fact.confirmed) continue;
    const id = `u:${fact.id}`;
    map.set(id, {
      id,
      side: "user",
      label: `Your ${fact.type}`,
      value: fact.value,
    });
  }

  const recipientPairs: Array<[string, string, string | null]> = [
    ["r:person.name", "Founder name", founder.personName],
    ["r:person.role", "Founder role", founder.personRole],
    ["r:person.background", "Founder background", founder.personBackground],
    ["r:person.experience", "Founder experience", founder.personExperience],
    ["r:person.education", "Founder education", founder.personEducation],
    ["r:company.name", "Company name", founder.companyName],
    ["r:company.city", "Company city", founder.companyCity],
    ["r:company.sector", "Company sector", founder.companySector],
    ["r:company.tech_stack", "Company tech stack", founder.companyTechStack],
    [
      "r:company.one_line_product",
      "Company product",
      founder.companyOneLineProduct,
    ],
    ["r:company.why_chosen", "Why chosen", founder.companyWhyChosen],
  ];

  for (const [id, label, value] of recipientPairs) {
    const clean = value?.trim();
    if (clean) {
      map.set(id, {
        id,
        side: "recipient",
        label,
        value: clean,
      });
    }
  }

  return map;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

interface RenderedSegment {
  text: string;
  factIds: string[];
}

function buildSharedPointSegment(
  reason: SignalMatchResult,
  founder: FounderProfileDetailDto,
  factById: Map<string, ProfileFactDto>,
  factMap: Map<string, StoredDraftFactRef>
): RenderedSegment | null {
  const matchedUserFacts = reason.evidenceFactIds
    .map((id) => factById.get(id))
    .filter((f): f is ProfileFactDto => Boolean(f));

  if (matchedUserFacts.length === 0) return null;

  const userFactIds = matchedUserFacts.map((f) => `u:${f.id}`);
  const recipientFactIds = reason.recipientFieldIds
    .map((field) => `r:${field}`)
    .filter((id) => factMap.has(id));

  if (reason.signalId === "skills") {
    const skillList = matchedUserFacts.map((f) => f.value).join(", ");
    if (
      recipientFactIds.includes("r:company.tech_stack") &&
      founder.companyTechStack
    ) {
      return {
        text: `${founder.companyName} lists ${founder.companyTechStack} in its tech stack, and my confirmed skills include ${skillList}.`,
        factIds: ["r:company.name", "r:company.tech_stack", ...userFactIds],
      };
    }
    if (founder.companyOneLineProduct) {
      return {
        text: `My confirmed skills include ${skillList}, which matches ${founder.companyName}'s product (${founder.companyOneLineProduct}).`,
        factIds: [
          "r:company.name",
          "r:company.one_line_product",
          ...userFactIds,
        ],
      };
    }
    return null;
  }

  if (reason.signalId === "sector" && founder.companySector) {
    return {
      text: `My target sector (${matchedUserFacts[0]!.value}) matches ${founder.companyName}'s sector (${founder.companySector}).`,
      factIds: ["r:company.name", "r:company.sector", ...userFactIds],
    };
  }

  if (reason.signalId === "city" && founder.companyCity) {
    return {
      text: `My preferred city (${matchedUserFacts[0]!.value}) matches ${founder.companyName}'s location (${founder.companyCity}).`,
      factIds: ["r:company.name", "r:company.city", ...userFactIds],
    };
  }

  if (reason.signalId === "education" && founder.personEducation) {
    return {
      text: `My education (${matchedUserFacts[0]!.value}) shares an institution with your education (${founder.personEducation}).`,
      factIds: ["r:person.education", ...userFactIds],
    };
  }

  if (reason.signalId === "company" && founder.personExperience) {
    return {
      text: `My background (${matchedUserFacts[0]!.value}) overlaps with your experience (${founder.personExperience}).`,
      factIds: ["r:person.experience", ...userFactIds],
    };
  }

  if (reason.signalId === "interests") {
    const targetDetail =
      founder.companyOneLineProduct ?? founder.companySector ?? null;
    if (!targetDetail) return null;
    const recipientKey = founder.companyOneLineProduct
      ? "r:company.one_line_product"
      : "r:company.sector";
    return {
      text: `My stated interest (${matchedUserFacts[0]!.value}) overlaps with ${founder.companyName}'s focus (${targetDetail}).`,
      factIds: ["r:company.name", recipientKey, ...userFactIds],
    };
  }

  return null;
}

export function selectTopReasons(
  reasons: SignalMatchResult[],
  limit = 2
): SignalMatchResult[] {
  return [...reasons].sort((a, b) => b.points - a.points).slice(0, limit);
}

export function buildDefaultSubjectAndAsk(params: {
  companyName: string;
  targetRole: string | null;
  roleFactValue?: string | null;
}): { subject: string; ask: string } {
  const rolePhrase =
    params.targetRole?.trim() ||
    params.roleFactValue?.trim() ||
    "internship";
  return {
    subject: `${params.companyName} — ${rolePhrase} inquiry`.slice(0, 120),
    ask: `Would you have 15 minutes for a brief call to discuss whether ${params.companyName} has a ${rolePhrase} opening?`,
  };
}

export function assembleDeterministicDraft(params: {
  founder: FounderProfileDetailDto;
  confirmedUserFacts: ProfileFactDto[];
  factMap: Map<string, StoredDraftFactRef>;
  targetRole: string | null;
  senderName: string;
  subject: string;
  ask: string;
}): {
  subject: string;
  body: string;
  factsUsed: StoredDraftFactRef[];
  lowOverlap: boolean;
  tooFewFacts: boolean;
} {
  const {
    founder,
    confirmedUserFacts,
    factMap,
    targetRole,
    senderName,
    subject,
    ask,
  } = params;

  const cleanSender = senderName.trim();
  const founderFirst = firstName(founder.personName);
  const roleFact = confirmedUserFacts.find((f) => f.type === "role");
  const rolePhrase = targetRole?.trim() || roleFact?.value || null;

  const factById = new Map(
    confirmedUserFacts.filter((f) => f.confirmed).map((f) => [f.id, f])
  );

  // Greeting + fixed intro pattern (no dates, frequency, or unstored achievements)
  const greeting: RenderedSegment = {
    text: `Hi ${founderFirst},`,
    factIds: ["r:person.name"],
  };

  const intro: RenderedSegment = {
    text: rolePhrase
      ? `My name is ${cleanSender}, and I am looking for a ${rolePhrase} role.`
      : `My name is ${cleanSender}.`,
    factIds: [
      ...(factMap.has("u:sender_name") ? ["u:sender_name"] : []),
      ...(roleFact && rolePhrase === roleFact.value ? [`u:${roleFact.id}`] : []),
    ],
  };

  // Up to 2 strongest shared points using fixed sentence patterns
  const topReasons = selectTopReasons(founder.reasons, 2);
  const sharedSegments: RenderedSegment[] = [];
  for (const reason of topReasons) {
    const seg = buildSharedPointSegment(reason, founder, factById, factMap);
    if (seg) sharedSegments.push(seg);
  }
  const lowOverlap = sharedSegments.length === 0;

  const companySegment: RenderedSegment = founder.companyOneLineProduct
    ? {
        text: lowOverlap
          ? `Our profiles do not show a direct overlap, so I am writing based on ${founder.companyName}'s work on ${founder.companyOneLineProduct}.`
          : `I read about ${founder.companyName}'s work on ${founder.companyOneLineProduct}.`,
        factIds: ["r:company.name", "r:company.one_line_product"],
      }
    : {
        text: lowOverlap
          ? `Our profiles do not show a direct overlap, so I am writing directly to learn about ${founder.companyName}.`
          : `I read about ${founder.companyName}.`,
        factIds: ["r:company.name"],
      };

  // Optional factual background segments (strictly from confirmed stored facts)
  const optionalSegments: RenderedSegment[] = [];
  const eduFact = confirmedUserFacts.find((f) => f.type === "education");
  const companyFact = confirmedUserFacts.find((f) => f.type === "company");
  const skillFacts = confirmedUserFacts
    .filter((f) => f.type === "skill")
    .slice(0, 3);
  const projectFact = confirmedUserFacts.find((f) => f.type === "project");
  const alreadyCitedIds = new Set(
    sharedSegments.flatMap((s) => s.factIds)
  );

  if (eduFact && !alreadyCitedIds.has(`u:${eduFact.id}`)) {
    optionalSegments.push({
      text: `My education includes ${eduFact.value}.`,
      factIds: [`u:${eduFact.id}`],
    });
  }
  if (companyFact && !alreadyCitedIds.has(`u:${companyFact.id}`)) {
    optionalSegments.push({
      text: `My experience includes ${companyFact.value}.`,
      factIds: [`u:${companyFact.id}`],
    });
  }
  const remainingSkills = skillFacts.filter(
    (s) => !alreadyCitedIds.has(`u:${s.id}`)
  );
  if (remainingSkills.length > 0) {
    optionalSegments.push({
      text: `My skills include ${remainingSkills.map((s) => s.value).join(", ")}.`,
      factIds: remainingSkills.map((s) => `u:${s.id}`),
    });
  }
  if (projectFact && !alreadyCitedIds.has(`u:${projectFact.id}`)) {
    optionalSegments.push({
      text: `One project in my background is ${projectFact.value}.`,
      factIds: [`u:${projectFact.id}`],
    });
  }
  if (founder.personBackground && !lowOverlap) {
    optionalSegments.push({
      text: `Your stored profile notes: ${founder.personBackground}.`,
      factIds: ["r:person.background"],
    });
  }

  const askSegment: RenderedSegment = {
    text: ask.trim(),
    factIds: ask.toLowerCase().includes(founder.companyName.toLowerCase())
      ? ["r:company.name"]
      : [],
  };

  const signOff: RenderedSegment = {
    text: `Thank you,\n${cleanSender}`,
    factIds: factMap.has("u:sender_name") ? ["u:sender_name"] : [],
  };

  const selectedOptional: RenderedSegment[] = [];
  const renderCandidate = (opts: RenderedSegment[]) => {
    const middleLines = [
      companySegment.text,
      ...sharedSegments.map((s) => s.text),
      ...opts.map((s) => s.text),
    ];
    return [
      greeting.text,
      intro.text,
      middleLines.join(" "),
      askSegment.text,
      signOff.text,
    ].join("\n\n");
  };

  for (const seg of optionalSegments) {
    const next = [...selectedOptional, seg];
    if (countWords(renderCandidate(next)) <= MAX_DRAFT_WORDS) {
      selectedOptional.push(seg);
    }
  }

  let body = renderCandidate(selectedOptional);
  let activeSegments = [
    greeting,
    intro,
    companySegment,
    ...sharedSegments,
    ...selectedOptional,
    askSegment,
    signOff,
  ];

  // If still > 130 words (e.g., very long stored fields), trim optional segments
  while (
    countWords(body) > MAX_DRAFT_WORDS &&
    selectedOptional.length > 0
  ) {
    selectedOptional.pop();
    body = renderCandidate(selectedOptional);
    activeSegments = [
      greeting,
      intro,
      companySegment,
      ...sharedSegments,
      ...selectedOptional,
      askSegment,
      signOff,
    ];
  }

  const wordCount = countWords(body);
  const tooFewFacts = wordCount < MIN_DRAFT_WORDS;

  const citedIds = new Set<string>();
  for (const seg of activeSegments) {
    for (const id of seg.factIds) {
      citedIds.add(id);
    }
  }

  const bodyLower = body.toLowerCase();
  const factsUsed = Array.from(citedIds)
    .map((id) => factMap.get(id))
    .filter((ref): ref is StoredDraftFactRef => {
      if (!ref) return false;
      if (ref.id === "r:person.name") {
        return bodyLower.includes(firstName(ref.value).toLowerCase());
      }
      if (ref.id === "r:company.tech_stack") {
        return ref.value
          .split(";")
          .some((tok) => {
            const clean = tok.trim().toLowerCase();
            return clean.length > 0 && bodyLower.includes(clean);
          });
      }
      return bodyLower.includes(ref.value.toLowerCase());
    });

  return {
    subject: subject.replace(/[\r\n]+/g, " ").trim().slice(0, 160),
    body,
    factsUsed,
    lowOverlap,
    tooFewFacts,
  };
}

export function buildTemplateDraft(params: {
  founder: FounderProfileDetailDto;
  confirmedUserFacts: ProfileFactDto[];
  factMap: Map<string, StoredDraftFactRef>;
  targetRole: string | null;
  senderName: string;
}): {
  subject: string;
  body: string;
  factsUsed: StoredDraftFactRef[];
  lowOverlap: boolean;
  tooFewFacts: boolean;
} {
  const roleFact = params.confirmedUserFacts.find((f) => f.type === "role");
  const defaults = buildDefaultSubjectAndAsk({
    companyName: params.founder.companyName,
    targetRole: params.targetRole,
    roleFactValue: roleFact?.value,
  });

  return assembleDeterministicDraft({
    ...params,
    subject: defaults.subject,
    ask: defaults.ask,
  });
}
