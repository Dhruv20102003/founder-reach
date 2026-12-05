import fs from "node:fs";
import { runMxVerification } from "@/modules/directory";
import { getPool } from "@/platform/db";
import { DnsMxEmailVerifier } from "@/platform/mail/verifier";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
if (fs.existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const checkAll = process.argv.includes("--all");
  const verifier = new DnsMxEmailVerifier(5000);
  const summary = await runMxVerification(verifier, {
    onlyUnchecked: !checkAll,
  });
  console.log("MX verification summary:", JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error("MX check failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => undefined);
  });
