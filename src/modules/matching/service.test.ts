import { describe, expect, it, vi } from "vitest";
import { maskEmail } from "@/platform/mail/mask";
import type { MatchingRepo } from "./repo";
import { getFounderProfileDetail, listRankedMatches } from "./service";
import type { MatchingPersonCandidate, MatchingUserInput } from "./types";

function makeCandidate(
  id: string,
  overrides: Partial<MatchingPersonCandidate> = {}
): MatchingPersonCandidate {
  return {
    personId: id,
    companyId: `co-${id}`,
    companyName: `Company ${id}`,
    companyWebsite: `https://${id}.example`,
    companyDomain: `${id}.example`,
    companyCity: "Mumbai",
    companySector: "Logistics",
    companyTechStack: "Python",
    companyOneLineProduct: "Freight tracking",
    companyWhyChosen: null,
    companySourceUrl: null,
    personName: `Founder ${id}`,
    personRole: "Founder",
    personBackground: null,
    personExperience: null,
    personEducation: null,
    personSourceUrl: null,
    emails: [
      {
        maskedEmail: maskEmail(`founder.${id}@${id}.example`) ?? "***",
        status: "imported_unverified",
        source: "Sample",
        evidenceUrl: null,
        mxStatus: null,
      },
    ],
    ...overrides,
  };
}

describe("matching service", () => {
  it("ranks deterministically, filters, paginates, and keeps emails masked", async () => {
    const c1 = makeCandidate("1", {
      companyName: "Zeta",
      companyCity: "Bengaluru",
      companySector: "Fintech",
      companyTechStack: "TypeScript; PostgreSQL",
    });
    const c2 = makeCandidate("2", {
      companyName: "Alpha",
      companyCity: "Bengaluru",
      companySector: "Edtech",
      companyTechStack: "Python",
    });
    const c3 = makeCandidate("3", {
      companyName: "Beta",
      companyCity: "Pune",
      companySector: "Fintech",
      companyTechStack: "TypeScript",
    });

    const repo: MatchingRepo = {
      getConfirmedUserInput: vi.fn(
        async (wsId: string): Promise<MatchingUserInput | null> =>
          wsId === "ws-1"
          ? {
              targetRole: "Backend Intern",
              preferredCities: ["Bengaluru"],
              preferredSectors: ["Fintech"],
              interestsSummary: null,
              facts: [
                {
                  id: "f1",
                  type: "skill",
                  value: "TypeScript",
                  confirmed: true,
                },
                {
                  id: "f2",
                  type: "skill",
                  value: "PostgreSQL",
                  confirmed: true,
                },
                {
                  id: "f3",
                  type: "sector",
                  value: "Fintech",
                  confirmed: true,
                },
                {
                  id: "f4",
                  type: "city",
                  value: "Bengaluru",
                  confirmed: true,
                },
                {
                  id: "f-unconfirmed",
                  type: "skill",
                  value: "Python",
                  confirmed: false,
                },
              ],
            }
          : null
      ),
      listAllCandidates: vi.fn().mockResolvedValue([c2, c3, c1]),
      getCandidateByPersonId: vi.fn(async (id) =>
        [c1, c2, c3].find((c) => c.personId === id) ?? null
      ),
    };

    const page1 = await listRankedMatches("ws-1", { page: 1, pageSize: 2 }, repo);
    expect(page1.total).toBe(3);
    expect(page1.totalPages).toBe(2);
    expect(page1.items.map((i) => i.personId)).toEqual(["1", "3"]);
    expect(page1.items[0]?.score).toBe(55); // TS(10)+PG(10)+Fintech(20)+Blr(15)
    expect(page1.items[1]?.score).toBe(30); // TS(10)+Fintech(20)
    expect(page1.items[0]?.maskedEmail).toBe("f***1@1.example");
    expect(page1.items[0]?.maskedEmail).not.toContain("founder.1");

    const page2 = await listRankedMatches("ws-1", { page: 2, pageSize: 2 }, repo);
    expect(page2.items.map((i) => i.personId)).toEqual(["2"]);
    // Python was unconfirmed, so c2 gets only Bengaluru(15)
    expect(page2.items[0]?.score).toBe(15);

    const filtered = await listRankedMatches(
      "ws-1",
      { city: "Pune", sector: "Fintech" },
      repo
    );
    expect(filtered.items.map((i) => i.personId)).toEqual(["3"]);

    const otherWs = await listRankedMatches("ws-other", {}, repo);
    expect(otherWs.hasConfirmedFacts).toBe(false);
    expect(otherWs.items.every((i) => i.score === 0)).toBe(true);

    const detail = await getFounderProfileDetail("ws-1", "1", undefined, repo);
    expect(detail.score).toBe(55);
    expect(detail.confirmedFactsUsed.map((f) => f.id)).toContain("f1");
    expect(detail.emails[0]?.maskedEmail).toBe("f***1@1.example");
  });
});
