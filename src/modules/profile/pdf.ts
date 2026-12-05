import { extractText, getDocumentProxy, inspectPages } from "unpdf";
import { ValidationError } from "@/platform/errors";

export const MAX_CV_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_EXTRACTED_CV_CHARS = 12_000;
const MIN_READABLE_CHARS = 40;

export interface PdfValidationInput {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export function validatePdfUpload({
  fileName,
  mimeType,
  bytes,
}: PdfValidationInput): void {
  const lowerName = fileName.trim().toLowerCase();
  const allowedMime =
    mimeType === "application/pdf" ||
    mimeType === "application/x-pdf" ||
    mimeType === "" ||
    mimeType === "application/octet-stream";

  if (!lowerName.endsWith(".pdf") && mimeType !== "application/pdf") {
    throw new ValidationError("Please upload a PDF file (.pdf).");
  }
  if (!allowedMime) {
    throw new ValidationError("Only PDF files are supported.");
  }
  if (bytes.byteLength === 0) {
    throw new ValidationError("Uploaded PDF file is empty.");
  }
  if (bytes.byteLength > MAX_CV_PDF_BYTES) {
    throw new ValidationError("PDF file must be 5 MB or smaller.");
  }

  const header = Buffer.from(bytes.subarray(0, 5)).toString("ascii");
  if (header !== "%PDF-") {
    throw new ValidationError(
      "Invalid PDF header. Please upload a valid text-based PDF file."
    );
  }
}

export async function extractTextFromPdfBytes(
  bytes: Uint8Array,
  deps: {
    getProxy?: typeof getDocumentProxy;
    readText?: typeof extractText;
    inspect?: typeof inspectPages;
  } = {}
): Promise<{ text: string; totalPages: number }> {
  const getProxyFn = deps.getProxy ?? getDocumentProxy;
  const readTextFn = deps.readText ?? extractText;
  const inspectFn = deps.inspect ?? inspectPages;

  let pdf;
  try {
    pdf = await getProxyFn(new Uint8Array(bytes));
  } catch {
    throw new ValidationError(
      "Could not read this PDF (it may be corrupted or password-protected). Please enter your facts manually below."
    );
  }

  try {
    const [{ totalPages, text }, pageStats] = await Promise.all([
      readTextFn(pdf, { mergePages: true }),
      inspectFn(pdf).catch(() => null),
    ]);

    const normalized = text.replace(/\s+/g, " ").trim();
    const nonSpaceLength = normalized.replace(/\s/g, "").length;

    const looksScanned =
      pageStats !== null &&
      pageStats.pages.length > 0 &&
      pageStats.pages.every(
        (p) => p.textLength < 20 && p.imageCoverage > 0.5
      );

    if (nonSpaceLength < MIN_READABLE_CHARS || looksScanned) {
      throw new ValidationError(
        "This PDF appears to be scanned or has too little readable text. Please add your background facts manually below."
      );
    }

    return {
      totalPages,
      text: normalized.slice(0, MAX_EXTRACTED_CV_CHARS),
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    throw new ValidationError(
      "Unable to extract text from this PDF. Please add your background facts manually below."
    );
  } finally {
    const maybeDestroy = (pdf as { destroy?: () => Promise<void> }).destroy;
    if (typeof maybeDestroy === "function") {
      await maybeDestroy.call(pdf).catch(() => undefined);
    }
  }
}
