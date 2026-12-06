import { z } from "zod";

export const FACT_TYPES = [
  "education",
  "company",
  "skill",
  "project",
  "interest",
  "role",
  "city",
  "sector",
] as const;

export const CV_EXTRACTABLE_FACT_TYPES = [
  "education",
  "company",
  "skill",
  "project",
  "interest",
] as const;

export type FactType = (typeof FACT_TYPES)[number];
export type CvExtractableFactType = (typeof CV_EXTRACTABLE_FACT_TYPES)[number];
export type FactSource = "cv" | "answer" | "manual";

export const factTypeSchema = z.enum(FACT_TYPES);
export const cvFactTypeSchema = z.enum(CV_EXTRACTABLE_FACT_TYPES);

export interface ProfileFactDto {
  id: string;
  profileId: string;
  type: FactType;
  value: string;
  source: FactSource;
  confirmed: boolean;
}

export interface ProfileDto {
  id: string;
  senderName: string | null;
  senderNameConfirmed: boolean;
  targetRole: string | null;
  preferredCities: string[];
  preferredSectors: string[];
  interestsSummary: string | null;
  isSample: boolean;
  facts: ProfileFactDto[];
}

export interface CvExtractionSummary {
  extractedCount: number;
  extractedSenderName: string | null;
  usedAi: boolean;
  fallbackReason?: string;
}

export const backgroundQuestionsSchema = z.object({
  senderName: z.string().trim().min(1, "Your name is required").max(120),
  senderNameConfirmed: z.boolean().optional().default(true),
  targetRole: z.string().trim().min(1, "Target role is required").max(120),
  preferredCities: z
    .array(z.string().trim().min(1).max(80))
    .min(1, "Select or enter at least one preferred city")
    .max(10),
  preferredSectors: z
    .array(z.string().trim().min(1).max(80))
    .min(1, "Select or enter at least one preferred sector")
    .max(10),
  interestsSummary: z
    .string()
    .trim()
    .max(400)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type BackgroundQuestionsInput = z.infer<typeof backgroundQuestionsSchema>;

export const updateSenderNameSchema = z.object({
  senderName: z.string().trim().min(1, "Your name is required").max(120),
  confirmed: z.boolean().optional().default(true),
});

export const createFactSchema = z.object({
  type: factTypeSchema,
  value: z.string().trim().min(1, "Fact value is required").max(300),
  confirmed: z.boolean().optional().default(true),
});

export const updateFactSchema = z.object({
  type: factTypeSchema.optional(),
  value: z.string().trim().min(1, "Fact value is required").max(300).optional(),
  confirmed: z.boolean().optional(),
});
