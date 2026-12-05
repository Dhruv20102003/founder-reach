import { describe, expect, it } from "vitest";
import { ConfigError, parseServerEnv } from "./env";

const baseEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/founder_reach",
  AUTH_COOKIE_SECRET: "12345678901234567890123456789012",
  ADMIN_PASSWORD: "admin-password-123",
  TEST_RECIPIENT_EMAIL: "tester@example.com",
};

describe("parseServerEnv", () => {
  it("parses valid configuration with sensible defaults", () => {
    const env = parseServerEnv(baseEnv);
    expect(env.AI_PROVIDER).toBe("none");
    expect(env.TEST_SEND_DAILY_GLOBAL_CAP).toBe(20);
    expect(env.TEST_SEND_PER_USER_DAILY_CAP).toBe(5);
    expect(env.AI_DAILY_USER_CAP).toBe(25);
    expect(env.ADMIN_LOGIN_HOURLY_CAP).toBe(10);
  });

  it("throws ConfigError when required secrets are missing or short", () => {
    expect(() =>
      parseServerEnv({
        ...baseEnv,
        AUTH_COOKIE_SECRET: "too-short",
      })
    ).toThrow(ConfigError);

    expect(() =>
      parseServerEnv({
        ...baseEnv,
        TEST_RECIPIENT_EMAIL: "not-an-email",
      })
    ).toThrow(ConfigError);
  });
});
