import { z } from "zod";

export const EMAIL_STATUSES = [
  "imported_unverified",
  "published",
  "guessed",
  "domain_ok",
  "verified",
  "invalid",
  "company_inbox",
  "not_found",
] as const;

export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export type MxStatus = "ok" | "no_mx" | "check_failed";

export const CSV_COLUMNS = [
  "company",
  "website",
  "city",
  "sector",
  "tech_stack",
  "one_line_product",
  "why_chosen",
  "founder_name",
  "role",
  "founder_background",
  "experience",
  "education",
  "email",
  "email_status",
  "email_source",
  "source_url",
] as const;

export const emailStatusSchema = z.enum(EMAIL_STATUSES);

export interface NormalizedCsvRow {
  rowNumber: number;
  company: string;
  website: string | null;
  domain: string | null;
  city: string | null;
  sector: string | null;
  techStack: string | null;
  oneLineProduct: string | null;
  whyChosen: string | null;
  founderName: string;
  role: string | null;
  founderBackground: string | null;
  experience: string | null;
  education: string | null;
  email: string | null;
  emailStatus: EmailStatus;
  emailSource: string | null;
  sourceUrl: string | null;
}

export interface CsvValidationIssue {
  rowNumber: number;
  field: string;
  message: string;
}

export interface CsvParseResult {
  totalRows: number;
  validRows: NormalizedCsvRow[];
  errors: CsvValidationIssue[];
  duplicates: CsvValidationIssue[];
}

export interface DirectoryImportPreview extends CsvParseResult {
  newCompanies: number;
  updatedCompanies: number;
  newPeople: number;
  updatedPeople: number;
}

export interface DirectoryImportResult {
  insertedCompanies: number;
  updatedCompanies: number;
  insertedPeople: number;
  updatedPeople: number;
  upsertedEmails: number;
  errors: CsvValidationIssue[];
  duplicates: CsvValidationIssue[];
}

export interface DirectorySource {
  readonly id: string;
  parse(rawInput: string): CsvParseResult;
}

export interface DirectoryContactEmailDto {
  id: string;
  email: string;
  status: EmailStatus;
  source: string | null;
  evidenceUrl: string | null;
  mxStatus: MxStatus | null;
  checkedAt: string | null;
}

export interface AdminDirectoryPersonDto {
  id: string;
  companyId: string;
  companyName: string;
  companyDomain: string | null;
  companyCity: string | null;
  companySector: string | null;
  companyTechStack: string | null;
  name: string;
  role: string | null;
  background: string | null;
  experience: string | null;
  education: string | null;
  sourceUrl: string | null;
  emails: DirectoryContactEmailDto[];
}

export interface AdminCompanyDto {
  id: string;
  name: string;
  website: string | null;
  domain: string | null;
  city: string | null;
  sector: string | null;
  techStack: string | null;
  oneLineProduct: string | null;
  whyChosen: string | null;
  sourceUrl: string | null;
  peopleCount: number;
}
