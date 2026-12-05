import { NextResponse } from "next/server";
import { z } from "zod";
import { editProfileFact, removeProfileFact } from "@/modules/profile";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { UnauthorizedError, ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Invalid fact id");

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
      throw new ValidationError("Invalid fact id");
    }
    const body = await request.json().catch(() => null);
    const fact = await editProfileFact(workspaceId, id, body);
    return NextResponse.json({ fact }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const workspaceId = await findExistingWorkspaceId();
    if (!workspaceId) {
      throw new UnauthorizedError("No active workspace session.");
    }
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid fact id");
    }
    await removeProfileFact(workspaceId, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
