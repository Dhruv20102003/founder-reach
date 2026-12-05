import { NextResponse } from "next/server";
import { listRankedMatches } from "@/modules/matching";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";
import { handleApiError } from "@/platform/http/api";

export async function GET(request: Request) {
  try {
    const workspaceId = await findExistingWorkspaceId();
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;
    const search = searchParams.get("search") ?? undefined;
    const city = searchParams.get("city") ?? undefined;
    const sector = searchParams.get("sector") ?? undefined;

    const result = await listRankedMatches(workspaceId, {
      page,
      pageSize,
      search,
      city,
      sector,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
