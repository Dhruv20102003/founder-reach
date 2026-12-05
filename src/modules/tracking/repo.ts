import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { companies, contactEmails, people } from "@/modules/directory";
import { getDb, type AppDatabase } from "@/platform/db";
import { maskEmail } from "@/platform/mail/mask";
import { outreach, outreachEvents } from "./schema";
import type {
  OutreachEventDto,
  OutreachItemDto,
  OutreachStage,
  UpdateOutreachInput,
} from "./types";

export interface TrackingRepo {
  listOutreach(
    workspaceId: string,
    params: {
      campaignType?: string;
      stage?: OutreachStage;
      search?: string;
    }
  ): Promise<OutreachItemDto[]>;
  getOutreachById(
    workspaceId: string,
    outreachId: string
  ): Promise<OutreachItemDto | null>;
  updateOutreach(
    workspaceId: string,
    outreachId: string,
    patch: UpdateOutreachInput
  ): Promise<OutreachItemDto | null>;
}

function toEventDto(row: typeof outreachEvents.$inferSelect): OutreachEventDto {
  return {
    id: row.id,
    eventType: row.eventType,
    fromStage: row.fromStage,
    toStage: row.toStage,
    metadata: row.metadata,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createTrackingRepo(db: AppDatabase = getDb()): TrackingRepo {
  async function attachDetails(
    workspaceId: string,
    rows: Array<{
      id: string;
      personId: string;
      personName: string;
      personRole: string | null;
      companyName: string;
      companyCity: string | null;
      companySector: string | null;
      campaignType: string;
      currentStage: OutreachStage;
      notes: string | null;
      followUpDate: string | null;
      lastDraftId: string | null;
      updatedAt: Date;
    }>
  ): Promise<OutreachItemDto[]> {
    if (rows.length === 0) return [];

    const personIds = rows.map((r) => r.personId);
    const outreachIds = rows.map((r) => r.id);

    const [emailRows, eventRows] = await Promise.all([
      db
        .select()
        .from(contactEmails)
        .where(inArray(contactEmails.personId, personIds)),
      db
        .select()
        .from(outreachEvents)
        .where(
          and(
            eq(outreachEvents.workspaceId, workspaceId),
            inArray(outreachEvents.outreachId, outreachIds)
          )
        )
        .orderBy(desc(outreachEvents.createdAt)),
    ]);

    const primaryEmailByPerson = new Map<
      string,
      { maskedEmail: string; status: string }
    >();
    for (const e of emailRows) {
      if (!primaryEmailByPerson.has(e.personId)) {
        primaryEmailByPerson.set(e.personId, {
          maskedEmail: maskEmail(e.email) ?? "***",
          status: e.status,
        });
      }
    }

    const eventsByOutreach = new Map<string, OutreachEventDto[]>();
    for (const ev of eventRows) {
      const list = eventsByOutreach.get(ev.outreachId) ?? [];
      list.push(toEventDto(ev));
      eventsByOutreach.set(ev.outreachId, list);
    }

    return rows.map((r) => {
      const email = primaryEmailByPerson.get(r.personId);
      return {
        id: r.id,
        personId: r.personId,
        personName: r.personName,
        personRole: r.personRole,
        companyName: r.companyName,
        companyCity: r.companyCity,
        companySector: r.companySector,
        maskedEmail: email?.maskedEmail ?? null,
        emailStatus: email?.status ?? null,
        campaignType: r.campaignType,
        currentStage: r.currentStage,
        notes: r.notes,
        followUpDate: r.followUpDate,
        lastDraftId: r.lastDraftId,
        updatedAt: r.updatedAt.toISOString(),
        events: eventsByOutreach.get(r.id) ?? [],
      };
    });
  }

  async function listOutreach(
    workspaceId: string,
    params: {
      campaignType?: string;
      stage?: OutreachStage;
      search?: string;
    }
  ): Promise<OutreachItemDto[]> {
    const conditions = [eq(outreach.workspaceId, workspaceId)];
    if (params.campaignType) {
      conditions.push(eq(outreach.campaignType, params.campaignType));
    }
    if (params.stage) {
      conditions.push(eq(outreach.currentStage, params.stage));
    }
    if (params.search?.trim()) {
      const q = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(people.name, q),
          ilike(companies.name, q),
          ilike(outreach.notes, q)
        )!
      );
    }

    const rows = await db
      .select({
        id: outreach.id,
        personId: outreach.personId,
        personName: people.name,
        personRole: people.role,
        companyName: companies.name,
        companyCity: companies.city,
        companySector: companies.sector,
        campaignType: outreach.campaignType,
        currentStage: outreach.currentStage,
        notes: outreach.notes,
        followUpDate: outreach.followUpDate,
        lastDraftId: outreach.lastDraftId,
        updatedAt: outreach.updatedAt,
      })
      .from(outreach)
      .innerJoin(people, eq(outreach.personId, people.id))
      .innerJoin(companies, eq(people.companyId, companies.id))
      .where(and(...conditions))
      .orderBy(desc(outreach.updatedAt));

    return attachDetails(workspaceId, rows);
  }

  async function getOutreachById(
    workspaceId: string,
    outreachId: string
  ): Promise<OutreachItemDto | null> {
    const rows = await db
      .select({
        id: outreach.id,
        personId: outreach.personId,
        personName: people.name,
        personRole: people.role,
        companyName: companies.name,
        companyCity: companies.city,
        companySector: companies.sector,
        campaignType: outreach.campaignType,
        currentStage: outreach.currentStage,
        notes: outreach.notes,
        followUpDate: outreach.followUpDate,
        lastDraftId: outreach.lastDraftId,
        updatedAt: outreach.updatedAt,
      })
      .from(outreach)
      .innerJoin(people, eq(outreach.personId, people.id))
      .innerJoin(companies, eq(people.companyId, companies.id))
      .where(
        and(eq(outreach.id, outreachId), eq(outreach.workspaceId, workspaceId))
      )
      .limit(1);

    const attached = await attachDetails(workspaceId, rows);
    return attached[0] ?? null;
  }

  return {
    listOutreach,
    getOutreachById,

    async updateOutreach(workspaceId, outreachId, patch) {
      const existing = await getOutreachById(workspaceId, outreachId);
      if (!existing) return null;

      const nextStage = patch.currentStage ?? existing.currentStage;
      const nextNotes =
        patch.notes !== undefined ? patch.notes : existing.notes;
      const nextFollowUp =
        patch.followUpDate !== undefined
          ? patch.followUpDate
          : existing.followUpDate;

      await db
        .update(outreach)
        .set({
          currentStage: nextStage,
          notes: nextNotes,
          followUpDate: nextFollowUp,
          updatedAt: new Date(),
        })
        .where(
          and(eq(outreach.id, outreachId), eq(outreach.workspaceId, workspaceId))
        );

      const eventsToInsert: Array<typeof outreachEvents.$inferInsert> = [];

      if (
        patch.currentStage !== undefined &&
        patch.currentStage !== existing.currentStage
      ) {
        eventsToInsert.push({
          workspaceId,
          outreachId,
          eventType: "stage_changed",
          fromStage: existing.currentStage,
          toStage: patch.currentStage,
          metadata: { manual: true },
        });
      }

      if (patch.notes !== undefined && patch.notes !== existing.notes) {
        eventsToInsert.push({
          workspaceId,
          outreachId,
          eventType: "note_updated",
          fromStage: existing.currentStage,
          toStage: nextStage,
          metadata: { hasNotes: Boolean(patch.notes && patch.notes.trim()) },
        });
      }

      if (
        patch.followUpDate !== undefined &&
        patch.followUpDate !== existing.followUpDate
      ) {
        eventsToInsert.push({
          workspaceId,
          outreachId,
          eventType: "follow_up_set",
          fromStage: existing.currentStage,
          toStage: nextStage,
          metadata: { followUpDate: patch.followUpDate },
        });
      }

      if (eventsToInsert.length > 0) {
        await db.insert(outreachEvents).values(eventsToInsert);
      }

      return getOutreachById(workspaceId, outreachId);
    },
  };
}
