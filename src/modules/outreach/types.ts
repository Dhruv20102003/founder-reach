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
  tooFewFacts?: boolean;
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

const BRACKET_PLACEHOLDER_RE =
  /\[(?!TEST\])(?:your\s+name|my\s+name|full\s+name|sender\s+name|name|founder\s+name|company(?:\s+name)?|role|date|insert[^\]]*|placeholder[^\]]*)\]/gi;
const MUSTACHE_PLACEHOLDER_RE = /\{\{[^}]{1,60}\}\}/g;
const ANGLE_PLACEHOLDER_RE = /<(?:your\s+name|my\s+name|full\s+name|name)>/gi;

export function findDraftPlaceholders(text: string): string[] {
  const found = new Set<string>();
  for (const re of [
    BRACKET_PLACEHOLDER_RE,
    MUSTACHE_PLACEHOLDER_RE,
    ANGLE_PLACEHOLDER_RE,
  ]) {
    re.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      found.add(match[0]);
    }
  }
  return Array.from(found);
}

function noPlaceholders(value: string): boolean {
  return findDraftPlaceholders(value).length === 0;
}

export const updateDraftSchema = z.object({
  draftId: z.string().uuid("Valid draftId is required"),
  subject: z
    .string()
    .trim()
    .min(1, "Subject is required")
    .max(200, "Subject must be 200 characters or fewer")
    .refine((v) => !/[\r\n]/.test(v), "Subject cannot contain newlines")
    .refine(
      noPlaceholders,
      "Remove placeholders like [Your Name] from the subject before saving."
    ),
  body: z
    .string()
    .trim()
    .min(20, "Email body is too short")
    .max(3000, "Email body is too long")
    .refine(
      noPlaceholders,
      "Remove placeholders like [Your Name] from the email body before saving."
    ),
});

export const testSendSchema = z
  .object({
    draftId: z.string().uuid().optional(),
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required")
      .max(200, "Subject must be 200 characters or fewer")
      .refine((v) => !/[\r\n]/.test(v), "Subject cannot contain newlines")
      .refine(
        noPlaceholders,
        "Remove placeholders like [Your Name] from the subject before sending."
      ),
    body: z
      .string()
      .trim()
      .min(20, "Email body is too short")
      .max(3000, "Email body is too long")
      .refine(
        noPlaceholders,
        "Remove placeholders like [Your Name] from the email body before sending."
      ),
    campaignType: z.string().trim().min(1).optional().default("startup-internship"),
  })
  .strict();
