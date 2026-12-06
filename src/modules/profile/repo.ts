import { and, asc, eq } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/platform/db";
import { profileFacts, profiles, workspaces } from "@/platform/db/schema";
import type {
  BackgroundQuestionsInput,
  FactSource,
  FactType,
  ProfileDto,
  ProfileFactDto,
} from "./types";

export interface ProfileRepo {
  getProfileWithFacts(workspaceId: string): Promise<ProfileDto | null>;
  ensureProfile(
    workspaceId: string,
    isSample?: boolean
  ): Promise<typeof profiles.$inferSelect>;
  updateSenderName(
    workspaceId: string,
    profileId: string,
    senderName: string,
    confirmed: boolean
  ): Promise<void>;
  upsertQuestions(
    workspaceId: string,
    input: BackgroundQuestionsInput,
    isSample?: boolean
  ): Promise<ProfileDto>;
  replaceFactsBySource(
    workspaceId: string,
    profileId: string,
    source: FactSource,
    facts: Array<{ type: FactType; value: string; confirmed: boolean }>
  ): Promise<void>;
  createFact(
    workspaceId: string,
    input: {
      type: FactType;
      value: string;
      source: FactSource;
      confirmed: boolean;
    }
  ): Promise<ProfileFactDto>;
  updateFact(
    workspaceId: string,
    factId: string,
    patch: {
      type?: FactType;
      value?: string;
      confirmed?: boolean;
    }
  ): Promise<ProfileFactDto | null>;
  confirmAllFacts(workspaceId: string): Promise<number>;
  deleteFact(workspaceId: string, factId: string): Promise<boolean>;
  deleteWorkspace(workspaceId: string): Promise<boolean>;
}

function toFactDto(row: typeof profileFacts.$inferSelect): ProfileFactDto {
  return {
    id: row.id,
    profileId: row.profileId,
    type: row.type,
    value: row.value,
    source: row.source,
    confirmed: row.confirmed,
  };
}

export function createProfileRepo(db: AppDatabase = getDb()): ProfileRepo {
  async function getProfileWithFacts(
    workspaceId: string
  ): Promise<ProfileDto | null> {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.workspaceId, workspaceId))
      .limit(1);

    if (!profile) {
      return null;
    }

    const facts = await db
      .select()
      .from(profileFacts)
      .where(
        and(
          eq(profileFacts.workspaceId, workspaceId),
          eq(profileFacts.profileId, profile.id)
        )
      )
      .orderBy(asc(profileFacts.createdAt), asc(profileFacts.id));

    return {
      id: profile.id,
      senderName: profile.senderName,
      senderNameConfirmed: profile.senderNameConfirmed,
      targetRole: profile.targetRole,
      preferredCities: profile.preferredCities,
      preferredSectors: profile.preferredSectors,
      interestsSummary: profile.interestsSummary,
      isSample: profile.isSample,
      facts: facts.map(toFactDto),
    };
  }

  async function ensureProfile(workspaceId: string, isSample = false) {
    const [existing] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.workspaceId, workspaceId))
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await db
      .insert(profiles)
      .values({
        workspaceId,
        isSample,
      })
      .returning();

    return created!;
  }

  async function replaceFactsBySource(
    workspaceId: string,
    profileId: string,
    source: FactSource,
    facts: Array<{ type: FactType; value: string; confirmed: boolean }>
  ) {
    await db
      .delete(profileFacts)
      .where(
        and(
          eq(profileFacts.workspaceId, workspaceId),
          eq(profileFacts.profileId, profileId),
          eq(profileFacts.source, source)
        )
      );

    if (facts.length > 0) {
      await db.insert(profileFacts).values(
        facts.map((fact) => ({
          workspaceId,
          profileId,
          type: fact.type,
          value: fact.value,
          source,
          confirmed: fact.confirmed,
        }))
      );
    }
  }

  return {
    getProfileWithFacts,
    ensureProfile,
    replaceFactsBySource,

    async updateSenderName(workspaceId, profileId, senderName, confirmed) {
      await db
        .update(profiles)
        .set({
          senderName,
          senderNameConfirmed: confirmed,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(profiles.id, profileId),
            eq(profiles.workspaceId, workspaceId)
          )
        );
    },

    async upsertQuestions(workspaceId, input, isSample = false) {
      const existing = await ensureProfile(workspaceId, isSample);
      await db
        .update(profiles)
        .set({
          senderName: input.senderName,
          senderNameConfirmed: input.senderNameConfirmed ?? true,
          targetRole: input.targetRole,
          preferredCities: input.preferredCities,
          preferredSectors: input.preferredSectors,
          interestsSummary: input.interestsSummary,
          isSample,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(profiles.id, existing.id),
            eq(profiles.workspaceId, workspaceId)
          )
        );

      const answerFacts: Array<{
        type: FactType;
        value: string;
        confirmed: boolean;
      }> = [
        { type: "role", value: input.targetRole, confirmed: true },
        ...input.preferredCities.map((city) => ({
          type: "city" as const,
          value: city,
          confirmed: true,
        })),
        ...input.preferredSectors.map((sector) => ({
          type: "sector" as const,
          value: sector,
          confirmed: true,
        })),
      ];
      if (input.interestsSummary) {
        answerFacts.push({
          type: "interest",
          value: input.interestsSummary,
          confirmed: true,
        });
      }

      await replaceFactsBySource(
        workspaceId,
        existing.id,
        "answer",
        answerFacts
      );

      return (await getProfileWithFacts(workspaceId))!;
    },

    async createFact(workspaceId, input) {
      const profile = await ensureProfile(workspaceId);
      const [created] = await db
        .insert(profileFacts)
        .values({
          workspaceId,
          profileId: profile.id,
          type: input.type,
          value: input.value,
          source: input.source,
          confirmed: input.confirmed,
        })
        .returning();

      return toFactDto(created!);
    },

    async updateFact(workspaceId, factId, patch) {
      const [updated] = await db
        .update(profileFacts)
        .set({
          ...(patch.type !== undefined ? { type: patch.type } : {}),
          ...(patch.value !== undefined ? { value: patch.value } : {}),
          ...(patch.confirmed !== undefined
            ? { confirmed: patch.confirmed }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(profileFacts.id, factId),
            eq(profileFacts.workspaceId, workspaceId)
          )
        )
        .returning();

      return updated ? toFactDto(updated) : null;
    },

    async confirmAllFacts(workspaceId) {
      const updated = await db
        .update(profileFacts)
        .set({ confirmed: true, updatedAt: new Date() })
        .where(eq(profileFacts.workspaceId, workspaceId))
        .returning({ id: profileFacts.id });
      return updated.length;
    },

    async deleteFact(workspaceId, factId) {
      const deleted = await db
        .delete(profileFacts)
        .where(
          and(
            eq(profileFacts.id, factId),
            eq(profileFacts.workspaceId, workspaceId)
          )
        )
        .returning({ id: profileFacts.id });
      return deleted.length > 0;
    },

    async deleteWorkspace(workspaceId) {
      const deleted = await db
        .delete(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .returning({ id: workspaces.id });
      return deleted.length > 0;
    },
  };
}
