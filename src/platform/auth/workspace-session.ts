import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { getWorkspaceCookieSecret } from "@/platform/config/env";
import { getDb, type AppDatabase } from "@/platform/db";
import { workspaces } from "@/platform/db/schema";
import {
  WORKSPACE_COOKIE_NAME,
  createSignedWorkspaceToken,
  verifySignedWorkspaceToken,
} from "./workspace";

export interface WorkspaceSession {
  workspaceId: string;
  isNew: boolean;
}

export async function findExistingWorkspaceId(
  db: AppDatabase = getDb()
): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const secret = getWorkspaceCookieSecret();
  const verifiedId = verifySignedWorkspaceToken(rawToken, secret);
  if (!verifiedId) {
    return null;
  }

  const [row] = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, verifiedId))
    .limit(1);

  return row?.id ?? null;
}

export async function getOrCreateWorkspaceSession(
  db: AppDatabase = getDb()
): Promise<WorkspaceSession> {
  const existing = await findExistingWorkspaceId(db);
  if (existing) {
    return { workspaceId: existing, isNew: false };
  }

  const [created] = await db.insert(workspaces).values({}).returning({
    id: workspaces.id,
  });

  return { workspaceId: created!.id, isNew: true };
}

export function attachWorkspaceCookie(
  response: NextResponse,
  workspaceId: string
): void {
  const secret = getWorkspaceCookieSecret();
  const token = createSignedWorkspaceToken(workspaceId, secret);
  response.cookies.set(WORKSPACE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearWorkspaceCookie(response: NextResponse): void {
  response.cookies.delete(WORKSPACE_COOKIE_NAME);
}
