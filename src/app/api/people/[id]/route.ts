import { NextResponse } from "next/server";
import { z } from "zod";
import { getFounderProfileDetail } from "@/modules/matching";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Invalid person id");

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid person id");
    }
    const workspaceId = await findExistingWorkspaceId();
    const detail = await getFounderProfileDetail(workspaceId, id);
    return NextResponse.json({ person: detail }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
