import { z } from "zod";

export const OUTREACH_STAGES = [
  "drafted",
  "test_sent",
  "contacted",
  "replied",
  "meeting",
  "closed",
] as const;

export type OutreachStage = (typeof OUTREACH_STAGES)[number];

export const CONTACTED_STAGES: ReadonlySet<OutreachStage> = new Set([
  "contacted",
  "replied",
  "meeting",
  "closed",
]);

export const outreachStageSchema = z.enum(OUTREACH_STAGES);

export interface OutreachEventDto {
  id: string;
  eventType: string;
  fromStage: OutreachStage | null;
  toStage: OutreachStage | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OutreachItemDto {
  id: string;
  personId: string;
  personName: string;
  personRole: string | null;
  companyName: string;
  companyCity: string | null;
  companySector: string | null;
  maskedEmail: string | null;
  emailStatus: string | null;
  campaignType: string;
  currentStage: OutreachStage;
  notes: string | null;
  followUpDate: string | null;
  lastDraftId: string | null;
  updatedAt: string;
  events: OutreachEventDto[];
}

export interface TrackerSummaryDto {
  total: number;
  byStage: Record<OutreachStage, number>;
  totalContacted: number;
}

export const updateOutreachSchema = z.object({
  currentStage: outreachStageSchema.optional(),
  notes: z
    .string()
    .max(2000, "Notes must be 2000 characters or fewer")
    .nullable()
    .optional(),
  followUpDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Follow-up date must be YYYY-MM-DD")
    .nullable()
    .optional(),
});

export type UpdateOutreachInput = z.infer<typeof updateOutreachSchema>;
