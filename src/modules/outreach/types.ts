import { z } from "zod";
import type { StoredDraftFactRef } from "./schema";

export type DraftGenerator = "ai" | "template" | "manual";

export interface DraftDto {
  id: string;
  personId: string;
  campaignType: string;
  subject: string;
  body: string;
  factsUsed: StoredDraftFactRef[];
  generator: DraftGenerator;
  edited: boolean;
  wordCount: number;
  lowOverlap: boolean;
  notice?: string;
  updatedAt: string;
}

export interface TestSendResultDto {
  sent: true;
  isTest: true;
  messageId: string;
  sentAt: string;
  currentStage: string;
}

export const updateDraftSchema = z.object({
  draftId: z.string().uuid("Valid draftId is required"),
  subject: z
    .string()
    .trim()
    .min(1, "Subject is required")
    .max(200, "Subject must be 200 characters or fewer")
    .refine((v) => !/[\r\n]/.test(v), "Subject cannot contain newlines"),
  body: z
    .string()
    .trim()
    .min(20, "Email body is too short")
    .max(3000, "Email body is too long"),
});

export const testSendSchema = z
  .object({
    draftId: z.string().uuid().optional(),
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required")
      .max(200, "Subject must be 200 characters or fewer")
      .refine((v) => !/[\r\n]/.test(v), "Subject cannot contain newlines"),
    body: z
      .string()
      .trim()
      .min(20, "Email body is too short")
      .max(3000, "Email body is too long"),
    campaignType: z.string().trim().min(1).optional().default("startup-internship"),
  })
  .strict();
