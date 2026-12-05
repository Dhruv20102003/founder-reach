import { describe, expect, it } from "vitest";
import { maskEmail } from "@/platform/mail/mask";
import { buildTrackerCsvExport, escapeCsvCell } from "./csv-export";
import type { OutreachItemDto } from "./types";

describe("tracker CSV export safety", () => {
  it("neutralizes spreadsheet formula injection prefixes", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("\t=1")).toBe("'\t=1");
    expect(escapeCsvCell("  =HYPERLINK(\"http://evil.example\")")).toBe(
      "\"'  =HYPERLINK(\"\"http://evil.example\"\")\""
    );
  });

  it("escapes commas/quotes and keeps exported emails masked", () => {
    const items: OutreachItemDto[] = [
      {
        id: "o1",
        personId: "p1",
        personName: "Aarav, Sample",
        personRole: "Co-founder",
        companyName: "Sample Fintech",
        companyCity: "Bengaluru",
        companySector: "Fintech",
        maskedEmail: maskEmail("aarav.sample@sample-fintech.example"),
        emailStatus: "imported_unverified",
        campaignType: "startup-internship",
        currentStage: "test_sent",
        notes: "=1+1; followed up on \"product\"",
        followUpDate: "2026-12-10",
        lastDraftId: "d1",
        updatedAt: "2026-12-06T00:00:00.000Z",
        events: [],
      },
    ];

    const csv = buildTrackerCsvExport(items);
    expect(csv).toContain('"Aarav, Sample"');
    expect(csv).toContain("a***e@sample-fintech.example");
    expect(csv).not.toContain("aarav.sample@sample-fintech.example");
    expect(csv).toContain("\"'=1+1; followed up on \"\"product\"\"\"");
  });
});
