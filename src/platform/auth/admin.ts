import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { parseServerEnv } from "@/platform/config/env";

export const ADMIN_COOKIE_NAME = "founder_reach_admin";

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPassword(input: string, expected: string): boolean {
  if (!input || !expected) {
    return false;
  }
  return timingSafeEqual(sha256Digest(input), sha256Digest(expected));
}

function signAdminPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSignedAdminToken(
  secret: string,
  ttlSeconds = 60 * 60 * 12,
  nowMs = Date.now()
): string {
  const expiresAt = Math.floor(nowMs / 1000) + ttlSeconds;
  const payload = `admin:${expiresAt}`;
  const sig = signAdminPayload(payload, secret);
  return `${payload}.${sig}`;
}

export function verifySignedAdminToken(
  token: string | undefined | null,
  secret: string,
  nowMs = Date.now()
): boolean {
  if (!token || !secret) {
    return false;
  }
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) {
    return false;
  }
  const payload = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  if (!payload.startsWith("admin:") || !providedSig) {
    return false;
  }

  const expStr = payload.slice("admin:".length);
  const expSeconds = Number(expStr);
  if (!Number.isInteger(expSeconds) || expSeconds <= Math.floor(nowMs / 1000)) {
    return false;
  }

  const expectedSig = signAdminPayload(payload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    const secret = process.env.AUTH_COOKIE_SECRET;
    if (!secret || secret.length < 32) {
      return false;
    }
    return verifySignedAdminToken(token, secret);
  } catch {
    return false;
  }
}

export function getAdminAuthSecrets(): {
  cookieSecret: string;
  adminPassword: string;
  hourlyCap: number;
} {
  const env = parseServerEnv();
  return {
    cookieSecret: env.AUTH_COOKIE_SECRET,
    adminPassword: env.ADMIN_PASSWORD,
    hourlyCap: env.ADMIN_LOGIN_HOURLY_CAP,
  };
}
