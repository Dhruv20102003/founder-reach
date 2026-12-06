import { describe, expect, it, vi } from "vitest";
import { ConflictError } from "@/platform/errors";
import type {
  DomainVerificationResult,
  EmailVerifier,
} from "@/platform/mail/verifier";
import { pickNonEmpty, type DirectoryRepo } from "./repo";
import {
  deleteCompany,
  deletePerson,
  listDirectoryCompanyNames,
  runMxVerification,
} from "./service";

function makeMockRepo(overrides: Partial<DirectoryRepo> = {}): DirectoryRepo {
  return {
    findCompanyByDomainOrName: vi.fn(),
    findPersonByCompanyAndName: vi.fn(),
    findEmailRecord: vi.fn(),
    upsertCsvRows: vi.fn(),
    listCompanies: vi.fn(),
    listCompanyNames: vi.fn().mockResolvedValue([]),
    listPeople: vi.fn(),
    createCompany: vi.fn(),
    updateCompany: vi.fn(),
    hasCompanyHistory: vi.fn().mockResolvedValue(false),
    deleteCompany: vi.fn().mockResolvedValue(true),
    createPerson: vi.fn(),
    updatePerson: vi.fn(),
    hasPersonHistory: vi.fn().mockResolvedValue(false),
    deletePerson: vi.fn().mockResolvedValue(true),
    listEmailsForMxCheck: vi.fn().mockResolvedValue([]),
    updateEmailMxResult: vi.fn(),
    ...overrides,
  };
}

describe("directory service rules", () => {
  it("never overwrites a filled value with an empty value", () => {
    expect(pickNonEmpty("", "Bengaluru")).toBe("Bengaluru");
    expect(pickNonEmpty("   ", "Bengaluru")).toBe("Bengaluru");
    expect(pickNonEmpty(null, "Bengaluru")).toBe("Bengaluru");
    expect(pickNonEmpty("Mumbai", "Bengaluru")).toBe("Mumbai");
    expect(pickNonEmpty(null, null)).toBeNull();
  });

  it("blocks deleting a person with drafts or outreach history", async () => {
    const repo = makeMockRepo({
      hasPersonHistory: vi.fn().mockResolvedValue(true),
    });

    await expect(
      deletePerson("11111111-1111-4111-8111-111111111111", repo)
    ).rejects.toThrow(ConflictError);
    expect(repo.deletePerson).not.toHaveBeenCalled();
  });

  it("blocks deleting a company with drafts or outreach history", async () => {
    const repo = makeMockRepo({
      hasCompanyHistory: vi.fn().mockResolvedValue(true),
    });

    await expect(
      deleteCompany("11111111-1111-4111-8111-111111111111", repo)
    ).rejects.toThrow(ConflictError);
    expect(repo.deleteCompany).not.toHaveBeenCalled();
  });

  it("records DNS errors as check_failed (never invalid) and never marks MX pass as verified", async () => {
    const updates: Array<{
      id: string;
      mxStatus: string;
      nextStatus?: string;
    }> = [];

    const repo = makeMockRepo({
      listEmailsForMxCheck: vi.fn().mockResolvedValue([
        {
          id: "e1",
          email: "a@ok.example",
          status: "imported_unverified",
          mxStatus: null,
        },
        {
          id: "e2",
          email: "b@ok.example",
          status: "published",
          mxStatus: null,
        },
        {
          id: "e3",
          email: "c@nomx.example",
          status: "imported_unverified",
          mxStatus: null,
        },
        {
          id: "e4",
          email: "d@err.example",
          status: "imported_unverified",
          mxStatus: null,
        },
      ]),
      updateEmailMxResult: vi.fn(async (input) => {
        updates.push({
          id: input.id,
          mxStatus: input.mxStatus,
          nextStatus: input.nextStatus,
        });
      }),
    });

    const verifier: EmailVerifier = {
      verifyDomain: vi.fn(
        async (domain: string): Promise<DomainVerificationResult> => {
          if (domain === "ok.example") {
            return { domain, mxStatus: "ok", mxHosts: ["mx.ok.example"] };
          }
          if (domain === "nomx.example") {
            return { domain, mxStatus: "no_mx", mxHosts: [] };
          }
          return {
            domain,
            mxStatus: "check_failed",
            mxHosts: [],
            error: "SERVFAIL",
          };
        }
      ),
    };

    const summary = await runMxVerification(verifier, { onlyUnchecked: true }, repo);
    expect(summary).toEqual({
      checked: 4,
      ok: 2,
      noMx: 1,
      checkFailed: 1,
    });

    // Only calls verifyDomain once per unique domain
    expect(verifier.verifyDomain).toHaveBeenCalledTimes(3);

    expect(updates).toEqual([
      { id: "e1", mxStatus: "ok", nextStatus: "domain_ok" },
      { id: "e2", mxStatus: "ok", nextStatus: undefined },
      { id: "e3", mxStatus: "no_mx", nextStatus: undefined },
      { id: "e4", mxStatus: "check_failed", nextStatus: undefined },
    ]);
  });

  it("strips pipe taglines and deduplicates kept company names for public display", async () => {
    const repo = makeMockRepo({
      listCompanyNames: vi.fn().mockResolvedValue([
        "Cactro",
        "Cactro | India’s Fairest Technical Test | Trusted by 300+ Companies",
        "  ",
        "Zepto",
        "zepto",
        "GreyLabs AI",
      ]),
    });

    const names = await listDirectoryCompanyNames(repo);
    expect(names).toEqual(["Cactro", "Zepto", "GreyLabs AI"]);
  });
});
