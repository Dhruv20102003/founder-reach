import type { OutreachItemDto } from "./types";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Prevents spreadsheet formula injection (CSV/DDE attacks) by prefixing a
 * single quote when a trimmed or untrimmed cell begins with =, +, -, @, tab, or CR.
 */
export function escapeCsvCell(value: string | null | undefined): string {
  const raw = value ?? "";
  const neutralized =
    FORMULA_PREFIX.test(raw) || FORMULA_PREFIX.test(raw.trimStart())
      ? `'${raw}`
      : raw;

  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

const EXPORT_HEADERS = [
  "person_name",
  "role",
  "company",
  "city",
  "sector",
  "masked_email",
  "email_status",
  "stage",
  "follow_up_date",
  "notes",
  "updated_at",
] as const;

export function buildTrackerCsvExport(items: OutreachItemDto[]): string {
  const lines: string[] = [EXPORT_HEADERS.join(",")];

  for (const item of items) {
    const row = [
      escapeCsvCell(item.personName),
      escapeCsvCell(item.personRole ?? ""),
      escapeCsvCell(item.companyName),
      escapeCsvCell(item.companyCity ?? ""),
      escapeCsvCell(item.companySector ?? ""),
      escapeCsvCell(item.maskedEmail ?? ""),
      escapeCsvCell(item.emailStatus ?? ""),
      escapeCsvCell(item.currentStage),
      escapeCsvCell(item.followUpDate ?? ""),
      escapeCsvCell(item.notes ?? ""),
      escapeCsvCell(item.updatedAt),
    ];
    lines.push(row.join(","));
  }

  return `${lines.join("\n")}\n`;
}
