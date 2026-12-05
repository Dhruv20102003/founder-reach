import { and, asc, eq, inArray } from "drizzle-orm";
import { companies, contactEmails, people } from "@/modules/directory";
import { profileFacts, profiles } from "@/modules/profile";
import { getDb, type AppDatabase } from "@/platform/db";
import { maskEmail } from "@/platform/mail/mask";
import type { MatchingPersonCandidate, MatchingUserInput } from "./types";

export interface MatchingRepo {
  getConfirmedUserInput(workspaceId: string): Promise<MatchingUserInput | null>;
  listAllCandidates(): Promise<MatchingPersonCandidate[]>;
  getCandidateByPersonId(
    personId: string
  ): Promise<MatchingPersonCandidate | null>;
}

export function createMatchingRepo(db: AppDatabase = getDb()): MatchingRepo {
  async function attachMaskedEmails(
    personIds: string[]
  ): Promise<Map<string, MatchingPersonCandidate["emails"]>> {
    const map = new Map<string, MatchingPersonCandidate["emails"]>();
    if (personIds.length === 0) return map;

    const emailRows = await db
      .select()
      .from(contactEmails)
      .where(inArray(contactEmails.personId, personIds));

    for (const row of emailRows) {
      const list = map.get(row.personId) ?? [];
      list.push({
        maskedEmail: maskEmail(row.email) ?? "***",
        status: row.status,
        source: row.source,
        evidenceUrl: row.evidenceUrl,
        mxStatus: row.mxStatus,
      });
      map.set(row.personId, list);
    }
    return map;
  }

  return {
    async getConfirmedUserInput(workspaceId) {
      const [profile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.workspaceId, workspaceId))
        .limit(1);

      if (!profile) {
        return null;
      }

      const confirmedFacts = await db
        .select()
        .from(profileFacts)
        .where(
          and(
            eq(profileFacts.workspaceId, workspaceId),
            eq(profileFacts.profileId, profile.id),
            eq(profileFacts.confirmed, true)
          )
        );

      return {
        targetRole: profile.targetRole,
        preferredCities: profile.preferredCities,
        preferredSectors: profile.preferredSectors,
        interestsSummary: profile.interestsSummary,
        facts: confirmedFacts.map((f) => ({
          id: f.id,
          type: f.type,
          value: f.value,
          confirmed: f.confirmed,
        })),
      };
    },

    async listAllCandidates() {
      const rows = await db
        .select({
          personId: people.id,
          companyId: companies.id,
          companyName: companies.name,
          companyWebsite: companies.website,
          companyDomain: companies.domain,
          companyCity: companies.city,
          companySector: companies.sector,
          companyTechStack: companies.techStack,
          companyOneLineProduct: companies.oneLineProduct,
          companyWhyChosen: companies.whyChosen,
          companySourceUrl: companies.sourceUrl,
          personName: people.name,
          personRole: people.role,
          personBackground: people.background,
          personExperience: people.experience,
          personEducation: people.education,
          personSourceUrl: people.sourceUrl,
        })
        .from(people)
        .innerJoin(companies, eq(people.companyId, companies.id))
        .orderBy(asc(companies.name), asc(people.name));

      const emailsByPerson = await attachMaskedEmails(
        rows.map((r) => r.personId)
      );

      return rows.map((row) => ({
        ...row,
        emails: emailsByPerson.get(row.personId) ?? [],
      }));
    },

    async getCandidateByPersonId(personId) {
      const [row] = await db
        .select({
          personId: people.id,
          companyId: companies.id,
          companyName: companies.name,
          companyWebsite: companies.website,
          companyDomain: companies.domain,
          companyCity: companies.city,
          companySector: companies.sector,
          companyTechStack: companies.techStack,
          companyOneLineProduct: companies.oneLineProduct,
          companyWhyChosen: companies.whyChosen,
          companySourceUrl: companies.sourceUrl,
          personName: people.name,
          personRole: people.role,
          personBackground: people.background,
          personExperience: people.experience,
          personEducation: people.education,
          personSourceUrl: people.sourceUrl,
        })
        .from(people)
        .innerJoin(companies, eq(people.companyId, companies.id))
        .where(eq(people.id, personId))
        .limit(1);

      if (!row) return null;

      const emailsByPerson = await attachMaskedEmails([row.personId]);
      return {
        ...row,
        emails: emailsByPerson.get(row.personId) ?? [],
      };
    },
  };
}
