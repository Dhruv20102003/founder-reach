import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_COOKIE_SECRET: z
    .string()
    .min(32, "AUTH_COOKIE_SECRET must be at least 32 characters"),
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
  TEST_RECIPIENT_EMAIL: z
    .string()
    .email("TEST_RECIPIENT_EMAIL must be a valid email address"),
  GMAIL_SMTP_USER: z.string().optional().default(""),
  GMAIL_SMTP_APP_PASSWORD: z.string().optional().default(""),
  AI_PROVIDER: z.enum(["none", "openai_compatible"]).optional().default("none"),
  AI_BASE_URL: z
    .string()
    .url()
    .optional()
    .default("https://api.groq.com/openai/v1"),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default("llama-3.3-70b-versatile"),
  TEST_SEND_DAILY_GLOBAL_CAP: z.coerce.number().int().positive().default(20),
  TEST_SEND_PER_USER_DAILY_CAP: z.coerce.number().int().positive().default(5),
  AI_DAILY_USER_CAP: z.coerce.number().int().positive().default(25),
  ADMIN_LOGIN_HOURLY_CAP: z.coerce.number().int().positive().default(10),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export function parseServerEnv(
  raw: Record<string, string | undefined> = process.env
): ServerEnv {
  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new ConfigError(`Invalid environment configuration: ${issues}`);
  }
  return result.data;
}

export function getDatabaseUrl(
  raw: Record<string, string | undefined> = process.env
): string {
  const url = raw.DATABASE_URL?.trim();
  if (!url) {
    throw new ConfigError("DATABASE_URL is not configured");
  }
  return url;
}
