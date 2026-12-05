import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { workspaces } from "@/platform/db/tables";
import { people } from "@/modules/directory";

export const draftGeneratorEnum = pgEnum("draft_generator", [
  "ai",
  "template",
  "manual",
]);

export interface StoredDraftFactRef {
  id: string;
  side: "user" | "recipient";
  label: string;
  value: string;
}

export const drafts = pgTable(
  "drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "restrict" }),
    campaignType: text("campaign_type").notNull().default("startup-internship"),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    factsUsed: jsonb("facts_used").$type<StoredDraftFactRef[]>().notNull().default([]),
    generator: draftGeneratorEnum("generator").notNull(),
    edited: boolean("edited").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("drafts_ws_person_idx").on(
      table.workspaceId,
      table.personId,
      table.createdAt
    ),
    // Supports composite FK from outreach(last_draft_id, workspace_id, person_id)
    uniqueIndex("drafts_id_ws_person_uidx").on(
      table.id,
      table.workspaceId,
      table.personId
    ),
  ]
);
