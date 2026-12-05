import { NextResponse } from "next/server";
import { loadSampleProfile } from "@/modules/profile";
import {
  attachWorkspaceCookie,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function POST() {
  try {
    const session = await getOrCreateWorkspaceSession();
    const profile = await loadSampleProfile(session.workspaceId);
    const response = NextResponse.json({ profile }, { status: 200 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
