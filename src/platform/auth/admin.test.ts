import { describe, expect, it } from "vitest";
import {
  createSignedAdminToken,
  verifyAdminPassword,
  verifySignedAdminToken,
} from "./admin";
import { consumeUsageQuota, type UsageAction, type UsageStore } from "./rate-limit";

const SECRET = "admin-test-cookie-secret-32-chars-minimum";

function createInMemoryUsageStore(): UsageStore {
  const events: Array<{ action: UsageAction; key: string; at: Date }> = [];
  return {
    async countClientUsage(action, hashedClientKey, since) {
      return events.filter(
        (e) =>
          e.action === action &&
          e.key === hashedClientKey &&
          e.at >= since
      ).length;
    },
    async countGlobalUsage(action, since) {
      return events.filter((e) => e.action === action && e.at >= since).length;
    },
    async recordUsage(action, hashedClientKey) {
      events.push({ action, key: hashedClientKey, at: new Date() });
    },
  };
}

describe("admin auth & usage_events rate limiting", () => {
  it("verifies admin password safely", () => {
    expect(verifyAdminPassword("correct-horse", "correct-horse")).toBe(true);
    expect(verifyAdminPassword("wrong-horse", "correct-horse")).toBe(false);
    expect(verifyAdminPassword("", "correct-horse")).toBe(false);
  });

  it("validates signed admin tokens and rejects expired or tampered tokens", () => {
    const now = 1_700_000_000_000;
    const token = createSignedAdminToken(SECRET, 60, now);

    expect(verifySignedAdminToken(token, SECRET, now + 30_000)).toBe(true);
    expect(verifySignedAdminToken(token, SECRET, now + 61_000)).toBe(false);
    expect(verifySignedAdminToken(`${token}x`, SECRET, now + 10_000)).toBe(
      false
    );
  });

  it("enforces per-client limits on admin_login via usage_events store", async () => {
    const store = createInMemoryUsageStore();

    for (let i = 0; i < 3; i++) {
      const res = await consumeUsageQuota(
        {
          action: "admin_login",
          clientKey: "203.0.113.5",
          windowMs: 3600_000,
          maxPerClient: 3,
        },
        SECRET,
        store
      );
      expect(res.allowed).toBe(true);
    }

    const blocked = await consumeUsageQuota(
      {
        action: "admin_login",
        clientKey: "203.0.113.5",
        windowMs: 3600_000,
        maxPerClient: 3,
      },
      SECRET,
      store
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("client_limit");
  });

  it("enforces global daily cap across different clients", async () => {
    const store = createInMemoryUsageStore();

    const first = await consumeUsageQuota(
      {
        action: "test_send",
        clientKey: "ws-1",
        windowMs: 86_400_000,
        maxPerClient: 5,
        maxGlobal: 2,
      },
      SECRET,
      store
    );
    const second = await consumeUsageQuota(
      {
        action: "test_send",
        clientKey: "ws-2",
        windowMs: 86_400_000,
        maxPerClient: 5,
        maxGlobal: 2,
      },
      SECRET,
      store
    );
    const third = await consumeUsageQuota(
      {
        action: "test_send",
        clientKey: "ws-3",
        windowMs: 86_400_000,
        maxPerClient: 5,
        maxGlobal: 2,
      },
      SECRET,
      store
    );

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.reason).toBe("global_limit");
  });
});
