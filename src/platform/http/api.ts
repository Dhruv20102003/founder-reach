import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/platform/auth/admin";
import { ConfigError } from "@/platform/config/env";
import {
  AppError,
  RateLimitError,
  UnauthorizedError,
} from "@/platform/errors";
import { logger } from "@/platform/logging/logger";

export async function requireAdmin(): Promise<void> {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    throw new UnauthorizedError("Admin authentication required");
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      {
        status: 429,
        headers: { "Retry-After": String(error.retryAfterSeconds) },
      }
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  if (error instanceof ConfigError) {
    return NextResponse.json(
      { error: error.message, code: "CONFIG_ERROR" },
      { status: 503 }
    );
  }

  const pgCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  if (pgCode === "23503") {
    return NextResponse.json(
      {
        error:
          "Cannot delete or modify this record because dependent outreach or draft history exists.",
        code: "CONFLICT",
      },
      { status: 409 }
    );
  }

  if (pgCode === "23505") {
    return NextResponse.json(
      {
        error: "A record with that unique domain, name, or email already exists.",
        code: "CONFLICT",
      },
      { status: 409 }
    );
  }

  logger.error("Unhandled API error", {
    error: error instanceof Error ? error.message : "Unknown error",
  });

  return NextResponse.json(
    { error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
