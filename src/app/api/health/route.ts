import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/platform/health";
import { logger } from "@/platform/logging/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbHealth = await checkDatabaseHealth();

  if (!dbHealth.ok) {
    logger.warn("Health check database failure", { error: dbHealth.error });
    return NextResponse.json(
      {
        ok: false,
        service: "founder-reach",
        db: "error",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      service: "founder-reach",
      db: "ok",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
