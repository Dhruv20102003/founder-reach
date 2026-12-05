import { NextResponse } from "next/server";
import { z } from "zod";
import { deletePerson, updatePerson } from "@/modules/directory";
import { ValidationError } from "@/platform/errors";
import { handleApiError, requireAdmin } from "@/platform/http/api";

const uuidSchema = z.string().uuid("Invalid person id");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ValidationError("Invalid person id");
    }
    const body = await request.json().catch(() => null);
    const updated = await updatePerson(id, body);
    return NextResponse.json({ person: updated }, { status: 200 });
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
      throw new ValidationError("Invalid person id");
    }
    await deletePerson(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
