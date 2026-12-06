import { z } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "@/platform/errors";
import type { EmailVerifier } from "@/platform/mail/verifier";
import {
  csvDirectorySource,
  normalizeSemicolonList,
  normalizeWebsiteAndDomain,
} from "./csv";
import { createDirectoryRepo, type DirectoryRepo } from "./repo";
import {
  emailStatusSchema,
  type AdminCompanyDto,
  type AdminDirectoryPersonDto,
  type DirectoryImportPreview,
  type DirectoryImportResult,
  type EmailStatus,
} from "./types";

const companyInputSchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(200),
  website: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  sector: z.string().trim().optional().nullable(),
  techStack: z.string().trim().optional().nullable(),
  oneLineProduct: z.string().trim().optional().nullable(),
  whyChosen: z.string().trim().optional().nullable(),
  sourceUrl: z.string().trim().optional().nullable(),
});

const personInputSchema = z.object({
  companyId: z.string().uuid("Valid companyId is required"),
  name: z.string().trim().min(1, "Founder name is required").max(200),
  role: z.string().trim().optional().nullable(),
  background: z.string().trim().optional().nullable(),
  experience: z.string().trim().optional().nullable(),
  education: z.string().trim().optional().nullable(),
  sourceUrl: z.string().trim().optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  emailStatus: emailStatusSchema.optional().default("imported_unverified"),
  emailSource: z.string().trim().optional().nullable(),
});

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function validateUrlField(value: string | null | undefined): string | null {
  const clean = cleanText(value);
  if (!clean) return null;
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new ValidationError(`Invalid URL: ${clean}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ValidationError("Source URL must use http or https");
  }
  return parsed.toString();
}

export async function previewDirectoryCsv(
  rawCsv: string,
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<DirectoryImportPreview> {
  const parsed = csvDirectorySource.parse(rawCsv);
  let newCompanies = 0;
  let updatedCompanies = 0;
  let newPeople = 0;
  let updatedPeople = 0;

  const seenCompanies = new Set<string>();

  for (const row of parsed.validRows) {
    const companyKey = row.domain ?? `name:${row.company.toLowerCase()}`;
    const existingCompany = await repo.findCompanyByDomainOrName(
      row.domain,
      row.company
    );

    if (!seenCompanies.has(companyKey)) {
      seenCompanies.add(companyKey);
      if (existingCompany) {
        updatedCompanies++;
      } else {
        newCompanies++;
      }
    }

    if (!existingCompany) {
      newPeople++;
    } else {
      const existingPerson = await repo.findPersonByCompanyAndName(
        existingCompany.id,
        row.founderName
      );
      if (existingPerson) {
        updatedPeople++;
      } else {
        newPeople++;
      }
    }
  }

  return {
    ...parsed,
    newCompanies,
    updatedCompanies,
    newPeople,
    updatedPeople,
  };
}

export async function importDirectoryCsv(
  rawCsv: string,
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<DirectoryImportResult> {
  const parsed = csvDirectorySource.parse(rawCsv);
  if (parsed.errors.length > 0) {
    throw new ValidationError(
      `CSV has ${parsed.errors.length} validation error(s); fix them before importing.`
    );
  }
  const counts = await repo.upsertCsvRows(parsed.validRows);
  return {
    ...counts,
    errors: parsed.errors,
    duplicates: parsed.duplicates,
  };
}

export async function listCompaniesPaginated(
  params: { page?: number; pageSize?: number; search?: string },
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<{
  items: AdminCompanyDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const { items, total } = await repo.listCompanies({
    page,
    pageSize,
    search: cleanText(params.search) ?? undefined,
  });
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listPeopleAdminPaginated(
  params: {
    page?: number;
    pageSize?: number;
    search?: string;
    city?: string;
    sector?: string;
  },
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<{
  items: AdminDirectoryPersonDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const { items, total } = await repo.listPeople({
    page,
    pageSize,
    search: cleanText(params.search) ?? undefined,
    city: cleanText(params.city) ?? undefined,
    sector: cleanText(params.sector) ?? undefined,
  });
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

function normalizeCompanyPayload(raw: unknown) {
  const parsed = companyInputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  const data = parsed.data;
  const { website, domain, error } = normalizeWebsiteAndDomain(
    cleanText(data.website)
  );
  if (error) {
    throw new ValidationError(error);
  }
  return {
    name: data.name,
    website,
    domain,
    city: cleanText(data.city),
    sector: cleanText(data.sector),
    techStack: normalizeSemicolonList(cleanText(data.techStack)),
    oneLineProduct: cleanText(data.oneLineProduct),
    whyChosen: cleanText(data.whyChosen),
    sourceUrl: validateUrlField(data.sourceUrl),
  };
}

export async function createCompany(
  raw: unknown,
  repo: DirectoryRepo = createDirectoryRepo()
) {
  const payload = normalizeCompanyPayload(raw);
  return repo.createCompany(payload);
}

export async function updateCompany(
  id: string,
  raw: unknown,
  repo: DirectoryRepo = createDirectoryRepo()
) {
  const payload = normalizeCompanyPayload(raw);
  const updated = await repo.updateCompany(id, payload);
  if (!updated) {
    throw new NotFoundError("Company not found");
  }
  return updated;
}

export async function deleteCompany(
  companyId: string,
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<void> {
  const hasHistory = await repo.hasCompanyHistory(companyId);
  if (hasHistory) {
    throw new ConflictError(
      "Cannot delete this company because drafts or outreach history exist for its people."
    );
  }
  const deleted = await repo.deleteCompany(companyId);
  if (!deleted) {
    throw new NotFoundError("Company not found");
  }
}

function normalizePersonPayload(raw: unknown) {
  const parsed = personInputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }
  const data = parsed.data;
  const emailValue = cleanText(data.email)?.toLowerCase() ?? null;
  return {
    companyId: data.companyId,
    name: data.name,
    role: cleanText(data.role),
    background: cleanText(data.background),
    experience: normalizeSemicolonList(cleanText(data.experience)),
    education: normalizeSemicolonList(cleanText(data.education)),
    sourceUrl: validateUrlField(data.sourceUrl),
    email: emailValue
      ? {
          email: emailValue,
          status: data.emailStatus,
          source: cleanText(data.emailSource) ?? "admin",
        }
      : null,
  };
}

export async function createPerson(
  raw: unknown,
  repo: DirectoryRepo = createDirectoryRepo()
) {
  const payload = normalizePersonPayload(raw);
  return repo.createPerson(payload);
}

export async function updatePerson(
  id: string,
  raw: unknown,
  repo: DirectoryRepo = createDirectoryRepo()
) {
  const payload = normalizePersonPayload(raw);
  const updated = await repo.updatePerson(id, payload);
  if (!updated) {
    throw new NotFoundError("Person not found");
  }
  return updated;
}

export async function deletePerson(
  personId: string,
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<void> {
  const hasHistory = await repo.hasPersonHistory(personId);
  if (hasHistory) {
    throw new ConflictError(
      "Cannot delete this person because drafts or outreach history exist."
    );
  }
  const deleted = await repo.deletePerson(personId);
  if (!deleted) {
    throw new NotFoundError("Person not found");
  }
}

const MX_UPDATABLE_STATUSES = new Set<EmailStatus>([
  "imported_unverified",
  "guessed",
]);

export async function runMxVerification(
  verifier: EmailVerifier,
  options: { onlyUnchecked?: boolean } = {},
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<{
  checked: number;
  ok: number;
  noMx: number;
  checkFailed: number;
}> {
  const records = await repo.listEmailsForMxCheck(options.onlyUnchecked ?? true);
  const domainCache = new Map<
    string,
    Awaited<ReturnType<EmailVerifier["verifyDomain"]>>
  >();

  let ok = 0;
  let noMx = 0;
  let checkFailed = 0;

  for (const record of records) {
    const atIdx = record.email.indexOf("@");
    const domain = atIdx >= 0 ? record.email.slice(atIdx + 1).toLowerCase() : "";

    let result = domainCache.get(domain);
    if (!result) {
      result = await verifier.verifyDomain(domain);
      domainCache.set(domain, result);
    }

    const now = new Date();
    let nextStatus: EmailStatus | undefined;

    if (result.mxStatus === "ok") {
      ok++;
      // Passing MX check is NEVER "verified"; only promote unverified/guessed to domain_ok.
      if (MX_UPDATABLE_STATUSES.has(record.status)) {
        nextStatus = "domain_ok";
      }
    } else if (result.mxStatus === "no_mx") {
      noMx++;
    } else {
      // DNS errors are recorded as check_failed, NEVER invalid.
      checkFailed++;
    }

    await repo.updateEmailMxResult({
      id: record.id,
      mxStatus: result.mxStatus,
      nextStatus,
      checkedAt: now,
    });
  }

  return {
    checked: records.length,
    ok,
    noMx,
    checkFailed,
  };
}

/**
 * Returns plain company names from the kept startup directory for public display,
 * stripping scraped page-title taglines (" | ...") and deduplicating case-insensitively.
 */
export async function listDirectoryCompanyNames(
  repo: DirectoryRepo = createDirectoryRepo()
): Promise<string[]> {
  const rawNames = await repo.listCompanyNames();
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of rawNames) {
    const base = raw.split(" | ")[0]?.replace(/\s+/g, " ").trim() ?? "";
    if (!base) continue;
    const key = base.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(base);
  }

  return cleaned;
}
