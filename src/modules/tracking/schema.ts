import {
  date,
  foreignKey,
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
import { drafts } from "@/modules/outreach";

export const outreachStageEnum = pgEnum("outreach_stage", [
  "drafted",
  "test_sent",
  "contacted",
  "replied",
  "meeting",
  "closed",
]);

export const outreach = pgTable(
  "outreach",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "restrict" }),
    campaignType: text("campaign_type").notNull().default("startup-internship"),
    currentStage: outreachStageEnum("current_stage").notNull().default("drafted"),
    notes: text("notes"),
    followUpDate: date("follow_up_date"),
    lastDraftId: uuid("last_draft_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("outreach_ws_person_campaign_uidx").on(
      table.workspaceId,
      table.personId,
      table.campaignType
    ),
    index("outreach_ws_stage_followup_idx").on(
      table.workspaceId,
      table.currentStage,
      table.followUpDate
    ),
    foreignKey({
      name: "outreach_last_draft_ws_person_fk",
      columns: [table.lastDraftId, table.workspaceId, table.personId],
      foreignColumns: [drafts.id, drafts.workspaceId, drafts.personId],
    }).onDelete("no action"),
  ]
);

export const outreachEvents = pgTable(
  "outreach_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    outreachId: uuid("outreach_id")
      .notNull()
      .references(() => outreach.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    fromStage: outreachStageEnum("from_stage"),
    toStage: outreachStageEnum("to_stage"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("outreach_events_ws_outreach_idx").on(
      table.workspaceId,
      table.outreachId,
      table.createdAt
    ),
  ]
);
