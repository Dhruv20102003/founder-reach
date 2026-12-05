import { NextResponse } from "next/server";
import { ingestCvPdf } from "@/modules/profile";
import {
  attachWorkspaceCookie,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

export async function POST(request: Request) {
  try {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new ValidationError("Expected multipart form data with a PDF file.");
    }
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ValidationError("Please select a PDF file to upload.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const session = await getOrCreateWorkspaceSession();
    const result = await ingestCvPdf(session.workspaceId, {
      fileName: file.name,
      mimeType: file.type,
      bytes: new Uint8Array(arrayBuffer),
    });

    const response = NextResponse.json(result, { status: 200 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
