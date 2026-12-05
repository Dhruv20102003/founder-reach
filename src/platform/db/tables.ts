import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const usageActionEnum = pgEnum("usage_action", [
  "test_send",
  "ai_call",
  "admin_login",
]);

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Tracks rate-limited actions (test sends, AI calls, admin logins).
 * Intentionally has NO foreign key or cascade from workspaces so limits
 * persist even if a visitor deletes their workspace data.
 */
export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    action: usageActionEnum("action").notNull(),
    hashedClientKey: text("hashed_client_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("usage_events_action_key_created_idx").on(
      table.action,
      table.hashedClientKey,
      table.createdAt
    ),
    index("usage_events_action_created_idx").on(table.action, table.createdAt),
  ]
);
