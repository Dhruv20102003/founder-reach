import { NextResponse } from "next/server";
import { z } from "zod";
import { updateTrackedOutreach } from "@/modules/tracking";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { UnauthorizedError, ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Invalid outreach id");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await findExistingWorkspaceId();
    if (!workspaceId) {
      throw new UnauthorizedError("No active workspace session.");
    }

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid outreach id");
    }

    const body = await request.json().catch(() => null);
    const item = await updateTrackedOutreach(workspaceId, id, body);
    return NextResponse.json({ item }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
