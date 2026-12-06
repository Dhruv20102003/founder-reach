import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { workspaces } from "@/platform/db/tables";

export const factTypeEnum = pgEnum("fact_type", [
  "education",
  "company",
  "skill",
  "project",
  "interest",
  "role",
  "city",
  "sector",
]);

export const factSourceEnum = pgEnum("fact_source", ["cv", "answer", "manual"]);

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    senderName: text("sender_name"),
    senderNameConfirmed: boolean("sender_name_confirmed")
      .notNull()
      .default(false),
    targetRole: text("target_role"),
    preferredCities: text("preferred_cities").array().notNull().default([]),
    preferredSectors: text("preferred_sectors").array().notNull().default([]),
    interestsSummary: text("interests_summary"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("profiles_workspace_uidx").on(table.workspaceId)]
);

export const profileFacts = pgTable(
  "profile_facts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: factTypeEnum("type").notNull(),
    value: text("value").notNull(),
    source: factSourceEnum("source").notNull(),
    confirmed: boolean("confirmed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("profile_facts_ws_profile_idx").on(table.workspaceId, table.profileId),
    index("profile_facts_ws_confirmed_idx").on(table.workspaceId, table.confirmed),
  ]
);
