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
} {
  const { founder, confirmedUserFacts, factMap, targetRole, senderName } =
    params;
  const cleanSenderName = senderName.trim();
  const lowOverlap = founder.reasons.length === 0;
  const usedIds = new Set<string>(["r:person.name", "r:company.name"]);
  if (factMap.has("u:sender_name")) {
    usedIds.add("u:sender_name");
  }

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
        ? `I read about ${founder.companyName} and your work on ${productRef}. While our backgrounds do not directly overlap, I am reaching out because I am looking for a ${rolePhrase} role at an early-stage Indian startup where I can contribute directly to shipping product.`
        : `I read about ${founder.companyName} and wanted to reach out directly. While we do not have an obvious shared background in my notes, I am looking for a ${rolePhrase} opportunity at an Indian startup where I can learn and ship useful work.`
    );
  } else {
    const reasonClause = founder.reasons
      .slice(0, 2)
      .map((r) => r.reason.replace(/\.$/, ""))
      .join(" and ");
    paragraphs.push(
      productRef
        ? `I saw ${founder.companyName}'s work on ${productRef} and noticed our shared overlap around ${reasonClause}.`
        : `I came across ${founder.companyName} and noticed our shared overlap around ${reasonClause}.`
    );
  }

  const proofBits: string[] = [];
  if (eduFact) {
    usedIds.add(`u:${eduFact.id}`);
    proofBits.push(`I study at ${eduFact.value}`);
  }
  if (companyFact) {
    usedIds.add(`u:${companyFact.id}`);
    proofBits.push(`I previously worked at ${companyFact.value}`);
  }
  if (skillFacts.length > 0) {
    skillFacts.forEach((s) => usedIds.add(`u:${s.id}`));
    proofBits.push(
      `I work with ${skillFacts.map((s) => s.value).join(", ")}`
    );
  }
  if (projectFact) {
    usedIds.add(`u:${projectFact.id}`);
    proofBits.push(`I built ${projectFact.value}`);
  }

  if (proofBits.length > 0) {
    paragraphs.push(
      `On my background: ${proofBits.join(", ")}. I am looking for a ${rolePhrase} role where I can take ownership of practical engineering tasks.`
    );
  } else {
    paragraphs.push(
      `I am looking for a ${rolePhrase} role and would appreciate learning where your team needs extra help on product or engineering work.`
    );
  }

  paragraphs.push(
    `Would you be open to a 15-minute chat next week to see if I could help ${founder.companyName} this cycle?`
  );

  const signOff = `Thanks,\n${cleanSenderName}`;
  paragraphs.push(signOff);

  let body = paragraphs.join("\n\n");

  if (countWords(body) < MIN_DRAFT_WORDS) {
    const padding =
      "I can share a short summary of what I have built and how it fits your current priorities.";
    body = paragraphs
      .slice(0, -1)
      .concat([padding, signOff])
      .join("\n\n");
  }

  const words = body.trim().split(/\s+/);
  if (words.length > MAX_DRAFT_WORDS) {
    const signOffWords = countWords(signOff);
    const trimmedMain = words
      .slice(0, Math.max(10, MAX_DRAFT_WORDS - signOffWords - 1))
      .join(" ");
    body = `${trimmedMain}.\n\n${signOff}`;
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
