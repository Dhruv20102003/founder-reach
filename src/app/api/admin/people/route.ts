import { NextResponse } from "next/server";
import {
  createPerson,
  listPeopleAdminPaginated,
} from "@/modules/directory";
import { handleApiError, requireAdmin } from "@/platform/http/api";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;
    const search = searchParams.get("search") ?? undefined;
    const city = searchParams.get("city") ?? undefined;
    const sector = searchParams.get("sector") ?? undefined;

    const data = await listPeopleAdminPaginated({
      page,
      pageSize,
      search,
      city,
      sector,
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json().catch(() => null);
    const created = await createPerson(body);
    return NextResponse.json({ person: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
