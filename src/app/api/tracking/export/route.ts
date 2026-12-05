import { NextResponse } from "next/server";
import { exportTrackedOutreachCsv } from "@/modules/tracking";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function GET(request: Request) {
  try {
    const workspaceId = await findExistingWorkspaceId();
    const { searchParams } = new URL(request.url);
    const campaignType = searchParams.get("campaignType") ?? undefined;
    const csv = await exportTrackedOutreachCsv(workspaceId, campaignType);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="founder-reach-tracker.csv"',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
