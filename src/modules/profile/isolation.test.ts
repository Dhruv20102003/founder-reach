import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { NotFoundError } from "@/platform/errors";
import type { ProfileRepo } from "./repo";
import {
  addManualFact,
  confirmAllWorkspaceFacts,
  deleteWorkspaceData,
  editProfileFact,
  getWorkspaceProfile,
  loadSampleProfile,
  removeProfileFact,
  saveBackgroundQuestions,
} from "./service";
import type { FactSource, FactType, ProfileDto, ProfileFactDto } from "./types";

function createInMemoryProfileRepo(): ProfileRepo {
  const workspaceIds = new Set<string>();
  const profilesByWs = new Map<
    string,
    {
      id: string;
      workspaceId: string;
      senderName: string | null;
      senderNameConfirmed: boolean;
      targetRole: string | null;
      preferredCities: string[];
      preferredSectors: string[];
      interestsSummary: string | null;
      isSample: boolean;
    }
  >();
  const facts: Array<ProfileFactDto & { workspaceId: string }> = [];

  function stripWorkspace(
    row: ProfileFactDto & { workspaceId: string }
  ): ProfileFactDto {
    return {
      id: row.id,
      profileId: row.profileId,
      type: row.type,
      value: row.value,
      source: row.source,
      confirmed: row.confirmed,
    };
  }

  function ensureWs(workspaceId: string) {
    workspaceIds.add(workspaceId);
  }

  return {
    async getProfileWithFacts(workspaceId): Promise<ProfileDto | null> {
      const p = profilesByWs.get(workspaceId);
      if (!p) return null;
      return {
        id: p.id,
        senderName: p.senderName,
        senderNameConfirmed: p.senderNameConfirmed,
        targetRole: p.targetRole,
        preferredCities: p.preferredCities,
        preferredSectors: p.preferredSectors,
        interestsSummary: p.interestsSummary,
        isSample: p.isSample,
        facts: facts
          .filter((f) => f.workspaceId === workspaceId && f.profileId === p.id)
          .map(stripWorkspace),
      };
    },

    async ensureProfile(workspaceId, isSample = false) {
      ensureWs(workspaceId);
      let p = profilesByWs.get(workspaceId);
      if (!p) {
        p = {
          id: randomUUID(),
          workspaceId,
          senderName: null,
          senderNameConfirmed: false,
          targetRole: null,
          preferredCities: [],
          preferredSectors: [],
          interestsSummary: null,
          isSample,
        };
        profilesByWs.set(workspaceId, p);
      }
      return {
        ...p,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    },

    async updateSenderName(workspaceId, profileId, senderName, confirmed) {
      const p = profilesByWs.get(workspaceId);
      if (p && p.id === profileId) {
        p.senderName = senderName;
        p.senderNameConfirmed = confirmed;
      }
    },

    async replaceFactsBySource(workspaceId, profileId, source, nextFacts) {
      for (let i = facts.length - 1; i >= 0; i--) {
        const f = facts[i]!;
        if (
          f.workspaceId === workspaceId &&
          f.profileId === profileId &&
          f.source === source
        ) {
          facts.splice(i, 1);
        }
      }
      for (const f of nextFacts) {
        facts.push({
          id: randomUUID(),
          workspaceId,
          profileId,
          type: f.type,
          value: f.value,
          source,
          confirmed: f.confirmed,
        });
      }
    },

    async upsertQuestions(workspaceId, input, isSample = false) {
      const existing = await this.ensureProfile(workspaceId, isSample);
      const updated = {
        ...existing,
        senderName: input.senderName,
        senderNameConfirmed: input.senderNameConfirmed ?? true,
        targetRole: input.targetRole,
        preferredCities: input.preferredCities,
        preferredSectors: input.preferredSectors,
        interestsSummary: input.interestsSummary,
        isSample,
      };
      profilesByWs.set(workspaceId, updated);

      const answerFacts: Array<{
        type: FactType;
        value: string;
        confirmed: boolean;
      }> = [
        { type: "role", value: input.targetRole, confirmed: true },
        ...input.preferredCities.map((c) => ({
          type: "city" as const,
          value: c,
          confirmed: true,
        })),
        ...input.preferredSectors.map((s) => ({
          type: "sector" as const,
          value: s,
          confirmed: true,
        })),
      ];
      await this.replaceFactsBySource(
        workspaceId,
        existing.id,
        "answer",
        answerFacts
      );

      return (await this.getProfileWithFacts(workspaceId))!;
    },

    async createFact(workspaceId, input) {
      const p = await this.ensureProfile(workspaceId);
      const created: ProfileFactDto & { workspaceId: string } = {
        id: randomUUID(),
        workspaceId,
        profileId: p.id,
        type: input.type,
        value: input.value,
        source: input.source as FactSource,
        confirmed: input.confirmed,
      };
      facts.push(created);
      return stripWorkspace(created);
    },

    async updateFact(workspaceId, factId, patch) {
      const target = facts.find(
        (f) => f.id === factId && f.workspaceId === workspaceId
      );
      if (!target) return null;
      if (patch.type !== undefined) target.type = patch.type;
      if (patch.value !== undefined) target.value = patch.value;
      if (patch.confirmed !== undefined) target.confirmed = patch.confirmed;
      return stripWorkspace(target);
    },

    async confirmAllFacts(workspaceId) {
      let count = 0;
      for (const f of facts) {
        if (f.workspaceId === workspaceId) {
          f.confirmed = true;
          count++;
        }
      }
      return count;
    },

    async deleteFact(workspaceId, factId) {
      const idx = facts.findIndex(
        (f) => f.id === factId && f.workspaceId === workspaceId
      );
      if (idx === -1) return false;
      facts.splice(idx, 1);
      return true;
    },

    async deleteWorkspace(workspaceId) {
      const existed = workspaceIds.delete(workspaceId);
      profilesByWs.delete(workspaceId);
      for (let i = facts.length - 1; i >= 0; i--) {
        if (facts[i]!.workspaceId === workspaceId) {
          facts.splice(i, 1);
        }
      }
      return existed;
    },
  };
}

describe("profile workspace isolation", () => {
  const WS_A = "11111111-1111-4111-8111-111111111111";
  const WS_B = "22222222-2222-4222-8222-222222222222";

  it("isolates profile reads across workspaces", async () => {
    const repo = createInMemoryProfileRepo();
    await saveBackgroundQuestions(
      WS_A,
      {
        senderName: "Aarav User",
        senderNameConfirmed: true,
        targetRole: "Backend Intern",
        preferredCities: ["Bengaluru"],
        preferredSectors: ["Fintech"],
        interestsSummary: "Payments",
      },
      repo
    );

    const profileA = await getWorkspaceProfile(WS_A, repo);
    const profileB = await getWorkspaceProfile(WS_B, repo);

    expect(profileA?.targetRole).toBe("Backend Intern");
    expect(profileB).toBeNull();
  });

  it("prevents workspace B from editing, confirming, or deleting workspace A facts", async () => {
    const repo = createInMemoryProfileRepo();
    const factA = await addManualFact(
      WS_A,
      { type: "skill", value: "PostgreSQL", confirmed: false },
      repo
    );
    await addManualFact(
      WS_B,
      { type: "skill", value: "Python", confirmed: false },
      repo
    );

    await expect(
      editProfileFact(WS_B, factA.id, { value: "Tampered" }, repo)
    ).rejects.toThrow(NotFoundError);

    await expect(removeProfileFact(WS_B, factA.id, repo)).rejects.toThrow(
      NotFoundError
    );

    await confirmAllWorkspaceFacts(WS_B, repo);

    const profileA = await getWorkspaceProfile(WS_A, repo);
    expect(profileA?.facts).toHaveLength(1);
    expect(profileA?.facts[0]?.value).toBe("PostgreSQL");
    expect(profileA?.facts[0]?.confirmed).toBe(false);
  });

  it("deletes only the requesting workspace without affecting other workspaces", async () => {
    const repo = createInMemoryProfileRepo();
    await loadSampleProfile(WS_A, repo);
    await loadSampleProfile(WS_B, repo);

    await deleteWorkspaceData(WS_A, repo);

    expect(await getWorkspaceProfile(WS_A, repo)).toBeNull();
    const profileB = await getWorkspaceProfile(WS_B, repo);
    expect(profileB).not.toBeNull();
    expect(profileB!.facts.length).toBeGreaterThan(0);
  });
});
