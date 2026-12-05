import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteCompany, updateCompany } from "@/modules/directory";
import { ValidationError } from "@/platform/errors";
import { handleApiError, requireAdmin } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Invalid company id");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid company id");
    }
    const body = await request.json().catch(() => null);
    const updated = await updateCompany(id, body);
    return NextResponse.json({ company: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid company id");
    }
    await deleteCompany(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
