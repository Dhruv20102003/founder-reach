import { NextResponse } from "next/server";
import { z } from "zod";
import {
  importDirectoryCsv,
  previewDirectoryCsv,
} from "@/modules/directory";
import { ValidationError } from "@/platform/errors";
import { handleApiError, requireAdmin } from "@/platform/http/api";

const MAX_CSV_BYTES = 2 * 1024 * 1024;

const importPayloadSchema = z.object({
  mode: z.enum(["preview", "commit"]),
  csvText: z.string().min(1, "CSV content is required"),
});

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const body = await request.json().catch(() => null);
    const parsed = importPayloadSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    if (Buffer.byteLength(parsed.data.csvText, "utf8") > MAX_CSV_BYTES) {
      throw new ValidationError("CSV exceeds the 2 MB upload limit.");
    }

    if (parsed.data.mode === "preview") {
      const preview = await previewDirectoryCsv(parsed.data.csvText);
      return NextResponse.json({ preview }, { status: 200 });
    }

    const result = await importDirectoryCsv(parsed.data.csvText);
    return NextResponse.json({ result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
