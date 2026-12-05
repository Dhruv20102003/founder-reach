import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  normalizeSemicolonList,
  normalizeWebsiteAndDomain,
  parseDirectoryCsv,
  parseNormalizedListTokens,
} from "./csv";

const HEADER =
  "company,website,city,sector,tech_stack,one_line_product,why_chosen,founder_name,role,founder_background,experience,education,email,email_status,email_source,source_url";

function makeRow(fields: Partial<Record<string, string>>): string {
  const cols = HEADER.split(",");
  return cols.map((c) => fields[c] ?? "").join(",");
}

describe("directory CSV parsing & normalization", () => {
  it("parses sample-directory.csv with tech_stack and nullable website", () => {
    const samplePath = path.resolve(
      process.cwd(),
      "data/sample-directory.csv"
    );
    const raw = fs.readFileSync(samplePath, "utf8");
    const result = parseDirectoryCsv(raw);

    expect(result.errors).toEqual([]);
    expect(result.duplicates).toEqual([]);
    expect(result.totalRows).toBe(4);
    expect(result.validRows).toHaveLength(4);

    expect(result.validRows[0]?.domain).toBe("sample-fintech.example");
    expect(result.validRows[0]?.techStack).toBe(
      "TypeScript; PostgreSQL; Next.js"
    );
    expect(result.validRows[3]?.company).toBe("Test EduWorks");
    expect(result.validRows[3]?.domain).toBeNull();
  });

  it("normalizes semicolon lists and deduplicates case-insensitively", () => {
    const formatted = normalizeSemicolonList(
      " TypeScript ; ; React ; typescript ; Next.js ; "
    );
    expect(formatted).toBe("TypeScript; React; Next.js");
    expect(parseNormalizedListTokens(formatted)).toEqual([
      "typescript",
      "react",
      "next.js",
    ]);
    expect(normalizeSemicolonList(" ; ; ")).toBeNull();
  });

  it("normalizes website URLs and strips www", () => {
    expect(normalizeWebsiteAndDomain("https://www.Acme.in/about")).toEqual({
      website: "https://www.acme.in/about",
      domain: "acme.in",
    });
    expect(normalizeWebsiteAndDomain("fintech.example")).toEqual({
      website: "https://fintech.example",
      domain: "fintech.example",
    });
    expect(normalizeWebsiteAndDomain("not-a-domain").error).toBeDefined();
  });

  it("reports row-level validation errors for invalid rows", () => {
    const csv = [
      HEADER,
      makeRow({
        company: "",
        website: "https://a.example",
        city: "Bengaluru",
        sector: "Fintech",
        tech_stack: "Go",
        founder_name: "",
        email: "not-an-email",
        email_status: "bogus_status",
        source_url: "ftp://bad.example",
      }),
    ].join("\n");

    const result = parseDirectoryCsv(csv);
    expect(result.validRows).toHaveLength(0);
    const fields = result.errors.map((e) => e.field);
    expect(fields).toContain("company");
    expect(fields).toContain("founder_name");
    expect(fields).toContain("email");
    expect(fields).toContain("email_status");
    expect(fields).toContain("source_url");
  });

  it("detects duplicate people and duplicate emails within a CSV", () => {
    const csv = [
      HEADER,
      makeRow({
        company: "Alpha Labs",
        website: "https://alpha.example",
        city: "Bengaluru",
        sector: "Fintech",
        tech_stack: "TS",
        founder_name: "Aarav",
        role: "CEO",
        email: "aarav@alpha.example",
        email_status: "imported_unverified",
      }),
      makeRow({
        company: "Alpha Labs",
        website: "https://alpha.example",
        city: "Bengaluru",
        sector: "Fintech",
        tech_stack: "TS",
        founder_name: "aarav",
        role: "CEO",
        email: "aarav2@alpha.example",
        email_status: "imported_unverified",
      }),
      makeRow({
        company: "Beta Labs",
        website: "https://beta.example",
        city: "Mumbai",
        sector: "SaaS",
        tech_stack: "TS",
        founder_name: "Meera",
        role: "CEO",
        email: "aarav@alpha.example",
        email_status: "imported_unverified",
      }),
    ].join("\n");

    const result = parseDirectoryCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.validRows).toHaveLength(1);
    expect(result.duplicates).toHaveLength(2);
    expect(result.duplicates[0]?.rowNumber).toBe(3);
    expect(result.duplicates[1]?.rowNumber).toBe(4);
  });
});
