import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrRegenerateDraft,
  getLatestPersonDraft,
  saveEditedDraft,
} from "@/modules/outreach";
import {
  attachWorkspaceCookie,
  findExistingWorkspaceId,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { UnauthorizedError, ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Valid personId is required");

const generateSchema = z.object({
  personId: uuidSchema,
  campaignType: z.string().trim().min(1).optional().default("startup-internship"),
});

const patchSchema = z.object({
  personId: uuidSchema,
  draftId: z.string().uuid("Valid draftId is required"),
  subject: z.string(),
  body: z.string(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const personId = searchParams.get("personId") ?? "";
    if (!uuidSchema.safeParse(personId).success) {
      throw new ValidationError("Valid personId is required");
    }

    const workspaceId = await findExistingWorkspaceId();
    if (!workspaceId) {
      return NextResponse.json({ draft: null }, { status: 200 });
    }

    const draft = await getLatestPersonDraft(workspaceId, personId);
    return NextResponse.json({ draft }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = generateSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const session = await getOrCreateWorkspaceSession();
    const draft = await createOrRegenerateDraft(
      session.workspaceId,
      parsed.data.personId,
      { campaignType: parsed.data.campaignType }
    );

    const response = NextResponse.json({ draft }, { status: 200 });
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
    const workspaceId = await findExistingWorkspaceId();
    if (!workspaceId) {
      throw new UnauthorizedError("No active workspace session.");
    }

    const raw = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const draft = await saveEditedDraft(
      workspaceId,
      parsed.data.personId,
      {
        draftId: parsed.data.draftId,
        subject: parsed.data.subject,
        body: parsed.data.body,
      }
    );
    return NextResponse.json({ draft }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
