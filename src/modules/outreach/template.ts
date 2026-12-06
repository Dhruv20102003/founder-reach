import type { FounderProfileDetailDto, SignalMatchResult } from "@/modules/matching";
import type { ProfileFactDto } from "@/modules/profile";
import type { StoredDraftFactRef } from "./schema";

export const MIN_DRAFT_WORDS = 60;
export const MAX_DRAFT_WORDS = 100;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function pickVariantIndex(seed: string, variantCount: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % variantCount;
}

export function possessive(name: string): string {
  const clean = name.trim();
  if (!clean) return "";
  return /s$/i.test(clean) ? `${clean}'` : `${clean}'s`;
}

export function formatInlinePhrase(raw: string): string {
  const clean = raw.trim().replace(/[.]+$/, "").trim();
  if (!clean) return "";
  const firstToken = clean.split(/\s+/)[0] ?? "";
  const alphaOnly = firstToken.replace(/^[^A-Za-z]+|[^A-Za-z-]+$/g, "");
  // Keep acronyms/branded mixed-case (e.g. "UPI", "SaaS", "FinOps", "IIT") intact;
  // lowercase ordinary Title-case leading words so inline clauses read naturally.
  if (/^[A-Z][a-z-]+$/.test(alphaOnly)) {
    const idx = clean.indexOf(alphaOnly);
    if (idx >= 0) {
      return (
        clean.slice(0, idx) +
        clean.charAt(idx).toLowerCase() +
        clean.slice(idx + 1)
      );
    }
  }
  return clean;
}

function indefiniteArticle(phrase: string): "a" | "an" {
  const clean = phrase.trim().replace(/^["']/, "");
  if (!clean) return "a";
  if (/^[FHLMNRSXAEIO][A-Z0-9-]{1,}\b/.test(clean) && !/^U/i.test(clean)) {
    return "an";
  }
  if (/^(?:ui|ux|user|uni|eu|one)\b/i.test(clean)) {
    return "a";
  }
  return /^[aeiou]/i.test(clean) ? "an" : "a";
}

function joinNaturally(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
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
  factMap: Map<string, StoredDraftFactRef>,
  variantOffset: number
): RenderedSegment | null {
  const matchedUserFacts = reason.evidenceFactIds
    .map((id) => factById.get(id))
    .filter((f): f is ProfileFactDto => Boolean(f));

  if (matchedUserFacts.length === 0) return null;

  const userFactIds = matchedUserFacts.map((f) => `u:${f.id}`);
  const recipientFactIds = reason.recipientFieldIds
    .map((field) => `r:${field}`)
    .filter((id) => factMap.has(id));

  const variant =
    (pickVariantIndex(founder.personId, 3) + variantOffset) % 3;
  const companyPossessive = possessive(founder.companyName);

  if (reason.signalId === "skills") {
    const skillsList = joinNaturally(matchedUserFacts.map((f) => f.value));
    if (
      recipientFactIds.includes("r:company.tech_stack") &&
      founder.companyTechStack
    ) {
      const patterns = [
        `I saw that you use ${skillsList} at ${founder.companyName}, which matches my skills.`,
        `I noticed ${founder.companyName} works with ${skillsList}, and that overlaps with my skills.`,
        `Noticed you use ${skillsList} at ${founder.companyName} — that fits well with my background.`,
      ];
      return {
        text: patterns[variant]!,
        factIds: ["r:company.name", "r:company.tech_stack", ...userFactIds],
      };
    }
    if (founder.companyOneLineProduct) {
      const inlineProduct = formatInlinePhrase(founder.companyOneLineProduct);
      const patterns = [
        `I saw ${founder.companyName} focuses on ${inlineProduct}, and I have skills in ${skillsList}.`,
        `${companyPossessive} focus on ${inlineProduct} pairs well with my skills in ${skillsList}.`,
        `Noticed ${founder.companyName} works on ${inlineProduct}, where my skills in ${skillsList} fit well.`,
      ];
      return {
        text: patterns[variant]!,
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
    const inlineSector = formatInlinePhrase(founder.companySector);
    const patterns = [
      `I am especially interested in ${inlineSector}, so ${companyPossessive} work caught my eye.`,
      `I am focusing on ${inlineSector} roles, which drew me to ${founder.companyName}.`,
      `${founder.companyName} stood out to me because I want to work in ${inlineSector}.`,
    ];
    return {
      text: patterns[variant]!,
      factIds: ["r:company.name", "r:company.sector", ...userFactIds],
    };
  }

  if (reason.signalId === "city" && founder.companyCity) {
    const city = founder.companyCity.trim();
    const patterns = [
      `I am looking for roles in ${city}, where ${founder.companyName} is based.`,
      `Since I am targeting ${city}, ${founder.companyName} being there caught my attention.`,
      `${founder.companyName} being based in ${city} also fits where I want to work.`,
    ];
    return {
      text: patterns[variant]!,
      factIds: ["r:company.name", "r:company.city", ...userFactIds],
    };
  }

  if (reason.signalId === "education" && founder.personEducation) {
    const userEdu = matchedUserFacts[0]!.value;
    const founderEdu = founder.personEducation;
    const patterns = [
      `I noticed we share a school connection through ${founderEdu} and my studies at ${userEdu}.`,
      `Seeing a fellow ${founderEdu} connection alongside my background at ${userEdu} stood out.`,
      `With my background at ${userEdu} and your time at ${founderEdu}, we share an academic connection.`,
    ];
    return {
      text: patterns[variant]!,
      factIds: ["r:person.education", ...userFactIds],
    };
  }

  if (reason.signalId === "company" && founder.personExperience) {
    const userExp = matchedUserFacts[0]!.value;
    const founderExp = founder.personExperience;
    const patterns = [
      `I saw you spent time at ${founderExp}, and my background includes ${userExp}.`,
      `We share a past company tie through ${founderExp} and my time at ${userExp}.`,
      `Noticed ${founderExp} in your background; mine includes ${userExp} too.`,
    ];
    return {
      text: patterns[variant]!,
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
    const inlineDetail = formatInlinePhrase(targetDetail);
    const inlineInterest = formatInlinePhrase(matchedUserFacts[0]!.value);
    const patterns = founder.companyOneLineProduct
      ? [
          `Because of my work on ${inlineInterest}, ${companyPossessive} ${inlineDetail} stood out.`,
          `I saw ${founder.companyName} works on ${inlineDetail}, which relates closely to ${inlineInterest}.`,
          `${companyPossessive} focus on ${inlineDetail} ties directly to ${inlineInterest}.`,
        ]
      : [
          `Because of my work on ${inlineInterest}, ${founder.companyName} in ${inlineDetail} stood out.`,
          `I saw ${founder.companyName} works in ${inlineDetail}, which relates closely to ${inlineInterest}.`,
          `${founder.companyName} in ${inlineDetail} ties directly to ${inlineInterest}.`,
        ];
    return {
      text: patterns[variant]!,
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
    subject: `${params.companyName} — ${rolePhrase} chat`.slice(0, 120),
    ask: `Would you have 15 minutes for a quick chat about ${rolePhrase} opportunities at ${params.companyName}?`,
  };
}

function buildSenderIntroSegment(params: {
  cleanSender: string;
  rolePhrase: string | null;
  roleFactId?: string;
  highlightFact?: ProfileFactDto;
  factMap: Map<string, StoredDraftFactRef>;
}): RenderedSegment {
  const { cleanSender, rolePhrase, roleFactId, highlightFact, factMap } = params;
  const factIds: string[] = [];
  if (factMap.has("u:sender_name")) factIds.push("u:sender_name");
  if (roleFactId) factIds.push(`u:${roleFactId}`);

  const roleClause = rolePhrase
    ? `looking for ${indefiniteArticle(rolePhrase)} ${rolePhrase} role`
    : null;

  if (highlightFact) {
    factIds.push(`u:${highlightFact.id}`);
    const hlPhrase =
      highlightFact.type === "project"
        ? `and one of my projects is ${formatInlinePhrase(highlightFact.value)}`
        : highlightFact.type === "company"
          ? `with experience at ${highlightFact.value}`
          : `with a background at ${highlightFact.value}`;

    const text = roleClause
      ? `I am ${cleanSender}, ${roleClause}, ${hlPhrase}.`
      : `I am ${cleanSender}, ${hlPhrase}.`;
    return { text, factIds };
  }

  return {
    text: roleClause
      ? `I am ${cleanSender}, and I am ${roleClause}.`
      : `My name is ${cleanSender}.`,
    factIds,
  };
}

function buildWeakMatchSegment(founder: FounderProfileDetailDto): RenderedSegment {
  const variant = pickVariantIndex(founder.personId, 3);
  const companyPossessive = possessive(founder.companyName);

  if (founder.companyOneLineProduct) {
    const inlineProduct = formatInlinePhrase(founder.companyOneLineProduct);
    const patterns = [
      `My background does not overlap directly with ${founder.companyName}, but your ${inlineProduct} interests me.`,
      `We do not share direct overlap on paper, though ${companyPossessive} ${inlineProduct} caught my interest.`,
      `While I do not have a direct match with ${founder.companyName}, I would like to learn about your ${inlineProduct}.`,
    ];
    return {
      text: patterns[variant]!,
      factIds: ["r:company.name", "r:company.one_line_product"],
    };
  }

  const patterns = [
    `My background does not overlap directly with ${founder.companyName}, though I would still like to learn about your work.`,
    `Even without a direct overlap in my background, ${founder.companyName} caught my interest.`,
    `While we do not share a direct overlap on paper, I am interested in learning more about ${founder.companyName}.`,
  ];
  return {
    text: patterns[variant]!,
    factIds: ["r:company.name"],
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
  const matchedRoleFactId =
    roleFact && rolePhrase === roleFact.value ? roleFact.id : undefined;

  const factById = new Map(
    confirmedUserFacts.filter((f) => f.confirmed).map((f) => [f.id, f])
  );

  const greeting: RenderedSegment = {
    text: `Hi ${founderFirst},`,
    factIds: ["r:person.name"],
  };

  // Top 1-2 shared points using natural deterministic variants
  const topReasons = selectTopReasons(founder.reasons, 2);
  const sharedSegments: RenderedSegment[] = [];
  for (let i = 0; i < topReasons.length; i++) {
    const seg = buildSharedPointSegment(
      topReasons[i]!,
      founder,
      factById,
      factMap,
      i
    );
    if (seg) sharedSegments.push(seg);
  }
  const lowOverlap = sharedSegments.length === 0;
  const sharedFactIds = new Set(sharedSegments.flatMap((s) => s.factIds));

  // Choose at most ONE short highlight (project > experience > education) not already in sharedSegments
  const projectFact = confirmedUserFacts.find(
    (f) => f.type === "project" && !sharedFactIds.has(`u:${f.id}`)
  );
  const companyFact = confirmedUserFacts.find(
    (f) => f.type === "company" && !sharedFactIds.has(`u:${f.id}`)
  );
  const eduFact = confirmedUserFacts.find(
    (f) => f.type === "education" && !sharedFactIds.has(`u:${f.id}`)
  );
  const bestHighlight = projectFact ?? companyFact ?? eduFact;

  const introWithHighlight = buildSenderIntroSegment({
    cleanSender,
    rolePhrase,
    roleFactId: matchedRoleFactId,
    highlightFact: bestHighlight,
    factMap,
  });
  const introRoleOnly = buildSenderIntroSegment({
    cleanSender,
    rolePhrase,
    roleFactId: matchedRoleFactId,
    factMap,
  });

  // Natural product context line (only when helpful and not already stated in sharedSegments)
  const companyAlreadyMentionedWithProduct = sharedFactIds.has(
    "r:company.one_line_product"
  );
  const companyContextSegment: RenderedSegment | null =
    !lowOverlap &&
    founder.companyOneLineProduct &&
    !companyAlreadyMentionedWithProduct
      ? {
          text: `I read about ${possessive(founder.companyName)} ${formatInlinePhrase(founder.companyOneLineProduct)}.`,
          factIds: ["r:company.name", "r:company.one_line_product"],
        }
      : null;

  const weakMatchSegment = lowOverlap ? buildWeakMatchSegment(founder) : null;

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

  const renderFrom = (
    intro: RenderedSegment,
    includeCompanyContext: boolean
  ) => {
    const middleParts = lowOverlap
      ? [weakMatchSegment!]
      : [
          ...(includeCompanyContext && companyContextSegment
            ? [companyContextSegment]
            : []),
          ...sharedSegments,
        ];

    const body = [
      greeting.text,
      intro.text,
      middleParts.map((m) => m.text).join(" "),
      askSegment.text,
      signOff.text,
    ]
      .filter(Boolean)
      .join("\n\n");

    const activeSegments = [
      greeting,
      intro,
      ...middleParts,
      askSegment,
      signOff,
    ];

    return { body, activeSegments };
  };

  // Prefer keeping the single strongest highlight + company context as long as wordCount <= MAX_DRAFT_WORDS (100).
  let chosen = renderFrom(introWithHighlight, true);
  if (countWords(chosen.body) > MAX_DRAFT_WORDS && bestHighlight) {
    chosen = renderFrom(introRoleOnly, true);
  }
  if (countWords(chosen.body) > MAX_DRAFT_WORDS && companyContextSegment) {
    chosen = renderFrom(introRoleOnly, false);
  }

  const { body, activeSegments } = chosen;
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
        return ref.value.split(";").some((tok) => {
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
