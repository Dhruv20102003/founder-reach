import { and, count, eq, gte } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/platform/db";
import { usageEvents } from "@/platform/db/schema";
import { hashClientKey } from "./workspace";

export type UsageAction = "test_send" | "ai_call" | "admin_login";

export interface RateLimitPolicy {
  action: UsageAction;
  clientKey: string;
  windowMs: number;
  maxPerClient: number;
  maxGlobal?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: "client_limit" | "global_limit";
  remainingClient: number;
  remainingGlobal?: number;
}

export interface UsageStore {
  countClientUsage(
    action: UsageAction,
    hashedClientKey: string,
    since: Date
  ): Promise<number>;
  countGlobalUsage(action: UsageAction, since: Date): Promise<number>;
  recordUsage(action: UsageAction, hashedClientKey: string): Promise<void>;
}

export function createDbUsageStore(db: AppDatabase = getDb()): UsageStore {
  return {
    async countClientUsage(action, hashedClientKey, since) {
      const [row] = await db
        .select({ total: count() })
        .from(usageEvents)
        .where(
          and(
            eq(usageEvents.action, action),
            eq(usageEvents.hashedClientKey, hashedClientKey),
            gte(usageEvents.createdAt, since)
          )
        );
      return Number(row?.total ?? 0);
    },
    async countGlobalUsage(action, since) {
      const [row] = await db
        .select({ total: count() })
        .from(usageEvents)
        .where(
          and(eq(usageEvents.action, action), gte(usageEvents.createdAt, since))
        );
      return Number(row?.total ?? 0);
    },
    async recordUsage(action, hashedClientKey) {
      await db.insert(usageEvents).values({ action, hashedClientKey });
    },
  };
}

export async function consumeUsageQuota(
  policy: RateLimitPolicy,
  secret: string,
  store: UsageStore = createDbUsageStore(),
  now = new Date()
): Promise<RateLimitResult> {
  const hashedKey = hashClientKey(policy.clientKey, secret);
  const since = new Date(now.getTime() - policy.windowMs);

  const clientUsed = await store.countClientUsage(
    policy.action,
    hashedKey,
    since
  );
  if (clientUsed >= policy.maxPerClient) {
    return {
      allowed: false,
      reason: "client_limit",
      remainingClient: 0,
    };
  }

  let globalUsed = 0;
  if (policy.maxGlobal !== undefined) {
    globalUsed = await store.countGlobalUsage(policy.action, since);
    if (globalUsed >= policy.maxGlobal) {
      return {
        allowed: false,
        reason: "global_limit",
        remainingClient: Math.max(0, policy.maxPerClient - clientUsed),
        remainingGlobal: 0,
      };
    }
  }

  await store.recordUsage(policy.action, hashedKey);

  return {
    allowed: true,
    remainingClient: Math.max(0, policy.maxPerClient - clientUsed - 1),
    ...(policy.maxGlobal !== undefined
      ? { remainingGlobal: Math.max(0, policy.maxGlobal - globalUsed - 1) }
      : {}),
  };
}

export function extractClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown-client";
}
