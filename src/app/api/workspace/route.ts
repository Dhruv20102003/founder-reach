import { NextResponse } from "next/server";
import { deleteWorkspaceData } from "@/modules/profile";
import {
  clearWorkspaceCookie,
  findExistingWorkspaceId,
} from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function DELETE() {
  try {
    const workspaceId = await findExistingWorkspaceId();
    if (workspaceId) {
      await deleteWorkspaceData(workspaceId);
    }
    const response = NextResponse.json({ deleted: true }, { status: 200 });
    clearWorkspaceCookie(response);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
