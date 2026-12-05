import { NextResponse } from "next/server";
import { z } from "zod";
import { sendTestEmailForPerson } from "@/modules/outreach";
import {
  attachWorkspaceCookie,
  getOrCreateWorkspaceSession,
} from "@/platform/auth/workspace-session";
import { ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const requestSchema = z
  .object({
    personId: z.string().uuid("Valid personId is required"),
    draftId: z.string().uuid().optional(),
    subject: z.string(),
    body: z.string(),
    campaignType: z.string().trim().min(1).optional().default("startup-internship"),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    // Strict schema rejects any client-supplied to/recipient/cc/bcc fields.
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const session = await getOrCreateWorkspaceSession();
    const result = await sendTestEmailForPerson(
      session.workspaceId,
      parsed.data.personId,
      {
        draftId: parsed.data.draftId,
        subject: parsed.data.subject,
        body: parsed.data.body,
        campaignType: parsed.data.campaignType,
      }
    );

    const response = NextResponse.json({ result }, { status: 200 });
    if (session.isNew) {
      attachWorkspaceCookie(response, session.workspaceId);
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
