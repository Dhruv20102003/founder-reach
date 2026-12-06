import { describe, expect, it, vi } from "vitest";
import type { FounderProfileDetailDto } from "@/modules/matching";
import type { ProfileFactDto } from "@/modules/profile";
import { NoopLlmProvider } from "@/platform/ai/openai-compatible";
import { LlmProviderError, type LlmProvider } from "@/platform/ai/provider";
import { generateGroundedDraft, validateAiDraftOutput } from "./generator";
import {
  MAX_DRAFT_WORDS,
  MIN_DRAFT_WORDS,
  buildGroundedFactMap,
  countWords,
} from "./template";

const SENDER_NAME = "Kiran Sample";

const founderDetail: FounderProfileDetailDto = {
  personId: "p-1",
  companyId: "c-1",
  companyName: "Sample Fintech Labs",
  companyWebsite: "https://sample-fintech.example",
  companyDomain: "sample-fintech.example",
  companyCity: "Bengaluru",
  companySector: "Fintech",
  companyTechStack: "TypeScript; PostgreSQL",
  companyOneLineProduct: "UPI reconciliation API for small merchants",
  companyWhyChosen: "Growing payments team",
  companySourceUrl: "https://sample-fintech.example/team",
  personName: "Aarav Sample",
  personRole: "Co-founder & CEO",
  personBackground: "Built merchant payments APIs",
  personExperience: "FinOps Studio (Backend)",
  personEducation: "IIT Bombay (B.Tech CS)",
  personSourceUrl: "https://sample-fintech.example/team",
  emails: [],
  score: 45,
  reasons: [
    {
      signalId: "skills",
      label: "Tech & Skills Overlap",
      points: 20,
      reason: "Shared tech stack/skills: TypeScript, PostgreSQL",
      evidenceFactIds: ["uf-1"],
      recipientFieldIds: ["company.tech_stack"],
    },
  ],
  confirmedFactsUsed: [],
};

const confirmedFacts: ProfileFactDto[] = [
  {
    id: "uf-1",
    profileId: "prof-1",
    type: "skill",
    value: "TypeScript",
    source: "cv",
    confirmed: true,
  },
  {
    id: "uf-2",
    profileId: "prof-1",
    type: "education",
    value: "IIT Bombay (B.Tech CS)",
    source: "cv",
    confirmed: true,
  },
  {
    id: "uf-unconfirmed",
    profileId: "prof-1",
    type: "company",
    value: "Unconfirmed Co",
    source: "cv",
    confirmed: false,
  },
];

function makeSignedNinetyWordBody(extra = ""): string {
  const words = Array.from({ length: 88 }, (_, idx) => `word${idx + 1}`);
  return `${words.join(" ")} ${extra}\n\nThanks,\n${SENDER_NAME}`.trim();
}

describe("outreach draft fact validation, style rules & fallback", () => {
  it("excludes unconfirmed user facts and rejects unknown factIds, placeholders, and banned buzzwords", () => {
    const factMap = buildGroundedFactMap(
      confirmedFacts,
      founderDetail,
      SENDER_NAME
    );
    expect(factMap.has("u:sender_name")).toBe(true);
    expect(factMap.has("u:uf-1")).toBe(true);
    expect(factMap.has("r:company.tech_stack")).toBe(true);
    expect(factMap.has("u:uf-unconfirmed")).toBe(false);

    const badFact = validateAiDraftOutput(
      JSON.stringify({
        subject: "Internship chat",
        body: makeSignedNinetyWordBody(),
        factIds: ["u:uf-1", "u:uf-unconfirmed"],
      }),
      factMap,
      SENDER_NAME
    );
    expect(badFact.ok).toBe(false);

    const placeholderDraft = validateAiDraftOutput(
      JSON.stringify({
        subject: "Internship chat",
        body: `${Array.from({ length: 88 }, (_, i) => `word${i}`).join(" ")}\n\nThanks,\n[Your Name]`,
        factIds: ["u:uf-1"],
      }),
      factMap,
      SENDER_NAME
    );
    expect(placeholderDraft.ok).toBe(false);

    for (const banned of ["resonates", "excited", "impressed"]) {
      const buzzDraft = validateAiDraftOutput(
        JSON.stringify({
          subject: "Internship chat",
          body: makeSignedNinetyWordBody(`I am ${banned} by your work.`),
          factIds: ["u:uf-1"],
        }),
        factMap,
        SENDER_NAME
      );
      expect(buzzDraft.ok).toBe(false);
    }
  });

  it("retries once on placeholder or unknown factId and succeeds when retry fixes it", async () => {
    const completeJson = vi
      .fn()
      .mockResolvedValueOnce({
        rawJsonText: JSON.stringify({
          subject: "Sample Fintech — Backend Intern",
          body: `${Array.from({ length: 88 }, (_, i) => `word${i}`).join(" ")} [Your Name]`,
          factIds: ["u:uf-1"],
        }),
        model: "mock-model",
      })
      .mockResolvedValueOnce({
        rawJsonText: JSON.stringify({
          subject: "Sample Fintech — Backend Intern",
          body: makeSignedNinetyWordBody(),
          factIds: [
            "u:sender_name",
            "u:uf-1",
            "r:company.tech_stack",
            "r:person.name",
          ],
        }),
        model: "mock-model",
      });

    const provider: LlmProvider = {
      id: "mock",
      modelName: "mock-model",
      isConfigured: () => true,
      completeJson,
    };

    const result = await generateGroundedDraft({
      founder: founderDetail,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider,
    });

    expect(completeJson).toHaveBeenCalledTimes(2);
    expect(result.generator).toBe("ai");
    expect(result.body).toContain(SENDER_NAME);
    expect(result.factsUsed.some((f) => f.side === "user")).toBe(true);
    expect(result.factsUsed.some((f) => f.side === "recipient")).toBe(true);
  });

  it("falls back to 80-130 word grounded template signed with senderName on no key or 429", async () => {
    const noKeyResult = await generateGroundedDraft({
      founder: founderDetail,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: new NoopLlmProvider(),
    });
    expect(noKeyResult.generator).toBe("template");
    expect(noKeyResult.body).toContain(SENDER_NAME);
    expect(noKeyResult.body).not.toMatch(/\b(resonates?|excited|impressed)\b/i);
    expect(countWords(noKeyResult.body)).toBeGreaterThanOrEqual(MIN_DRAFT_WORDS);
    expect(countWords(noKeyResult.body)).toBeLessThanOrEqual(MAX_DRAFT_WORDS);

    const rateLimitedProvider: LlmProvider = {
      id: "mock",
      modelName: "mock-model",
      isConfigured: () => true,
      completeJson: vi
        .fn()
        .mockRejectedValue(new LlmProviderError("429", { status: 429 })),
    };

    const limitedResult = await generateGroundedDraft({
      founder: founderDetail,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: rateLimitedProvider,
    });
    expect(limitedResult.generator).toBe("template");
    expect(limitedResult.notice).toContain("429");
  });

  it("writes an honest simpler template when overlap reasons are empty", async () => {
    const noOverlapFounder: FounderProfileDetailDto = {
      ...founderDetail,
      score: 0,
      reasons: [],
    };
    const result = await generateGroundedDraft({
      founder: noOverlapFounder,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: new NoopLlmProvider(),
    });

    expect(result.lowOverlap).toBe(true);
    expect(result.body).toMatch(/do not directly overlap/i);
    expect(result.body).toContain(SENDER_NAME);
    expect(countWords(result.body)).toBeGreaterThanOrEqual(MIN_DRAFT_WORDS);
    expect(countWords(result.body)).toBeLessThanOrEqual(MAX_DRAFT_WORDS);
  });
});
