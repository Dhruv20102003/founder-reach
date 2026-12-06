import { getCampaignConfig, getFounderProfileDetail } from "@/modules/matching";
import { getWorkspaceProfile } from "@/modules/profile";
import { createLlmProvider } from "@/platform/ai/openai-compatible";
import type { LlmProvider } from "@/platform/ai/provider";
import { consumeUsageQuota } from "@/platform/auth/rate-limit";
import {
  getAiConfig,
  getMailConfig,
  getWorkspaceCookieSecret,
} from "@/platform/config/env";
import { NotFoundError, RateLimitError, ValidationError } from "@/platform/errors";
import {
  createMailProvider,
  type MailProvider,
} from "@/platform/mail/provider";
import { generateGroundedDraft } from "./generator";
import { createOutreachRepo, type OutreachRepo } from "./repo";
import {
  testSendSchema,
  updateDraftSchema,
  type DraftDto,
  type TestSendResultDto,
} from "./types";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function getLatestPersonDraft(
  workspaceId: string,
  personId: string,
  campaignType = "startup-internship",
  repo: OutreachRepo = createOutreachRepo()
): Promise<DraftDto | null> {
  return repo.getLatestDraft(workspaceId, personId, campaignType);
}

export async function createOrRegenerateDraft(
  workspaceId: string,
  personId: string,
  options: {
    campaignType?: string;
    repo?: OutreachRepo;
    llmProvider?: LlmProvider;
    enforceAiQuota?: () => Promise<boolean>;
    loadProfile?: typeof getWorkspaceProfile;
    loadFounder?: typeof getFounderProfileDetail;
  } = {}
): Promise<DraftDto> {
  const campaignType = options.campaignType ?? "startup-internship";
  const campaign = getCampaignConfig(campaignType);
  const loadFounder = options.loadFounder ?? getFounderProfileDetail;
  const loadProfile = options.loadProfile ?? getWorkspaceProfile;

  const [founder, userProfile] = await Promise.all([
    loadFounder(workspaceId, personId, campaignType),
    loadProfile(workspaceId),
  ]);

  if (
    !userProfile?.senderName?.trim() ||
    !userProfile.senderNameConfirmed
  ) {
    throw new ValidationError(
      "Please enter and confirm your name in Step 1 (Background) before generating a draft."
    );
  }

  const confirmedFacts = (userProfile?.facts ?? []).filter((f) => f.confirmed);
  const provider = options.llmProvider ?? createLlmProvider();

  const enforceAiQuota =
    options.enforceAiQuota ??
    (async () => {
      const result = await consumeUsageQuota(
        {
          action: "ai_call",
          clientKey: workspaceId,
          windowMs: ONE_DAY_MS,
          maxPerClient: getAiConfig().AI_DAILY_USER_CAP,
        },
        getWorkspaceCookieSecret()
      );
      return result.allowed;
    });

  const generated = await generateGroundedDraft({
    founder,
    confirmedUserFacts: confirmedFacts,
    senderName: userProfile.senderName.trim(),
    targetRole: userProfile.targetRole ?? null,
    defaultAsk: campaign.defaultAsk,
    provider,
    enforceAiQuota,
  });

  const repo = options.repo ?? createOutreachRepo();
  return repo.saveGeneratedDraft(workspaceId, {
    personId,
    campaignType,
    subject: generated.subject,
    body: generated.body,
    factsUsed: generated.factsUsed,
    generator: generated.generator,
    lowOverlap: generated.lowOverlap,
    tooFewFacts: generated.tooFewFacts,
    notice: generated.notice,
  });
}

export async function saveEditedDraft(
  workspaceId: string,
  personId: string,
  rawInput: unknown,
  repo: OutreachRepo = createOutreachRepo()
): Promise<DraftDto> {
  const parsed = updateDraftSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }

  const updated = await repo.updateDraftText(
    workspaceId,
    personId,
    parsed.data.draftId,
    {
      subject: parsed.data.subject,
      body: parsed.data.body,
    }
  );
  if (!updated) {
    throw new NotFoundError("Draft not found in this workspace");
  }
  return updated;
}

export async function sendTestEmailForPerson(
  workspaceId: string,
  personId: string,
  rawInput: unknown,
  options: {
    repo?: OutreachRepo;
    mailProvider?: MailProvider;
    enforceTestSendQuota?: () => Promise<{
      allowed: boolean;
      reason?: "client_limit" | "global_limit";
    }>;
    loadFounder?: typeof getFounderProfileDetail;
  } = {}
): Promise<TestSendResultDto> {
  // Reject any unexpected keys such as to, recipient, cc, or bcc via .strict().
  const parsed = testSendSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }

  const loadFounder = options.loadFounder ?? getFounderProfileDetail;
  const founder = await loadFounder(
    workspaceId,
    personId,
    parsed.data.campaignType
  );

  const mailProvider = options.mailProvider ?? createMailProvider();

  const quota = options.enforceTestSendQuota
    ? await options.enforceTestSendQuota()
    : await consumeUsageQuota(
        {
          action: "test_send",
          clientKey: workspaceId,
          windowMs: ONE_DAY_MS,
          maxPerClient:
            mailProvider.id === "mock"
              ? 5
              : getMailConfig().TEST_SEND_PER_USER_DAILY_CAP,
          maxGlobal:
            mailProvider.id === "mock"
              ? 20
              : getMailConfig().TEST_SEND_DAILY_GLOBAL_CAP,
        },
        getWorkspaceCookieSecret()
      );

  if (!quota.allowed) {
    const message =
      quota.reason === "global_limit"
        ? "Daily global test-send limit reached. Please try again tomorrow."
        : "Daily workspace test-send limit reached. Please try again tomorrow.";
    throw new RateLimitError(message, 3600);
  }

  const repo = options.repo ?? createOutreachRepo();
  if (parsed.data.draftId) {
    const ownedDraft = await repo.getDraftById(
      workspaceId,
      personId,
      parsed.data.draftId
    );
    if (!ownedDraft) {
      throw new NotFoundError("Draft not found for this workspace and person");
    }
  }

  const sendResult = await mailProvider.sendTestEmail({
    subject: parsed.data.subject,
    bodyText: parsed.data.body,
    intendedFounderName: founder.personName,
    intendedCompanyName: founder.companyName,
  });

  const { currentStage } = await repo.recordTestSent(workspaceId, {
    personId,
    campaignType: parsed.data.campaignType,
    draftId: parsed.data.draftId,
  });

  return {
    sent: true,
    isTest: true,
    messageId: sendResult.messageId,
    sentAt: sendResult.sentAt,
    currentStage,
  };
}
