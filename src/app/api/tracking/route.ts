import { NextResponse } from "next/server";
import { listTrackedOutreach } from "@/modules/tracking";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function GET(request: Request) {
  try {
    const workspaceId = await findExistingWorkspaceId();
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;
    const stage = searchParams.get("stage") ?? undefined;
    const search = searchParams.get("search") ?? undefined;
    const campaignType = searchParams.get("campaignType") ?? undefined;

    const data = await listTrackedOutreach(workspaceId, {
      page,
      pageSize,
      stage,
      search,
      campaignType,
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
