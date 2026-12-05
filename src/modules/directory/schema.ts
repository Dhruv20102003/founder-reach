import { sql } from "drizzle-orm";
import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const emailStatusEnum = pgEnum("email_status", [
  "imported_unverified",
  "published",
  "guessed",
  "domain_ok",
  "verified",
  "invalid",
  "company_inbox",
  "not_found",
]);

export const mxStatusEnum = pgEnum("mx_status", ["ok", "no_mx", "check_failed"]);

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    website: text("website"),
    domain: text("domain"),
    city: text("city"),
    sector: text("sector"),
    techStack: text("tech_stack"),
    oneLineProduct: text("one_line_product"),
    whyChosen: text("why_chosen"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("companies_domain_uidx").on(table.domain),
    index("companies_city_idx").on(table.city),
    index("companies_sector_idx").on(table.sector),
    index("companies_lower_name_idx").on(sql`lower(${table.name})`),
  ]
);

export const people = pgTable(
  "people",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role"),
    background: text("background"),
    experience: text("experience"),
    education: text("education"),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("people_company_lower_name_uidx").on(
      table.companyId,
      sql`lower(${table.name})`
    ),
    index("people_company_idx").on(table.companyId),
  ]
);

export const contactEmails = pgTable(
  "contact_emails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    status: emailStatusEnum("status").default("imported_unverified").notNull(),
    source: text("source"),
    evidenceUrl: text("evidence_url"),
    mxStatus: mxStatusEnum("mx_status"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("contact_emails_email_uidx").on(table.email),
    index("contact_emails_person_idx").on(table.personId),
    index("contact_emails_status_idx").on(table.status),
  ]
);
