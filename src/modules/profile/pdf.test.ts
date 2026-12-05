import { describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/platform/errors";
import {
  extractTextFromPdfBytes,
  MAX_CV_PDF_BYTES,
  validatePdfUpload,
} from "./pdf";

describe("PDF upload validation", () => {
  it("rejects non-PDF files, oversized files, and invalid magic bytes", () => {
    expect(() =>
      validatePdfUpload({
        fileName: "resume.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
      })
    ).toThrow(ValidationError);

    expect(() =>
      validatePdfUpload({
        fileName: "empty.pdf",
        mimeType: "application/pdf",
        bytes: new Uint8Array(0),
      })
    ).toThrow(ValidationError);

    expect(() =>
      validatePdfUpload({
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        bytes: new Uint8Array(MAX_CV_PDF_BYTES + 1),
      })
    ).toThrow(ValidationError);

    expect(() =>
      validatePdfUpload({
        fileName: "fake.pdf",
        mimeType: "application/pdf",
        bytes: new TextEncoder().encode("NOT-A-PDF"),
      })
    ).toThrow(ValidationError);
  });

  it("rejects scanned or low-text PDFs with manual-entry guidance", async () => {
    const destroy = vi.fn().mockResolvedValue(undefined);
    const bytes = new TextEncoder().encode("%PDF-1.4\n...");

    await expect(
      extractTextFromPdfBytes(bytes, {
        getProxy: vi.fn().mockResolvedValue({ destroy } as never),
        readText: vi
          .fn()
          .mockResolvedValue({ totalPages: 1, text: "   short   " }),
        inspect: vi.fn().mockResolvedValue({
          totalPages: 1,
          pages: [
            {
              textLength: 5,
              invisibleTextLength: 0,
              imageCount: 1,
              imageCoverage: 0.95,
            },
          ],
        }),
      })
    ).rejects.toThrow(/scanned/i);

    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("extracts normalized text from readable PDFs", async () => {
    const destroy = vi.fn().mockResolvedValue(undefined);
    const bytes = new TextEncoder().encode("%PDF-1.4\n...");

    const result = await extractTextFromPdfBytes(bytes, {
      getProxy: vi.fn().mockResolvedValue({ destroy } as never),
      readText: vi.fn().mockResolvedValue({
        totalPages: 1,
        text: "Aarav   Student   IIT Bombay   TypeScript   PostgreSQL   Built   distributed   API",
      }),
      inspect: vi.fn().mockResolvedValue({
        totalPages: 1,
        pages: [
          {
            textLength: 75,
            invisibleTextLength: 0,
            imageCount: 0,
            imageCoverage: 0,
          },
        ],
      }),
    });

    expect(result.totalPages).toBe(1);
    expect(result.text).toContain("IIT Bombay");
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
