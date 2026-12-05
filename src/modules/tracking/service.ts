import { NotFoundError, ValidationError } from "@/platform/errors";
import { buildTrackerCsvExport } from "./csv-export";
import { createTrackingRepo, type TrackingRepo } from "./repo";
import {
  CONTACTED_STAGES,
  OUTREACH_STAGES,
  outreachStageSchema,
  updateOutreachSchema,
  type OutreachItemDto,
  type OutreachStage,
  type TrackerSummaryDto,
} from "./types";

export function isFounderContactedStage(stage: OutreachStage): boolean {
  return CONTACTED_STAGES.has(stage);
}

export function computeTrackerSummary(
  items: OutreachItemDto[]
): TrackerSummaryDto {
  const byStage: Record<OutreachStage, number> = {
    drafted: 0,
    test_sent: 0,
    contacted: 0,
    replied: 0,
    meeting: 0,
    closed: 0,
  };

  for (const item of items) {
    byStage[item.currentStage]++;
  }

  // test_sent explicitly does NOT count as contacted.
  const totalContacted = items.filter((item) =>
    isFounderContactedStage(item.currentStage)
  ).length;

  return {
    total: items.length,
    byStage,
    totalContacted,
  };
}

export async function listTrackedOutreach(
  workspaceId: string | null,
  params: {
    campaignType?: string;
    stage?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  } = {},
  repo: TrackingRepo = createTrackingRepo()
): Promise<{
  items: OutreachItemDto[];
  summary: TrackerSummaryDto;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));

  if (!workspaceId) {
    return {
      items: [],
      summary: computeTrackerSummary([]),
      total: 0,
      page: 1,
      pageSize,
      totalPages: 1,
    };
  }

  let parsedStage: OutreachStage | undefined;
  if (params.stage && params.stage.trim() !== "") {
    const check = outreachStageSchema.safeParse(params.stage.trim());
    if (!check.success) {
      throw new ValidationError(
        `Invalid stage filter. Allowed: ${OUTREACH_STAGES.join(", ")}`
      );
    }
    parsedStage = check.data;
  }

  // Fetch all workspace items for accurate pipeline summary, then apply stage/search + pagination.
  const allWorkspaceItems = await repo.listOutreach(workspaceId, {
    campaignType: params.campaignType,
  });
  const summary = computeTrackerSummary(allWorkspaceItems);

  const searchLower = params.search?.trim().toLowerCase() ?? "";
  const filtered = allWorkspaceItems.filter((item) => {
    if (parsedStage && item.currentStage !== parsedStage) return false;
    if (searchLower) {
      const hay = [
        item.personName,
        item.companyName,
        item.personRole,
        item.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    summary,
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function updateTrackedOutreach(
  workspaceId: string,
  outreachId: string,
  rawInput: unknown,
  repo: TrackingRepo = createTrackingRepo()
): Promise<OutreachItemDto> {
  const parsed = updateOutreachSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }

  const normalizedNotes =
    parsed.data.notes !== undefined
      ? parsed.data.notes?.trim()
        ? parsed.data.notes.trim()
        : null
      : undefined;

  const updated = await repo.updateOutreach(workspaceId, outreachId, {
    currentStage: parsed.data.currentStage,
    notes: normalizedNotes,
    followUpDate: parsed.data.followUpDate,
  });

  if (!updated) {
    throw new NotFoundError("Outreach record not found in this workspace");
  }
  return updated;
}

export async function exportTrackedOutreachCsv(
  workspaceId: string | null,
  campaignType?: string,
  repo: TrackingRepo = createTrackingRepo()
): Promise<string> {
  if (!workspaceId) {
    return buildTrackerCsvExport([]);
  }
  const items = await repo.listOutreach(workspaceId, { campaignType });
  return buildTrackerCsvExport(items);
}
