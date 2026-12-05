import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/platform/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/founder_reach",
  },
});
