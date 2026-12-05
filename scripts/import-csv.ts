import fs from "node:fs";
import path from "node:path";
import { importDirectoryCsv, previewDirectoryCsv } from "@/modules/directory";
import { getPool } from "@/platform/db";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
if (fs.existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--preview");
  const fileArg = args.find((a) => !a.startsWith("--"));

  if (!fileArg) {
    console.error(
      "Usage: tsx scripts/import-csv.ts <path-to-csv> [--preview]"
    );
    process.exitCode = 1;
    return;
  }

  const resolvedPath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`File not found: ${resolvedPath}`);
    process.exitCode = 1;
    return;
  }

  const rawCsv = fs.readFileSync(resolvedPath, "utf8");
  const preview = await previewDirectoryCsv(rawCsv);

  console.log(
    JSON.stringify(
      {
        mode: dryRun ? "preview" : "import",
        totalRows: preview.totalRows,
        validRows: preview.validRows.length,
        newCompanies: preview.newCompanies,
        updatedCompanies: preview.updatedCompanies,
        newPeople: preview.newPeople,
        updatedPeople: preview.updatedPeople,
        errors: preview.errors,
        duplicates: preview.duplicates,
      },
      null,
      2
    )
  );

  if (dryRun) {
    return;
  }

  if (preview.errors.length > 0) {
    console.error("Aborting import due to CSV validation errors.");
    process.exitCode = 1;
    return;
  }

  const result = await importDirectoryCsv(rawCsv);
  console.log("Import complete:", JSON.stringify(result, null, 2));
}

main()
  .catch((err) => {
    console.error("CSV import failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end().catch(() => undefined);
  });
