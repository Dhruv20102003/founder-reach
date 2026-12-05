import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "@/platform/errors";
import type { TrackingRepo } from "./repo";
import {
  computeTrackerSummary,
  exportTrackedOutreachCsv,
  isFounderContactedStage,
  listTrackedOutreach,
  updateTrackedOutreach,
} from "./service";
import type { OutreachItemDto } from "./types";

function makeInMemoryTrackingRepo(
  initial: Array<OutreachItemDto & { workspaceId: string }>
): TrackingRepo {
  const rows = initial.map((r) => ({ ...r, events: [...r.events] }));

  function stripWs(
    row: OutreachItemDto & { workspaceId: string }
  ): OutreachItemDto {
    return {
      id: row.id,
      personId: row.personId,
      personName: row.personName,
      personRole: row.personRole,
      companyName: row.companyName,
      companyCity: row.companyCity,
      companySector: row.companySector,
      maskedEmail: row.maskedEmail,
      emailStatus: row.emailStatus,
      campaignType: row.campaignType,
      currentStage: row.currentStage,
      notes: row.notes,
      followUpDate: row.followUpDate,
      lastDraftId: row.lastDraftId,
      updatedAt: row.updatedAt,
      events: [...row.events],
    };
  }

  return {
    async listOutreach(workspaceId, params) {
      return rows
        .filter((r) => r.workspaceId === workspaceId)
        .filter((r) =>
          params.campaignType ? r.campaignType === params.campaignType : true
        )
        .filter((r) => (params.stage ? r.currentStage === params.stage : true))
        .map(stripWs);
    },

    async getOutreachById(workspaceId, outreachId) {
      const found = rows.find(
        (r) => r.id === outreachId && r.workspaceId === workspaceId
      );
      return found ? stripWs(found) : null;
    },

    async updateOutreach(workspaceId, outreachId, patch) {
      const target = rows.find(
        (r) => r.id === outreachId && r.workspaceId === workspaceId
      );
      if (!target) return null;

      const prevStage = target.currentStage;
      const nextStage = patch.currentStage ?? prevStage;

      if (patch.currentStage && patch.currentStage !== prevStage) {
        target.events.unshift({
          id: randomUUID(),
          eventType: "stage_changed",
          fromStage: prevStage,
          toStage: nextStage,
          metadata: { manual: true },
          createdAt: new Date().toISOString(),
        });
      }
      if (patch.notes !== undefined && patch.notes !== target.notes) {
        target.events.unshift({
          id: randomUUID(),
          eventType: "note_updated",
          fromStage: prevStage,
          toStage: nextStage,
          metadata: {},
          createdAt: new Date().toISOString(),
        });
      }
      if (
        patch.followUpDate !== undefined &&
        patch.followUpDate !== target.followUpDate
      ) {
        target.events.unshift({
          id: randomUUID(),
          eventType: "follow_up_set",
          fromStage: prevStage,
          toStage: nextStage,
          metadata: { followUpDate: patch.followUpDate },
          createdAt: new Date().toISOString(),
        });
      }

      target.currentStage = nextStage;
      if (patch.notes !== undefined) target.notes = patch.notes;
      if (patch.followUpDate !== undefined) {
        target.followUpDate = patch.followUpDate;
      }
      target.updatedAt = new Date().toISOString();
      return stripWs(target);
    },
  };
}

describe("tracking service isolation, stage rules & history", () => {
  const WS_A = "11111111-1111-4111-8111-111111111111";
  const WS_B = "22222222-2222-4222-8222-222222222222";
  const OUTREACH_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

  const seedRow: OutreachItemDto & { workspaceId: string } = {
    workspaceId: WS_A,
    id: OUTREACH_A,
    personId: "p-1",
    personName: "Aarav Sample",
    personRole: "Co-founder",
    companyName: "Sample Fintech",
    companyCity: "Bengaluru",
    companySector: "Fintech",
    maskedEmail: "a***e@sample-fintech.example",
    emailStatus: "imported_unverified",
    campaignType: "startup-internship",
    currentStage: "test_sent",
    notes: null,
    followUpDate: null,
    lastDraftId: null,
    updatedAt: "2026-12-06T00:00:00.000Z",
    events: [],
  };

  it("never counts test_sent or drafted as contacted", () => {
    expect(isFounderContactedStage("drafted")).toBe(false);
    expect(isFounderContactedStage("test_sent")).toBe(false);
    expect(isFounderContactedStage("contacted")).toBe(true);
    expect(isFounderContactedStage("replied")).toBe(true);
    expect(isFounderContactedStage("meeting")).toBe(true);
    expect(isFounderContactedStage("closed")).toBe(true);

    const summary = computeTrackerSummary([
      seedRow,
      { ...seedRow, id: "o2", currentStage: "drafted" },
    ]);
    expect(summary.byStage.test_sent).toBe(1);
    expect(summary.byStage.drafted).toBe(1);
    expect(summary.totalContacted).toBe(0);
  });

  it("enforces workspace isolation for reads, updates, and CSV exports", async () => {
    const repo = makeInMemoryTrackingRepo([seedRow]);

    const listA = await listTrackedOutreach(WS_A, {}, repo);
    const listB = await listTrackedOutreach(WS_B, {}, repo);
    expect(listA.items).toHaveLength(1);
    expect(listB.items).toHaveLength(0);

    await expect(
      updateTrackedOutreach(
        WS_B,
        OUTREACH_A,
        { currentStage: "contacted" },
        repo
      )
    ).rejects.toThrow(NotFoundError);

    const csvB = await exportTrackedOutreachCsv(WS_B, undefined, repo);
    expect(csvB).not.toContain("Aarav Sample");
  });

  it("records append-only events on stage, note, and follow-up updates and validates input", async () => {
    const repo = makeInMemoryTrackingRepo([seedRow]);

    await expect(
      updateTrackedOutreach(
        WS_A,
        OUTREACH_A,
        { currentStage: "invalid_stage" },
        repo
      )
    ).rejects.toThrow(ValidationError);

    await expect(
      updateTrackedOutreach(
        WS_A,
        OUTREACH_A,
        { followUpDate: "12/10/2026" },
        repo
      )
    ).rejects.toThrow(ValidationError);

    const updated = await updateTrackedOutreach(
      WS_A,
      OUTREACH_A,
      {
        currentStage: "contacted",
        notes: "Sent real email manually from Gmail",
        followUpDate: "2026-12-12",
      },
      repo
    );

    expect(updated.currentStage).toBe("contacted");
    expect(updated.notes).toBe("Sent real email manually from Gmail");
    expect(updated.followUpDate).toBe("2026-12-12");
    expect(updated.events.map((e) => e.eventType)).toEqual([
      "follow_up_set",
      "note_updated",
      "stage_changed",
    ]);

    const afterList = await listTrackedOutreach(WS_A, {}, repo);
    expect(afterList.summary.totalContacted).toBe(1);
  });
});
