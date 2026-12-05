import type { FounderProfileDetailDto } from "@/modules/matching";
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
  founder: FounderProfileDetailDto
): Map<string, StoredDraftFactRef> {
  const map = new Map<string, StoredDraftFactRef>();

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

export function buildTemplateDraft(params: {
  founder: FounderProfileDetailDto;
  confirmedUserFacts: ProfileFactDto[];
  factMap: Map<string, StoredDraftFactRef>;
  targetRole: string | null;
}): {
  subject: string;
  body: string;
  factsUsed: StoredDraftFactRef[];
  lowOverlap: boolean;
} {
  const { founder, confirmedUserFacts, factMap, targetRole } = params;
  const lowOverlap = founder.reasons.length === 0;
  const usedIds = new Set<string>(["r:person.name", "r:company.name"]);

  const roleFact = confirmedUserFacts.find((f) => f.type === "role");
  const skillFacts = confirmedUserFacts
    .filter((f) => f.type === "skill")
    .slice(0, 3);
  const eduFact = confirmedUserFacts.find((f) => f.type === "education");
  const projectFact = confirmedUserFacts.find((f) => f.type === "project");
  const companyFact = confirmedUserFacts.find((f) => f.type === "company");

  if (roleFact) usedIds.add(`u:${roleFact.id}`);
  for (const r of founder.reasons) {
    for (const fid of r.evidenceFactIds) {
      usedIds.add(`u:${fid}`);
    }
    for (const rfield of r.recipientFieldIds) {
      const rKey = `r:${rfield}`;
      if (factMap.has(rKey)) usedIds.add(rKey);
    }
  }

  const productRef = founder.companyOneLineProduct?.trim();
  if (productRef && factMap.has("r:company.one_line_product")) {
    usedIds.add("r:company.one_line_product");
  }

  const rolePhrase =
    targetRole?.trim() || roleFact?.value || "engineering internship";
  const founderFirst = firstName(founder.personName);

  const paragraphs: string[] = [];
  paragraphs.push(`Hi ${founderFirst},`);

  if (lowOverlap) {
    paragraphs.push(
      productRef
        ? `I came across ${founder.companyName} and your work on ${productRef}. While our backgrounds do not directly overlap, I am reaching out because I am looking for a ${rolePhrase} role at an early-stage Indian startup where I can contribute directly to shipping product.`
        : `I came across ${founder.companyName} and wanted to reach out directly. While we do not have an obvious shared background in my notes, I am looking for a ${rolePhrase} opportunity at a fast-moving Indian startup where I can learn and ship useful work.`
    );
  } else {
    const reasonClause = founder.reasons
      .slice(0, 2)
      .map((r) => r.reason.replace(/\.$/, ""))
      .join(" and ");
    paragraphs.push(
      productRef
        ? `I have been following ${founder.companyName}'s work on ${productRef} and noticed our overlap around ${reasonClause}.`
        : `I came across ${founder.companyName} and noticed our overlap around ${reasonClause}.`
    );
  }

  const proofBits: string[] = [];
  if (eduFact) {
    usedIds.add(`u:${eduFact.id}`);
    proofBits.push(`I am currently at ${eduFact.value}`);
  }
  if (companyFact) {
    usedIds.add(`u:${companyFact.id}`);
    proofBits.push(`previously worked with ${companyFact.value}`);
  }
  if (skillFacts.length > 0) {
    skillFacts.forEach((s) => usedIds.add(`u:${s.id}`));
    proofBits.push(
      `work regularly with ${skillFacts.map((s) => s.value).join(", ")}`
    );
  }
  if (projectFact) {
    usedIds.add(`u:${projectFact.id}`);
    proofBits.push(`recently worked on ${projectFact.value}`);
  }

  if (proofBits.length > 0) {
    paragraphs.push(
      `Briefly on me: ${proofBits.join(", ")}. I am looking for a ${rolePhrase} opportunity where I can take ownership of real product features from day one.`
    );
  } else {
    paragraphs.push(
      `I am currently seeking a ${rolePhrase} opportunity and would value learning where your team could use extra hands on product or engineering execution.`
    );
  }

  paragraphs.push(
    `Would you be open to a brief 15-minute chat next week to see if I could be helpful to ${founder.companyName} this cycle?`
  );
  paragraphs.push("Thanks for your time.");

  let body = paragraphs.join("\n\n");

  // Ensure deterministic template stays strictly within 80..130 words.
  if (countWords(body) < MIN_DRAFT_WORDS) {
    const padding =
      "Happy to share a short note on what I have built and how it could support your upcoming roadmap.";
    body = paragraphs
      .slice(0, -1)
      .concat([padding, paragraphs[paragraphs.length - 1]!])
      .join("\n\n");
  }

  const words = body.trim().split(/\s+/);
  if (words.length > MAX_DRAFT_WORDS) {
    body = words.slice(0, MAX_DRAFT_WORDS - 1).join(" ") + ".";
  }

  const factsUsed = Array.from(usedIds)
    .map((id) => factMap.get(id))
    .filter((ref): ref is StoredDraftFactRef => Boolean(ref));

  const subject = lowOverlap
    ? `${rolePhrase} inquiry for ${founder.companyName}`
    : `${founder.companyName} — ${rolePhrase} note`;

  return {
    subject: subject.replace(/[\r\n]+/g, " ").slice(0, 160),
    body,
    factsUsed,
    lowOverlap,
  };
}
