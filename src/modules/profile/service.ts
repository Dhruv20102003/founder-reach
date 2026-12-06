import { createLlmProvider, NoopLlmProvider } from "@/platform/ai/openai-compatible";
import type { LlmProvider } from "@/platform/ai/provider";
import { consumeUsageQuota } from "@/platform/auth/rate-limit";
import { getAiConfig, getWorkspaceCookieSecret } from "@/platform/config/env";
import { NotFoundError, RateLimitError, ValidationError } from "@/platform/errors";
import { extractFactsFromCvText } from "./extractor";
import { extractTextFromPdfBytes, validatePdfUpload } from "./pdf";
import { createProfileRepo, type ProfileRepo } from "./repo";
import { SAMPLE_PROFILE_FACTS, SAMPLE_PROFILE_QUESTIONS } from "./sample";
import {
  backgroundQuestionsSchema,
  createFactSchema,
  updateFactSchema,
  updateSenderNameSchema,
  type CvExtractionSummary,
  type ProfileDto,
  type ProfileFactDto,
} from "./types";

export async function getWorkspaceProfile(
  workspaceId: string,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileDto | null> {
  return repo.getProfileWithFacts(workspaceId);
}

export async function saveBackgroundQuestions(
  workspaceId: string,
  rawInput: unknown,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileDto> {
  const parsed = backgroundQuestionsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  return repo.upsertQuestions(workspaceId, parsed.data, false);
}

export async function saveSenderName(
  workspaceId: string,
  rawInput: unknown,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileDto> {
  const parsed = updateSenderNameSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  const profile = await repo.ensureProfile(workspaceId);
  await repo.updateSenderName(
    workspaceId,
    profile.id,
    parsed.data.senderName,
    parsed.data.confirmed
  );
  return (await repo.getProfileWithFacts(workspaceId))!;
}

export async function ingestCvPdf(
  workspaceId: string,
  file: { fileName: string; mimeType: string; bytes: Uint8Array },
  options: {
    repo?: ProfileRepo;
    llmProvider?: LlmProvider;
    enforceQuota?: (workspaceId: string) => Promise<boolean>;
    extractPdfText?: (
      bytes: Uint8Array
    ) => Promise<{ text: string; totalPages: number }>;
  } = {}
): Promise<{ profile: ProfileDto; summary: CvExtractionSummary }> {
  validatePdfUpload(file);

  const { text } = await (options.extractPdfText ?? extractTextFromPdfBytes)(
    file.bytes
  );

  let provider = options.llmProvider ?? createLlmProvider();
  if (provider.isConfigured()) {
    const allowed = options.enforceQuota
      ? await options.enforceQuota(workspaceId)
      : (
          await consumeUsageQuota(
            {
              action: "ai_call",
              clientKey: workspaceId,
              windowMs: 24 * 60 * 60 * 1000,
              maxPerClient: getAiConfig().AI_DAILY_USER_CAP,
            },
            getWorkspaceCookieSecret()
          )
        ).allowed;

    if (!allowed) {
      throw new RateLimitError(
        "Daily AI extraction limit reached for this workspace. Please add or edit facts manually.",
        3600
      );
    }
  } else {
    provider = new NoopLlmProvider();
  }

  const repo = options.repo ?? createProfileRepo();
  // Raw PDF bytes and extracted text are never persisted to the database or logs.
  const extraction = await extractFactsFromCvText(text, provider);
  const profile = await repo.ensureProfile(workspaceId);

  if (extraction.senderName && !profile.senderNameConfirmed) {
    await repo.updateSenderName(
      workspaceId,
      profile.id,
      extraction.senderName,
      false
    );
  }

  await repo.replaceFactsBySource(
    workspaceId,
    profile.id,
    "cv",
    extraction.facts.map((fact) => ({
      type: fact.type,
      value: fact.value,
      confirmed: false,
    }))
  );

  const updated = await repo.getProfileWithFacts(workspaceId);
  return {
    profile: updated!,
    summary: {
      extractedCount: extraction.facts.length,
      extractedSenderName: extraction.senderName,
      usedAi: extraction.usedAi,
      ...(extraction.fallbackReason
        ? { fallbackReason: extraction.fallbackReason }
        : {}),
    },
  };
}

export async function addManualFact(
  workspaceId: string,
  rawInput: unknown,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileFactDto> {
  const parsed = createFactSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  return repo.createFact(workspaceId, {
    type: parsed.data.type,
    value: parsed.data.value,
    source: "manual",
    confirmed: parsed.data.confirmed,
  });
}

export async function editProfileFact(
  workspaceId: string,
  factId: string,
  rawInput: unknown,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileFactDto> {
  const parsed = updateFactSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  const updated = await repo.updateFact(workspaceId, factId, parsed.data);
  if (!updated) {
    throw new NotFoundError("Fact not found in this workspace");
  }
  return updated;
}

export async function confirmAllWorkspaceFacts(
  workspaceId: string,
  repo: ProfileRepo = createProfileRepo()
): Promise<number> {
  return repo.confirmAllFacts(workspaceId);
}

export async function removeProfileFact(
  workspaceId: string,
  factId: string,
  repo: ProfileRepo = createProfileRepo()
): Promise<void> {
  const deleted = await repo.deleteFact(workspaceId, factId);
  if (!deleted) {
    throw new NotFoundError("Fact not found in this workspace");
  }
}

export async function loadSampleProfile(
  workspaceId: string,
  repo: ProfileRepo = createProfileRepo()
): Promise<ProfileDto> {
  const profile = await repo.upsertQuestions(
    workspaceId,
    SAMPLE_PROFILE_QUESTIONS,
    true
  );
  await repo.replaceFactsBySource(
    workspaceId,
    profile.id,
    "cv",
    SAMPLE_PROFILE_FACTS.map((f) => ({
      type: f.type,
      value: f.value,
      confirmed: true,
    }))
  );
  return (await repo.getProfileWithFacts(workspaceId))!;
}

export async function deleteWorkspaceData(
  workspaceId: string,
  repo: ProfileRepo = createProfileRepo()
): Promise<boolean> {
  return repo.deleteWorkspace(workspaceId);
}
