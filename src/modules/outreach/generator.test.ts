import { describe, expect, it, vi } from "vitest";
import type { FounderProfileDetailDto } from "@/modules/matching";
import type { ProfileFactDto } from "@/modules/profile";
import { NoopLlmProvider } from "@/platform/ai/openai-compatible";
import { LlmProviderError, type LlmProvider } from "@/platform/ai/provider";
import { generateGroundedDraft, validateAiAskOutput } from "./generator";
import { MAX_DRAFT_WORDS, MIN_DRAFT_WORDS, countWords } from "./template";

const SENDER_NAME = "Kiran Sample";

const founderDetail: FounderProfileDetailDto = {
  personId: "p-1",
  companyId: "c-1",
  companyName: "Sample Fintech Labs",
  companyWebsite: "https://sample-fintech.example",
  companyDomain: "sample-fintech.example",
  companyCity: "Bengaluru",
  companySector: "Fintech",
  companyTechStack: "TypeScript; PostgreSQL; Next.js",
  companyOneLineProduct: "UPI reconciliation API for small merchants",
  companyWhyChosen: "Growing payments team",
  companySourceUrl: "https://sample-fintech.example/team",
  personName: "Aarav Sample",
  personRole: "Co-founder & CEO",
  personBackground: "Built merchant payment APIs",
  personExperience: "PayGrid (Product)",
  personEducation: "IIT Bombay (B.Tech CS)",
  personSourceUrl: "https://sample-fintech.example/team",
  emails: [],
  score: 70,
  reasons: [
    {
      signalId: "skills",
      label: "Tech & Skills Overlap",
      points: 20,
      reason: "Shared tech stack/skills: TypeScript, PostgreSQL",
      evidenceFactIds: ["uf-1", "uf-2"],
      recipientFieldIds: ["company.tech_stack"],
    },
    {
      signalId: "sector",
      label: "Sector Alignment",
      points: 20,
      reason: "Target sector matches company sector (Fintech)",
      evidenceFactIds: ["uf-3"],
      recipientFieldIds: ["company.sector"],
    },
    {
      signalId: "city",
      label: "City Match",
      points: 15,
      reason: "Preferred city matches company location (Bengaluru)",
      evidenceFactIds: ["uf-4"],
      recipientFieldIds: ["company.city"],
    },
    {
      signalId: "education",
      label: "College & Education",
      points: 15,
      reason: "Shared educational background (IIT Bombay)",
      evidenceFactIds: ["uf-5"],
      recipientFieldIds: ["person.education"],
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
    type: "skill",
    value: "PostgreSQL",
    source: "cv",
    confirmed: true,
  },
  {
    id: "uf-3",
    profileId: "prof-1",
    type: "sector",
    value: "Fintech",
    source: "answer",
    confirmed: true,
  },
  {
    id: "uf-4",
    profileId: "prof-1",
    type: "city",
    value: "Bengaluru",
    source: "answer",
    confirmed: true,
  },
  {
    id: "uf-5",
    profileId: "prof-1",
    type: "education",
    value: "IIT Bombay (B.Tech CS)",
    source: "cv",
    confirmed: true,
  },
  {
    id: "uf-6",
    profileId: "prof-1",
    type: "company",
    value: "FinOps Studio (Backend Intern)",
    source: "cv",
    confirmed: true,
  },
  {
    id: "uf-7",
    profileId: "prof-1",
    type: "project",
    value: "Open-source UPI reconciliation CLI",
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

describe("deterministic intro/shared-points + AI subject/ask validation", () => {
  it("validates AI output contains only subject and a single claim-free sentence ask", () => {
    const valid = validateAiAskOutput(
      JSON.stringify({
        subject: "Backend internship inquiry for Sample Fintech Labs",
        ask: "Would you have 15 minutes for a call about internship opportunities at Sample Fintech Labs?",
      })
    );
    expect(valid.ok).toBe(true);

    // Multi-sentence ask rejected
    expect(
      validateAiAskOutput(
        JSON.stringify({
          subject: "Internship chat",
          ask: "I saw your product. Would you have 15 minutes for a call?",
        })
      ).ok
    ).toBe(false);

    // Unsupported claims or banned words rejected
    for (const badAsk of [
      "I am excited to chat for 15 minutes about your company?",
      "Since I currently build fintech systems, can we talk for 15 minutes?",
      "Given your background and daily work, can we have a quick call?",
      "Can we schedule a 15-minute call for [Your Name]?",
    ]) {
      expect(
        validateAiAskOutput(
          JSON.stringify({
            subject: "Internship chat",
            ask: badAsk,
          })
        ).ok
      ).toBe(false);
    }
  });

  it("retries once on invalid AI ask and falls back to fixed ask on second failure or 429", async () => {
    const completeJson = vi
      .fn()
      .mockResolvedValueOnce({
        rawJsonText: JSON.stringify({
          subject: "Sample Fintech Labs inquiry",
          ask: "I am currently impressed by your team. Can we chat soon?",
        }),
        model: "mock-model",
      })
      .mockResolvedValueOnce({
        rawJsonText: JSON.stringify({
          subject: "Sample Fintech Labs — Backend internship",
          ask: "Would you be open to a 15-minute call about a backend internship at Sample Fintech Labs?",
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
    expect(result.body).not.toMatch(
      /\b(currently|daily|resonates?|excited|impressed)\b/i
    );

    const rateLimited: LlmProvider = {
      id: "mock",
      modelName: "mock-model",
      isConfigured: () => true,
      completeJson: vi
        .fn()
        .mockRejectedValue(new LlmProviderError("429", { status: 429 })),
    };

    const fallback = await generateGroundedDraft({
      founder: founderDetail,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: rateLimited,
    });
    expect(fallback.generator).toBe("template");
    expect(fallback.notice).toContain("429");
  });

  it("uses at most 2 strongest shared points and lists only facts present in final text", async () => {
    const result = await generateGroundedDraft({
      founder: founderDetail,
      confirmedUserFacts: confirmedFacts,
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: new NoopLlmProvider(),
    });

    // Top 2 are skills (20) and sector (20); city (15) and education (15) shared sentences are NOT included
    expect(result.body).toContain("tech stack");
    expect(result.body).toContain("target sector (Fintech)");
    expect(result.body).not.toContain("My preferred city (Bengaluru)");
    expect(result.body).not.toContain("shares an institution");

    // Every fact in factsUsed must actually appear in body, and unconfirmed facts never appear
    const bodyLower = result.body.toLowerCase();
    for (const ref of result.factsUsed) {
      if (ref.id === "r:person.name") {
        expect(bodyLower).toContain("aarav");
      } else if (ref.id === "r:company.tech_stack") {
        expect(bodyLower).toContain("typescript");
      } else {
        expect(bodyLower).toContain(ref.value.toLowerCase());
      }
      expect(ref.id).not.toBe("u:uf-unconfirmed");
    }
    expect(result.factsUsed.some((f) => f.id === "u:uf-4")).toBe(false);
    expect(result.factsUsed.some((f) => f.id === "r:company.city")).toBe(false);
    expect(countWords(result.body)).toBeGreaterThanOrEqual(MIN_DRAFT_WORDS);
    expect(countWords(result.body)).toBeLessThanOrEqual(MAX_DRAFT_WORDS);
  });

  it("allows a shorter email without padding and flags tooFewFacts when facts are sparse", async () => {
    const sparseFounder: FounderProfileDetailDto = {
      ...founderDetail,
      companyOneLineProduct: null,
      companyTechStack: null,
      companyCity: null,
      companySector: null,
      personBackground: null,
      personExperience: null,
      personEducation: null,
      score: 0,
      reasons: [],
    };

    const result = await generateGroundedDraft({
      founder: sparseFounder,
      confirmedUserFacts: [confirmedFacts[0]!],
      senderName: SENDER_NAME,
      targetRole: "Backend Intern",
      defaultAsk: "Ask for a 15-minute chat",
      provider: new NoopLlmProvider(),
    });

    expect(result.lowOverlap).toBe(true);
    expect(result.tooFewFacts).toBe(true);
    expect(countWords(result.body)).toBeLessThan(MIN_DRAFT_WORDS);
    expect(result.notice).toMatch(/under 80 words/i);
    expect(result.body).toContain(SENDER_NAME);
  });
});
