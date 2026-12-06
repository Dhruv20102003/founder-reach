import { describe, expect, it, vi } from "vitest";
import type { FounderProfileDetailDto } from "@/modules/matching";
import { consumeUsageQuota, type UsageAction, type UsageStore } from "@/platform/auth/rate-limit";
import { NotFoundError, RateLimitError, ValidationError } from "@/platform/errors";
import type { MailProvider } from "@/platform/mail/provider";
import type { OutreachRepo } from "./repo";
import {
  createOrRegenerateDraft,
  saveEditedDraft,
  sendTestEmailForPerson,
} from "./service";

const founder: FounderProfileDetailDto = {
  personId: "11111111-1111-4111-8111-111111111111",
  companyId: "22222222-2222-4222-8222-222222222222",
  companyName: "Sample Fintech Labs",
  companyWebsite: "https://sample-fintech.example",
  companyDomain: "sample-fintech.example",
  companyCity: "Bengaluru",
  companySector: "Fintech",
  companyTechStack: "TypeScript",
  companyOneLineProduct: "UPI reconciliation API",
  companyWhyChosen: null,
  companySourceUrl: null,
  personName: "Aarav Sample",
  personRole: "Co-founder",
  personBackground: null,
  personExperience: null,
  personEducation: null,
  personSourceUrl: null,
  emails: [],
  score: 10,
  reasons: [],
  confirmedFactsUsed: [],
};

function makeInMemoryUsageStore(): UsageStore {
  const events: Array<{ action: UsageAction; key: string; at: Date }> = [];
  return {
    async countClientUsage(action, key, since) {
      return events.filter(
        (e) => e.action === action && e.key === key && e.at >= since
      ).length;
    },
    async countGlobalUsage(action, since) {
      return events.filter((e) => e.action === action && e.at >= since).length;
    },
    async recordUsage(action, key) {
      events.push({ action, key, at: new Date() });
    },
  };
}

describe("outreach service recipient lock, isolation & rate limits", () => {
  it("rejects client-supplied recipient/cc/bcc fields and subject newlines", async () => {
    const mailProvider: MailProvider = {
      id: "mock",
      sendTestEmail: vi.fn(),
    };

    await expect(
      sendTestEmailForPerson(
        "ws-1",
        founder.personId,
        {
          subject: "Valid subject",
          body: "Hello Aarav, writing a test outreach message of sufficient length.",
          to: "founder@realstartup.example",
        },
        {
          mailProvider,
          loadFounder: async () => founder,
          enforceTestSendQuota: async () => ({ allowed: true }),
        }
      )
    ).rejects.toThrow(ValidationError);

    await expect(
      sendTestEmailForPerson(
        "ws-1",
        founder.personId,
        {
          subject: "Header\nBcc: evil@example.com",
          body: "Hello Aarav, writing a test outreach message of sufficient length.",
        },
        {
          mailProvider,
          loadFounder: async () => founder,
          enforceTestSendQuota: async () => ({ allowed: true }),
        }
      )
    ).rejects.toThrow(ValidationError);

    expect(mailProvider.sendTestEmail).not.toHaveBeenCalled();
  });

  it("blocks draft generation when sender name is unconfirmed and blocks saving or sending placeholders", async () => {
    await expect(
      createOrRegenerateDraft("ws-1", founder.personId, {
        loadFounder: async () => founder,
        loadProfile: async () => ({
          id: "prof-1",
          senderName: "Kiran Sample",
          senderNameConfirmed: false,
          targetRole: "Backend Intern",
          preferredCities: ["Bengaluru"],
          preferredSectors: ["Fintech"],
          interestsSummary: null,
          isSample: false,
          facts: [],
        }),
      })
    ).rejects.toThrow(ValidationError);

    const repo: OutreachRepo = {
      getLatestDraft: vi.fn(),
      getDraftById: vi.fn(),
      saveGeneratedDraft: vi.fn(),
      updateDraftText: vi.fn(),
      recordTestSent: vi.fn(),
    };

    await expect(
      saveEditedDraft(
        "ws-1",
        founder.personId,
        {
          draftId: "33333333-3333-4333-8333-333333333333",
          subject: "Sample Fintech note",
          body: "Hi Aarav, please reply to discuss an internship.\n\nThanks,\n[Your Name]",
        },
        repo
      )
    ).rejects.toThrow(ValidationError);

    const mailProvider: MailProvider = {
      id: "mock",
      sendTestEmail: vi.fn(),
    };

    await expect(
      sendTestEmailForPerson(
        "ws-1",
        founder.personId,
        {
          subject: "Sample Fintech note for [Company Name]",
          body: "Hi Aarav, please reply to discuss an internship.\n\nThanks,\nKiran",
        },
        {
          repo,
          mailProvider,
          loadFounder: async () => founder,
          enforceTestSendQuota: async () => ({ allowed: true }),
        }
      )
    ).rejects.toThrow(ValidationError);

    expect(mailProvider.sendTestEmail).not.toHaveBeenCalled();
  });

  it("enforces workspace ownership on draft editing and test sending", async () => {
    const repo: OutreachRepo = {
      getLatestDraft: vi.fn(),
      getDraftById: vi.fn().mockResolvedValue(null),
      saveGeneratedDraft: vi.fn(),
      updateDraftText: vi.fn().mockResolvedValue(null),
      recordTestSent: vi.fn(),
    };

    await expect(
      saveEditedDraft(
        "ws-other",
        founder.personId,
        {
          draftId: "33333333-3333-4333-8333-333333333333",
          subject: "Edited subject",
          body: "Updated body content that has enough characters.",
        },
        repo
      )
    ).rejects.toThrow(NotFoundError);

    await expect(
      sendTestEmailForPerson(
        "ws-other",
        founder.personId,
        {
          draftId: "33333333-3333-4333-8333-333333333333",
          subject: "Test subject",
          body: "Body content that has enough characters for validation.",
        },
        {
          repo,
          mailProvider: { id: "mock", sendTestEmail: vi.fn() },
          loadFounder: async () => founder,
          enforceTestSendQuota: async () => ({ allowed: true }),
        }
      )
    ).rejects.toThrow(NotFoundError);
  });

  it("enforces per-workspace and global daily limits via usage_events and never marks contacted", async () => {
    const store = makeInMemoryUsageStore();
    const secret = "test-secret-must-be-at-least-32-chars-long";
    const sendMock = vi.fn().mockResolvedValue({
      messageId: "msg-1",
      sentAt: "2026-12-06T00:00:00.000Z",
      isTest: true as const,
    });
    const repo: OutreachRepo = {
      getLatestDraft: vi.fn(),
      getDraftById: vi.fn(),
      saveGeneratedDraft: vi.fn(),
      updateDraftText: vi.fn(),
      recordTestSent: vi.fn().mockResolvedValue({ currentStage: "test_sent" }),
    };

    const quotaFor = (wsId: string) => () =>
      consumeUsageQuota(
        {
          action: "test_send",
          clientKey: wsId,
          windowMs: 86_400_000,
          maxPerClient: 1,
          maxGlobal: 2,
        },
        secret,
        store
      );

    const first = await sendTestEmailForPerson(
      "ws-1",
      founder.personId,
      {
        subject: "Sample Fintech note",
        body: "Hello Aarav, checking if you have room for an engineering intern.",
      },
      {
        repo,
        mailProvider: { id: "mock", sendTestEmail: sendMock },
        loadFounder: async () => founder,
        enforceTestSendQuota: quotaFor("ws-1"),
      }
    );
    expect(first.isTest).toBe(true);
    expect(first.currentStage).toBe("test_sent");
    expect(first.currentStage).not.toBe("contacted");

    // Per-workspace cap (1) blocks ws-1's second send
    await expect(
      sendTestEmailForPerson(
        "ws-1",
        founder.personId,
        {
          subject: "Second attempt",
          body: "Hello Aarav, checking if you have room for an engineering intern.",
        },
        {
          repo,
          mailProvider: { id: "mock", sendTestEmail: sendMock },
          loadFounder: async () => founder,
          enforceTestSendQuota: quotaFor("ws-1"),
        }
      )
    ).rejects.toThrow(RateLimitError);

    // ws-2 succeeds (global count now 2)
    await sendTestEmailForPerson(
      "ws-2",
      founder.personId,
      {
        subject: "Workspace 2 send",
        body: "Hello Aarav, checking if you have room for an engineering intern.",
      },
      {
        repo,
        mailProvider: { id: "mock", sendTestEmail: sendMock },
        loadFounder: async () => founder,
        enforceTestSendQuota: quotaFor("ws-2"),
      }
    );

    // ws-3 hits global daily cap (2)
    await expect(
      sendTestEmailForPerson(
        "ws-3",
        founder.personId,
        {
          subject: "Workspace 3 send",
          body: "Hello Aarav, checking if you have room for an engineering intern.",
        },
        {
          repo,
          mailProvider: { id: "mock", sendTestEmail: sendMock },
          loadFounder: async () => founder,
          enforceTestSendQuota: quotaFor("ws-3"),
        }
      )
    ).rejects.toThrow(/global/i);

    expect(sendMock).toHaveBeenCalledTimes(2);
  });
});
