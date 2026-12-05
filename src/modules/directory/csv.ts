import { z } from "zod";
import {
  CSV_COLUMNS,
  emailStatusSchema,
  type CsvParseResult,
  type CsvValidationIssue,
  type DirectorySource,
  type EmailStatus,
  type NormalizedCsvRow,
} from "./types";

function cleanOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes semicolon-separated lists (`tech_stack`, `experience`, `education`).
 * Splits on `;`, trims items, deduplicates case-insensitively, and rejoins with `; `.
 */
export function normalizeSemicolonList(value: string | null | undefined): string | null {
  if (!value) return null;
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const part of value.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(trimmed);
    }
  }

  return normalized.length > 0 ? normalized.join("; ") : null;
}

/**
 * Splits a semicolon-separated field into normalized lowercase tokens for matching.
 */
export function parseNormalizedListTokens(
  value: string | null | undefined
): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  for (const part of value.split(";")) {
    const token = part.trim().toLowerCase();
    if (token) {
      seen.add(token);
    }
  }
  return Array.from(seen);
}

export function normalizeWebsiteAndDomain(raw: string | null): {
  website: string | null;
  domain: string | null;
  error?: string;
} {
  if (!raw) {
    return { website: null, domain: null };
  }
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { website: null, domain: null, error: "Website must use http or https" };
    }
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!hostname || !hostname.includes(".")) {
      return { website: null, domain: null, error: "Website domain is invalid" };
    }
    return { website: parsed.toString().replace(/\/$/, ""), domain: hostname };
  } catch {
    return { website: null, domain: null, error: "Website URL is invalid" };
  }
}

function validateOptionalUrl(raw: string | null): {
  url: string | null;
  error?: string;
} {
  if (!raw) return { url: null };
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { url: null, error: "URL must use http or https" };
    }
    return { url: parsed.toString() };
  } catch {
    return { url: null, error: "Invalid URL" };
  }
}

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped quotes, and multiline cells.
 */
export function parseCsvMatrix(rawCsv: string): string[][] {
  const input = rawCsv.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") {
        i++;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unclosed quoted field");
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((value) => value.trim().length > 0));
}

const rawEmailSchema = z.string().email("Invalid email format");

export function parseDirectoryCsv(rawCsv: string): CsvParseResult {
  let matrix: string[][];
  try {
    matrix = parseCsvMatrix(rawCsv);
  } catch (error) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: "csv",
          message: error instanceof Error ? error.message : "Invalid CSV syntax",
        },
      ],
      duplicates: [],
    };
  }

  if (matrix.length === 0) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ rowNumber: 1, field: "csv", message: "CSV file is empty" }],
      duplicates: [],
    };
  }

  const headers = matrix[0]!.map((h) => h.trim().toLowerCase());
  const missingColumns = CSV_COLUMNS.filter((col) => !headers.includes(col));
  if (missingColumns.length > 0) {
    return {
      totalRows: Math.max(0, matrix.length - 1),
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: "header",
          message: `Missing required CSV columns: ${missingColumns.join(", ")}`,
        },
      ],
      duplicates: [],
    };
  }

  const colIndex = new Map<string, number>();
  headers.forEach((h, idx) => {
    if (!colIndex.has(h)) colIndex.set(h, idx);
  });

  const errors: CsvValidationIssue[] = [];
  const duplicates: CsvValidationIssue[] = [];
  const validRows: NormalizedCsvRow[] = [];

  const seenPeopleKeys = new Set<string>();
  const seenEmails = new Set<string>();

  for (let i = 1; i < matrix.length; i++) {
    const rowNumber = i + 1;
    const rawRow = matrix[i]!;

    const readCol = (name: (typeof CSV_COLUMNS)[number]): string | undefined => {
      const idx = colIndex.get(name);
      return idx !== undefined ? rawRow[idx] : undefined;
    };

    const company = cleanOptionalText(readCol("company"));
    const founderName = cleanOptionalText(readCol("founder_name"));
    const rawWebsite = cleanOptionalText(readCol("website"));
    const rawEmail = cleanOptionalText(readCol("email"))?.toLowerCase() ?? null;
    const rawEmailStatus = cleanOptionalText(readCol("email_status"));
    const rawSourceUrl = cleanOptionalText(readCol("source_url"));

    let rowHasError = false;

    if (!company) {
      errors.push({ rowNumber, field: "company", message: "Company name is required" });
      rowHasError = true;
    }
    if (!founderName) {
      errors.push({
        rowNumber,
        field: "founder_name",
        message: "Founder name is required",
      });
      rowHasError = true;
    }

    const { website, domain, error: websiteError } =
      normalizeWebsiteAndDomain(rawWebsite);
    if (websiteError) {
      errors.push({ rowNumber, field: "website", message: websiteError });
      rowHasError = true;
    }

    if (rawEmail) {
      const emailCheck = rawEmailSchema.safeParse(rawEmail);
      if (!emailCheck.success) {
        errors.push({
          rowNumber,
          field: "email",
          message: emailCheck.error.issues[0]?.message ?? "Invalid email format",
        });
        rowHasError = true;
      }
    }

    let emailStatus: EmailStatus = "imported_unverified";
    if (rawEmailStatus) {
      const statusCheck = emailStatusSchema.safeParse(rawEmailStatus);
      if (!statusCheck.success) {
        errors.push({
          rowNumber,
          field: "email_status",
          message: `Invalid email_status "${rawEmailStatus}"`,
        });
        rowHasError = true;
      } else {
        emailStatus = statusCheck.data;
      }
    }

    const { url: sourceUrl, error: sourceUrlError } =
      validateOptionalUrl(rawSourceUrl);
    if (sourceUrlError) {
      errors.push({ rowNumber, field: "source_url", message: sourceUrlError });
      rowHasError = true;
    }

    if (rowHasError || !company || !founderName) {
      continue;
    }

    const companyKey = domain ?? `name:${company.toLowerCase()}`;
    const personKey = `${companyKey}::${founderName.toLowerCase()}`;
    if (seenPeopleKeys.has(personKey)) {
      duplicates.push({
        rowNumber,
        field: "founder_name",
        message: `Duplicate person "${founderName}" for company "${company}" in CSV`,
      });
      continue;
    }
    seenPeopleKeys.add(personKey);

    if (rawEmail) {
      if (seenEmails.has(rawEmail)) {
        duplicates.push({
          rowNumber,
          field: "email",
          message: "Duplicate email address in CSV",
        });
        continue;
      }
      seenEmails.add(rawEmail);
    }

    validRows.push({
      rowNumber,
      company,
      website,
      domain,
      city: cleanOptionalText(readCol("city")),
      sector: cleanOptionalText(readCol("sector")),
      techStack: normalizeSemicolonList(cleanOptionalText(readCol("tech_stack"))),
      oneLineProduct: cleanOptionalText(readCol("one_line_product")),
      whyChosen: cleanOptionalText(readCol("why_chosen")),
      founderName,
      role: cleanOptionalText(readCol("role")),
      founderBackground: cleanOptionalText(readCol("founder_background")),
      experience: normalizeSemicolonList(cleanOptionalText(readCol("experience"))),
      education: normalizeSemicolonList(cleanOptionalText(readCol("education"))),
      email: rawEmail,
      emailStatus,
      emailSource: cleanOptionalText(readCol("email_source")),
      sourceUrl,
    });
  }

  return {
    totalRows: Math.max(0, matrix.length - 1),
    validRows,
    errors,
    duplicates,
  };
}

export const csvDirectorySource: DirectorySource = {
  id: "csv",
  parse: parseDirectoryCsv,
};
