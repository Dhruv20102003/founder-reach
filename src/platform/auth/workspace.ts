import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const WORKSPACE_COOKIE_NAME = "founder_reach_ws";

const uuidSchema = z.string().uuid();

function signWorkspaceId(workspaceId: string, secret: string): string {
  return createHmac("sha256", secret).update(workspaceId).digest("base64url");
}

export function createSignedWorkspaceToken(
  workspaceId: string,
  secret: string
): string {
  const validId = uuidSchema.parse(workspaceId);
  const sig = signWorkspaceId(validId, secret);
  return `${validId}.${sig}`;
}

export function verifySignedWorkspaceToken(
  token: string | undefined | null,
  secret: string
): string | null {
  if (!token || !secret) {
    return null;
  }
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) {
    return null;
  }
  const workspaceId = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  if (!uuidSchema.safeParse(workspaceId).success || !providedSig) {
    return null;
  }

  const expectedSig = signWorkspaceId(workspaceId, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }
  return workspaceId;
}

export function hashClientKey(rawKey: string, secret: string): string {
  return createHmac("sha256", secret).update(rawKey).digest("hex");
}
