import { describe, expect, it } from "vitest";
import {
  citySignal,
  educationSignal,
  interestsSignal,
  pastCompanySignal,
  scoreCandidate,
  sectorSignal,
  skillsSignal,
} from "./signals";
import type { MatchingPersonCandidate, MatchingUserInput } from "./types";

const basePerson: MatchingPersonCandidate = {
  personId: "p1",
  companyId: "c1",
  companyName: "Sample Fintech Labs",
  companyWebsite: "https://sample-fintech.example",
  companyDomain: "sample-fintech.example",
  companyCity: "Bengaluru",
  companySector: "Fintech",
  companyTechStack: "TypeScript; PostgreSQL; Next.js",
  companyOneLineProduct: "UPI reconciliation API for small merchants",
  companyWhyChosen: "Growing payments team",
  companySourceUrl: "https://sample-fintech.example/team",
  personName: "Aarav Sample",
  personRole: "Co-founder & CEO",
  personBackground: "Built merchant payments APIs",
  personExperience: "FinOps Studio (Backend); SamplePay (Product)",
  personEducation: "IIT Bombay (B.Tech CS)",
  personSourceUrl: "https://sample-fintech.example/team",
  emails: [
    {
      maskedEmail: "a***v@sample-fintech.example",
      status: "imported_unverified",
      source: "Sample",
      evidenceUrl: null,
      mxStatus: null,
    },
  ],
};

const baseUser: MatchingUserInput = {
  targetRole: "Backend Intern",
  preferredCities: ["Bangalore"],
  preferredSectors: ["Fintech"],
  interestsSummary: "Payments and merchant APIs",
  facts: [
    { id: "f1", type: "skill", value: "TypeScript", confirmed: true },
    { id: "f2", type: "skill", value: "PostgreSQL", confirmed: true },
    { id: "f3", type: "sector", value: "Fintech", confirmed: true },
    { id: "f4", type: "city", value: "Bangalore", confirmed: true },
    {
      id: "f5",
      type: "education",
      value: "IIT Bombay (B.Tech Computer Science)",
      confirmed: true,
    },
    {
      id: "f6",
      type: "company",
      value: "FinOps Studio (Summer Engineering Intern)",
      confirmed: true,
    },
    {
      id: "f7",
      type: "interest",
      value: "Merchant payments infrastructure",
      confirmed: true,
    },
  ],
};

describe("matching plugin signals", () => {
  it("scores skills from normalized semicolon-separated tech_stack", () => {
    const res = skillsSignal.score(baseUser, basePerson);
    expect(res).not.toBeNull();
    expect(res!.points).toBe(20);
    expect(res!.evidenceFactIds).toEqual(["f1", "f2"]);
    expect(res!.reason).toContain("TypeScript");
    expect(res!.reason).toContain("PostgreSQL");
  });

  it("matches sector, city aliases, education, past company, and interests", () => {
    expect(sectorSignal.score(baseUser, basePerson)?.points).toBe(20);
    expect(citySignal.score(baseUser, basePerson)?.points).toBe(15);
    expect(educationSignal.score(baseUser, basePerson)?.points).toBe(15);
    expect(pastCompanySignal.score(baseUser, basePerson)?.points).toBe(15);
    expect(interestsSignal.score(baseUser, basePerson)?.points).toBeGreaterThan(
      0
    );

    const total = scoreCandidate(baseUser, basePerson);
    expect(total.score).toBe(95);
    expect(total.reasons).toHaveLength(6);
  });

  it("ignores unconfirmed user facts completely", () => {
    const unconfirmedUser: MatchingUserInput = {
      ...baseUser,
      facts: baseUser.facts.map((f) => ({ ...f, confirmed: false })),
    };

    const total = scoreCandidate(unconfirmedUser, basePerson);
    expect(total.score).toBe(0);
    expect(total.reasons).toEqual([]);
  });

  it("never produces a reason when data is missing on either side", () => {
    const sparsePerson: MatchingPersonCandidate = {
      ...basePerson,
      companyCity: null,
      companySector: null,
      companyTechStack: null,
      companyOneLineProduct: null,
      companyWhyChosen: null,
      personBackground: null,
      personExperience: null,
      personEducation: null,
    };

    const total = scoreCandidate(baseUser, sparsePerson);
    expect(total.score).toBe(0);
    expect(total.reasons).toEqual([]);
  });
});
