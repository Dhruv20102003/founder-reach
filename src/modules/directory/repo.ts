import { and, count, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/platform/db";
import { drafts, outreach } from "@/platform/db/schema";
import { companies, contactEmails, people } from "./schema";
import type {
  AdminCompanyDto,
  AdminDirectoryPersonDto,
  EmailStatus,
  MxStatus,
  NormalizedCsvRow,
} from "./types";

export function pickNonEmpty(
  incoming: string | null | undefined,
  existing: string | null | undefined
): string | null {
  const cleanIncoming = incoming?.trim();
  if (cleanIncoming && cleanIncoming.length > 0) {
    return cleanIncoming;
  }
  const cleanExisting = existing?.trim();
  return cleanExisting && cleanExisting.length > 0 ? cleanExisting : null;
}

export interface DirectoryRepo {
  findCompanyByDomainOrName(
    domain: string | null,
    name: string
  ): Promise<typeof companies.$inferSelect | null>;
  findPersonByCompanyAndName(
    companyId: string,
    name: string
  ): Promise<typeof people.$inferSelect | null>;
  findEmailRecord(email: string): Promise<typeof contactEmails.$inferSelect | null>;
  upsertCsvRows(rows: NormalizedCsvRow[]): Promise<{
    insertedCompanies: number;
    updatedCompanies: number;
    insertedPeople: number;
    updatedPeople: number;
    upsertedEmails: number;
  }>;
  listCompanies(params: {
    page: number;
    pageSize: number;
    search?: string;
  }): Promise<{ items: AdminCompanyDto[]; total: number }>;
  listCompanyNames(): Promise<string[]>;
  listPeople(params: {
    page: number;
    pageSize: number;
    search?: string;
    city?: string;
    sector?: string;
  }): Promise<{ items: AdminDirectoryPersonDto[]; total: number }>;
  createCompany(input: {
    name: string;
    website: string | null;
    domain: string | null;
    city: string | null;
    sector: string | null;
    techStack: string | null;
    oneLineProduct: string | null;
    whyChosen: string | null;
    sourceUrl: string | null;
  }): Promise<typeof companies.$inferSelect>;
  updateCompany(
    id: string,
    input: {
      name: string;
      website: string | null;
      domain: string | null;
      city: string | null;
      sector: string | null;
      techStack: string | null;
      oneLineProduct: string | null;
      whyChosen: string | null;
      sourceUrl: string | null;
    }
  ): Promise<typeof companies.$inferSelect | null>;
  hasCompanyHistory(companyId: string): Promise<boolean>;
  deleteCompany(companyId: string): Promise<boolean>;
  createPerson(input: {
    companyId: string;
    name: string;
    role: string | null;
    background: string | null;
    experience: string | null;
    education: string | null;
    sourceUrl: string | null;
    email?: { email: string; status: EmailStatus; source: string | null } | null;
  }): Promise<typeof people.$inferSelect>;
  updatePerson(
    id: string,
    input: {
      companyId: string;
      name: string;
      role: string | null;
      background: string | null;
      experience: string | null;
      education: string | null;
      sourceUrl: string | null;
      email?: { email: string; status: EmailStatus; source: string | null } | null;
    }
  ): Promise<typeof people.$inferSelect | null>;
  hasPersonHistory(personId: string): Promise<boolean>;
  deletePerson(personId: string): Promise<boolean>;
  listEmailsForMxCheck(onlyUnchecked: boolean): Promise<
    Array<{
      id: string;
      email: string;
      status: EmailStatus;
      mxStatus: MxStatus | null;
    }>
  >;
  updateEmailMxResult(input: {
    id: string;
    mxStatus: MxStatus;
    nextStatus?: EmailStatus;
    checkedAt: Date;
  }): Promise<void>;
}

export function createDirectoryRepo(
  db: AppDatabase = getDb()
): DirectoryRepo {
  async function findCompanyByDomainOrName(
    domain: string | null,
    name: string
  ) {
    if (domain) {
      const [byDomain] = await db
        .select()
        .from(companies)
        .where(eq(companies.domain, domain))
        .limit(1);
      if (byDomain) return byDomain;
    }
    const [byName] = await db
      .select()
      .from(companies)
      .where(sql`lower(${companies.name}) = lower(${name})`)
      .limit(1);
    return byName ?? null;
  }

  async function findPersonByCompanyAndName(companyId: string, name: string) {
    const [person] = await db
      .select()
      .from(people)
      .where(
        and(
          eq(people.companyId, companyId),
          sql`lower(${people.name}) = lower(${name})`
        )
      )
      .limit(1);
    return person ?? null;
  }

  async function findEmailRecord(email: string) {
    const [record] = await db
      .select()
      .from(contactEmails)
      .where(eq(contactEmails.email, email.toLowerCase()))
      .limit(1);
    return record ?? null;
  }

  return {
    findCompanyByDomainOrName,
    findPersonByCompanyAndName,
    findEmailRecord,

    async upsertCsvRows(rows) {
      let insertedCompanies = 0;
      let updatedCompanies = 0;
      let insertedPeople = 0;
      let updatedPeople = 0;
      let upsertedEmails = 0;

      const touchedCompanies = new Set<string>();

      for (const row of rows) {
        let company = await findCompanyByDomainOrName(row.domain, row.company);
        if (!company) {
          const [created] = await db
            .insert(companies)
            .values({
              name: row.company,
              website: row.website,
              domain: row.domain,
              city: row.city,
              sector: row.sector,
              techStack: row.techStack,
              oneLineProduct: row.oneLineProduct,
              whyChosen: row.whyChosen,
              sourceUrl: row.sourceUrl,
            })
            .returning();
          company = created!;
          insertedCompanies++;
          touchedCompanies.add(company.id);
        } else {
          const nextWebsite = pickNonEmpty(row.website, company.website);
          const nextDomain = pickNonEmpty(row.domain, company.domain);
          const nextCity = pickNonEmpty(row.city, company.city);
          const nextSector = pickNonEmpty(row.sector, company.sector);
          const nextTechStack = pickNonEmpty(row.techStack, company.techStack);
          const nextProduct = pickNonEmpty(
            row.oneLineProduct,
            company.oneLineProduct
          );
          const nextWhy = pickNonEmpty(row.whyChosen, company.whyChosen);
          const nextSourceUrl = pickNonEmpty(row.sourceUrl, company.sourceUrl);

          const [updated] = await db
            .update(companies)
            .set({
              name: pickNonEmpty(row.company, company.name) ?? company.name,
              website: nextWebsite,
              domain: nextDomain,
              city: nextCity,
              sector: nextSector,
              techStack: nextTechStack,
              oneLineProduct: nextProduct,
              whyChosen: nextWhy,
              sourceUrl: nextSourceUrl,
              updatedAt: new Date(),
            })
            .where(eq(companies.id, company.id))
            .returning();
          company = updated!;
          if (!touchedCompanies.has(company.id)) {
            updatedCompanies++;
            touchedCompanies.add(company.id);
          }
        }

        let person = await findPersonByCompanyAndName(
          company.id,
          row.founderName
        );
        if (!person) {
          const [createdPerson] = await db
            .insert(people)
            .values({
              companyId: company.id,
              name: row.founderName,
              role: row.role,
              background: row.founderBackground,
              experience: row.experience,
              education: row.education,
              sourceUrl: row.sourceUrl,
            })
            .returning();
          person = createdPerson!;
          insertedPeople++;
        } else {
          const [updatedPerson] = await db
            .update(people)
            .set({
              name: pickNonEmpty(row.founderName, person.name) ?? person.name,
              role: pickNonEmpty(row.role, person.role),
              background: pickNonEmpty(row.founderBackground, person.background),
              experience: pickNonEmpty(row.experience, person.experience),
              education: pickNonEmpty(row.education, person.education),
              sourceUrl: pickNonEmpty(row.sourceUrl, person.sourceUrl),
              updatedAt: new Date(),
            })
            .where(eq(people.id, person.id))
            .returning();
          person = updatedPerson!;
          updatedPeople++;
        }

        if (row.email) {
          const existingEmail = await findEmailRecord(row.email);
          if (!existingEmail) {
            await db.insert(contactEmails).values({
              personId: person.id,
              email: row.email,
              status: row.emailStatus,
              source: row.emailSource,
              evidenceUrl: row.sourceUrl,
            });
          } else {
            await db
              .update(contactEmails)
              .set({
                personId: person.id,
                status:
                  row.emailStatus !== "imported_unverified"
                    ? row.emailStatus
                    : existingEmail.status,
                source: pickNonEmpty(row.emailSource, existingEmail.source),
                evidenceUrl: pickNonEmpty(
                  row.sourceUrl,
                  existingEmail.evidenceUrl
                ),
                updatedAt: new Date(),
              })
              .where(eq(contactEmails.id, existingEmail.id));
          }
          upsertedEmails++;
        }
      }

      return {
        insertedCompanies,
        updatedCompanies,
        insertedPeople,
        updatedPeople,
        upsertedEmails,
      };
    },

    async listCompanies({ page, pageSize, search }) {
      const offset = (page - 1) * pageSize;
      const whereClause = search
        ? or(
            ilike(companies.name, `%${search}%`),
            ilike(companies.city, `%${search}%`),
            ilike(companies.sector, `%${search}%`)
          )
        : undefined;

      const [totalRow] = await db
        .select({ total: count() })
        .from(companies)
        .where(whereClause);

      const rows = await db
        .select({
          id: companies.id,
          name: companies.name,
          website: companies.website,
          domain: companies.domain,
          city: companies.city,
          sector: companies.sector,
          techStack: companies.techStack,
          oneLineProduct: companies.oneLineProduct,
          whyChosen: companies.whyChosen,
          sourceUrl: companies.sourceUrl,
          peopleCount: sql<number>`count(${people.id})::int`,
        })
        .from(companies)
        .leftJoin(people, eq(people.companyId, companies.id))
        .where(whereClause)
        .groupBy(companies.id)
        .orderBy(companies.name)
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows,
        total: Number(totalRow?.total ?? 0),
      };
    },

    async listCompanyNames() {
      const rows = await db
        .select({ name: companies.name })
        .from(companies)
        .orderBy(sql`lower(${companies.name})`);
      return rows.map((row) => row.name);
    },

    async listPeople({ page, pageSize, search, city, sector }) {
      const offset = (page - 1) * pageSize;
      const conditions = [];
      if (search) {
        conditions.push(
          or(
            ilike(people.name, `%${search}%`),
            ilike(companies.name, `%${search}%`),
            ilike(people.role, `%${search}%`),
            ilike(companies.techStack, `%${search}%`)
          )
        );
      }
      if (city) {
        conditions.push(ilike(companies.city, city));
      }
      if (sector) {
        conditions.push(ilike(companies.sector, sector));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [totalRow] = await db
        .select({ total: count() })
        .from(people)
        .innerJoin(companies, eq(people.companyId, companies.id))
        .where(whereClause);

      const personRows = await db
        .select({
          id: people.id,
          companyId: people.companyId,
          companyName: companies.name,
          companyDomain: companies.domain,
          companyCity: companies.city,
          companySector: companies.sector,
          companyTechStack: companies.techStack,
          name: people.name,
          role: people.role,
          background: people.background,
          experience: people.experience,
          education: people.education,
          sourceUrl: people.sourceUrl,
        })
        .from(people)
        .innerJoin(companies, eq(people.companyId, companies.id))
        .where(whereClause)
        .orderBy(companies.name, people.name)
        .limit(pageSize)
        .offset(offset);

      if (personRows.length === 0) {
        return { items: [], total: Number(totalRow?.total ?? 0) };
      }

      const personIds = personRows.map((p) => p.id);
      const emailRows = await db
        .select()
        .from(contactEmails)
        .where(inArray(contactEmails.personId, personIds));

      const emailsByPerson = new Map<
        string,
        AdminDirectoryPersonDto["emails"]
      >();
      for (const e of emailRows) {
        const list = emailsByPerson.get(e.personId) ?? [];
        list.push({
          id: e.id,
          email: e.email,
          status: e.status,
          source: e.source,
          evidenceUrl: e.evidenceUrl,
          mxStatus: e.mxStatus,
          checkedAt: e.checkedAt ? e.checkedAt.toISOString() : null,
        });
        emailsByPerson.set(e.personId, list);
      }

      return {
        items: personRows.map((p) => ({
          ...p,
          emails: emailsByPerson.get(p.id) ?? [],
        })),
        total: Number(totalRow?.total ?? 0),
      };
    },

    async createCompany(input) {
      const [created] = await db.insert(companies).values(input).returning();
      return created!;
    },

    async updateCompany(id, input) {
      const [updated] = await db
        .update(companies)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(companies.id, id))
        .returning();
      return updated ?? null;
    },

    async hasCompanyHistory(companyId) {
      const [draftRow] = await db
        .select({ id: drafts.id })
        .from(drafts)
        .innerJoin(people, eq(drafts.personId, people.id))
        .where(eq(people.companyId, companyId))
        .limit(1);
      if (draftRow) return true;

      const [outreachRow] = await db
        .select({ id: outreach.id })
        .from(outreach)
        .innerJoin(people, eq(outreach.personId, people.id))
        .where(eq(people.companyId, companyId))
        .limit(1);
      return Boolean(outreachRow);
    },

    async deleteCompany(companyId) {
      const deleted = await db
        .delete(companies)
        .where(eq(companies.id, companyId))
        .returning({ id: companies.id });
      return deleted.length > 0;
    },

    async createPerson(input) {
      const [created] = await db
        .insert(people)
        .values({
          companyId: input.companyId,
          name: input.name,
          role: input.role,
          background: input.background,
          experience: input.experience,
          education: input.education,
          sourceUrl: input.sourceUrl,
        })
        .returning();

      if (input.email) {
        await db.insert(contactEmails).values({
          personId: created!.id,
          email: input.email.email.toLowerCase(),
          status: input.email.status,
          source: input.email.source,
        });
      }

      return created!;
    },

    async updatePerson(id, input) {
      const [updated] = await db
        .update(people)
        .set({
          companyId: input.companyId,
          name: input.name,
          role: input.role,
          background: input.background,
          experience: input.experience,
          education: input.education,
          sourceUrl: input.sourceUrl,
          updatedAt: new Date(),
        })
        .where(eq(people.id, id))
        .returning();

      if (!updated) return null;

      if (input.email) {
        const lowerEmail = input.email.email.toLowerCase();
        const existing = await findEmailRecord(lowerEmail);
        if (existing) {
          await db
            .update(contactEmails)
            .set({
              personId: id,
              status: input.email.status,
              source: input.email.source,
              updatedAt: new Date(),
            })
            .where(eq(contactEmails.id, existing.id));
        } else {
          await db.insert(contactEmails).values({
            personId: id,
            email: lowerEmail,
            status: input.email.status,
            source: input.email.source,
          });
        }
      }

      return updated;
    },

    async hasPersonHistory(personId) {
      const [draftRow] = await db
        .select({ id: drafts.id })
        .from(drafts)
        .where(eq(drafts.personId, personId))
        .limit(1);
      if (draftRow) return true;

      const [outreachRow] = await db
        .select({ id: outreach.id })
        .from(outreach)
        .where(eq(outreach.personId, personId))
        .limit(1);
      return Boolean(outreachRow);
    },

    async deletePerson(personId) {
      const deleted = await db
        .delete(people)
        .where(eq(people.id, personId))
        .returning({ id: people.id });
      return deleted.length > 0;
    },

    async listEmailsForMxCheck(onlyUnchecked) {
      const rows = await db
        .select({
          id: contactEmails.id,
          email: contactEmails.email,
          status: contactEmails.status,
          mxStatus: contactEmails.mxStatus,
        })
        .from(contactEmails)
        .where(onlyUnchecked ? sql`${contactEmails.checkedAt} IS NULL` : undefined);
      return rows;
    },

    async updateEmailMxResult({ id, mxStatus, nextStatus, checkedAt }) {
      await db
        .update(contactEmails)
        .set({
          mxStatus,
          ...(nextStatus ? { status: nextStatus } : {}),
          checkedAt,
          updatedAt: checkedAt,
        })
        .where(eq(contactEmails.id, id));
    },
  };
}
