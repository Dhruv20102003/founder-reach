import { NextResponse } from "next/server";
import {
  getWorkspaceProfile,
  saveBackgroundQuestions,
  saveSenderName,
} from "@/modules/profile";
import {
  attachWorkspaceCookie,
  findExistingWorkspaceId,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function GET() {
  try {
    const workspaceId = await findExistingWorkspaceId();
    if (!workspaceId) {
      return NextResponse.json({ profile: null }, { status: 200 });
    }
    const profile = await getWorkspaceProfile(workspaceId);
    return NextResponse.json({ profile }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const session = await getOrCreateWorkspaceSession();
    const profile = await saveBackgroundQuestions(session.workspaceId, body);
    const response = NextResponse.json({ profile }, { status: 200 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const session = await getOrCreateWorkspaceSession();
    const profile = await saveSenderName(session.workspaceId, body);
    const response = NextResponse.json({ profile }, { status: 200 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
