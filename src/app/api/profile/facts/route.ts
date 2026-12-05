import { NextResponse } from "next/server";
import {
  addManualFact,
  confirmAllWorkspaceFacts,
} from "@/modules/profile";
import {
  attachWorkspaceCookie,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | Record<string, unknown>
      | null;
    const session = await getOrCreateWorkspaceSession();

    if (body && body.action === "confirm_all") {
      const confirmedCount = await confirmAllWorkspaceFacts(
        session.workspaceId
      );
      const response = NextResponse.json({ confirmedCount }, { status: 200 });
      if (session.isNew) {
        attachWorkspaceCookie(response, session.workspaceId);
      }
      return response;
    }

    const fact = await addManualFact(session.workspaceId, body);
    const response = NextResponse.json({ fact }, { status: 201 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
