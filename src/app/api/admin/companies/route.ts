import { NextResponse } from "next/server";
import {
  createCompany,
  listCompaniesPaginated,
} from "@/modules/directory";
import { handleApiError, requireAdmin } from "@/platform/http/api";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;
    const search = searchParams.get("search") ?? undefined;

    const data = await listCompaniesPaginated({ page, pageSize, search });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json().catch(() => null);
    const created = await createCompany(body);
    return NextResponse.json({ company: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
