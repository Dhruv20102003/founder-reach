import { and, desc, eq } from "drizzle-orm";
import { outreach, outreachEvents } from "@/modules/tracking";
import { getDb, type AppDatabase } from "@/platform/db";
import { drafts, type StoredDraftFactRef } from "./schema";
import { countWords } from "./template";
import type { DraftDto, DraftGenerator } from "./types";

export interface OutreachRepo {
  getLatestDraft(
    workspaceId: string,
    personId: string,
    campaignType: string
  ): Promise<DraftDto | null>;
  getDraftById(
    workspaceId: string,
    personId: string,
    draftId: string
  ): Promise<DraftDto | null>;
  saveGeneratedDraft(
    workspaceId: string,
    input: {
      personId: string;
      campaignType: string;
      subject: string;
      body: string;
      factsUsed: StoredDraftFactRef[];
      generator: DraftGenerator;
      lowOverlap: boolean;
      tooFewFacts?: boolean;
      notice?: string;
    }
  ): Promise<DraftDto>;
  updateDraftText(
    workspaceId: string,
    personId: string,
    draftId: string,
    patch: { subject: string; body: string }
  ): Promise<DraftDto | null>;
  recordTestSent(
    workspaceId: string,
    input: {
      personId: string;
      campaignType: string;
      draftId?: string;
    }
  ): Promise<{ currentStage: string }>;
}

function toDraftDto(
  row: typeof drafts.$inferSelect,
  extras: { lowOverlap?: boolean; tooFewFacts?: boolean; notice?: string } = {}
): DraftDto {
  return {
    id: row.id,
    personId: row.personId,
    campaignType: row.campaignType,
    subject: row.subject,
    body: row.body,
    factsUsed: row.factsUsed,
    generator: row.generator,
    edited: row.edited,
    wordCount: countWords(row.body),
    lowOverlap: extras.lowOverlap ?? false,
    ...(extras.tooFewFacts ? { tooFewFacts: true } : {}),
    ...(extras.notice ? { notice: extras.notice } : {}),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createOutreachRepo(
  db: AppDatabase = getDb()
): OutreachRepo {
  async function ensureOutreachRow(
    workspaceId: string,
    personId: string,
    campaignType: string,
    lastDraftId: string | null
  ) {
    const [existing] = await db
      .select()
      .from(outreach)
      .where(
        and(
          eq(outreach.workspaceId, workspaceId),
          eq(outreach.personId, personId),
          eq(outreach.campaignType, campaignType)
        )
      )
      .limit(1);

    if (existing) {
      if (lastDraftId) {
        const [updated] = await db
          .update(outreach)
          .set({ lastDraftId, updatedAt: new Date() })
          .where(
            and(
              eq(outreach.id, existing.id),
              eq(outreach.workspaceId, workspaceId),
              eq(outreach.personId, personId)
            )
          )
          .returning();
        return updated!;
      }
      return existing;
    }

    const [created] = await db
      .insert(outreach)
      .values({
        workspaceId,
        personId,
        campaignType,
        currentStage: "drafted",
        lastDraftId,
      })
      .returning();

    return created!;
  }

  return {
    async getLatestDraft(workspaceId, personId, campaignType) {
      const [row] = await db
        .select()
        .from(drafts)
        .where(
          and(
            eq(drafts.workspaceId, workspaceId),
            eq(drafts.personId, personId),
            eq(drafts.campaignType, campaignType)
          )
        )
        .orderBy(desc(drafts.createdAt))
        .limit(1);

      return row ? toDraftDto(row) : null;
    },

    async getDraftById(workspaceId, personId, draftId) {
      const [row] = await db
        .select()
        .from(drafts)
        .where(
          and(
            eq(drafts.id, draftId),
            eq(drafts.workspaceId, workspaceId),
            eq(drafts.personId, personId)
          )
        )
        .limit(1);

      return row ? toDraftDto(row) : null;
    },

    async saveGeneratedDraft(workspaceId, input) {
      const [created] = await db
        .insert(drafts)
        .values({
          workspaceId,
          personId: input.personId,
          campaignType: input.campaignType,
          subject: input.subject,
          body: input.body,
          factsUsed: input.factsUsed,
          generator: input.generator,
          edited: false,
        })
        .returning();

      const outreachRow = await ensureOutreachRow(
        workspaceId,
        input.personId,
        input.campaignType,
        created!.id
      );

      await db.insert(outreachEvents).values({
        workspaceId,
        outreachId: outreachRow.id,
        eventType: "draft_generated",
        fromStage: null,
        toStage: outreachRow.currentStage,
        metadata: {
          generator: input.generator,
          draftId: created!.id,
        },
      });

      return toDraftDto(created!, {
        lowOverlap: input.lowOverlap,
        tooFewFacts: input.tooFewFacts,
        notice: input.notice,
      });
    },

    async updateDraftText(workspaceId, personId, draftId, patch) {
      const [updated] = await db
        .update(drafts)
        .set({
          subject: patch.subject,
          body: patch.body,
          edited: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(drafts.id, draftId),
            eq(drafts.workspaceId, workspaceId),
            eq(drafts.personId, personId)
          )
        )
        .returning();

      if (!updated) return null;

      const outreachRow = await ensureOutreachRow(
        workspaceId,
        personId,
        updated.campaignType,
        updated.id
      );

      await db.insert(outreachEvents).values({
        workspaceId,
        outreachId: outreachRow.id,
        eventType: "draft_edited",
        fromStage: outreachRow.currentStage,
        toStage: outreachRow.currentStage,
        metadata: { draftId: updated.id },
      });

      return toDraftDto(updated);
    },

    async recordTestSent(workspaceId, input) {
      let verifiedDraftId: string | null = null;
      if (input.draftId) {
        const [draftRow] = await db
          .select({ id: drafts.id })
          .from(drafts)
          .where(
            and(
              eq(drafts.id, input.draftId),
              eq(drafts.workspaceId, workspaceId),
              eq(drafts.personId, input.personId)
            )
          )
          .limit(1);
        if (draftRow) {
          verifiedDraftId = draftRow.id;
        }
      }

      const row = await ensureOutreachRow(
        workspaceId,
        input.personId,
        input.campaignType,
        verifiedDraftId
      );

      const previousStage = row.currentStage;
      // Test send NEVER marks a founder as contacted or downgrades later stages.
      const nextStage = previousStage === "drafted" ? "test_sent" : previousStage;

      if (nextStage !== previousStage) {
        await db
          .update(outreach)
          .set({ currentStage: nextStage, updatedAt: new Date() })
          .where(
            and(eq(outreach.id, row.id), eq(outreach.workspaceId, workspaceId))
          );
      }

      await db.insert(outreachEvents).values({
        workspaceId,
        outreachId: row.id,
        eventType: "test_sent",
        fromStage: previousStage,
        toStage: nextStage,
        metadata: {
          isTest: true,
          ...(verifiedDraftId ? { draftId: verifiedDraftId } : {}),
        },
      });

      return { currentStage: nextStage };
    },
  };
}
