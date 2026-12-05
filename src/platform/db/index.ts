import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getDatabaseUrl } from "@/platform/config/env";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;

declare global {
  var __founderReachPool: Pool | undefined;
  var __founderReachDb: AppDatabase | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__founderReachPool) {
    const connectionString = getDatabaseUrl();
    globalThis.__founderReachPool = new Pool({
      connectionString,
      max: 5,
    });
  }
  return globalThis.__founderReachPool;
}

export function getDb(): AppDatabase {
  if (!globalThis.__founderReachDb) {
    globalThis.__founderReachDb = drizzle(getPool(), { schema });
  }
  return globalThis.__founderReachDb;
}

export async function checkDatabaseHealth(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error";
    return { ok: false, error: message };
  }
}

export { schema };
