"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type {
  DirectoryImportPreview,
  DirectoryImportResult,
} from "@/modules/directory";

const TEMPLATE_HEADER =
  "company,website,city,sector,tech_stack,one_line_product,why_chosen,founder_name,role,founder_background,experience,education,email,email_status,email_source,source_url\n";

interface AdminCsvImporterProps {
  onImported: () => void;
}

export function AdminCsvImporter({ onImported }: AdminCsvImporterProps) {
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<DirectoryImportPreview | null>(null);
  const [result, setResult] = useState<DirectoryImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleDownloadTemplate() {
    const blob = new Blob([TEMPLATE_HEADER], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "founder-reach-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setResult(null);
    setError(null);
    if (!file) {
      setFileName(null);
      setCsvText("");
      return;
    }
    setFileName(file.name);
    const text = await file.text();
    setCsvText(text);
  }

  async function handlePreview() {
    if (!csvText.trim()) {
      setError("Please select a CSV file first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", csvText }),
      });
      const json = (await response.json()) as {
        preview?: DirectoryImportPreview;
        error?: string;
      };
      if (!response.ok || !json.preview) {
        setError(json.error ?? "Failed to preview CSV.");
        return;
      }
      setPreview(json.preview);
    } catch {
      setError("Network error while previewing CSV.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (!csvText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "commit", csvText }),
      });
      const json = (await response.json()) as {
        result?: DirectoryImportResult;
        error?: string;
      };
      if (!response.ok || !json.result) {
        setError(json.error ?? "Failed to import CSV.");
        return;
      }
      setResult(json.result);
      setPreview(null);
      onImported();
    } catch {
      setError("Network error while importing CSV.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border border-[var(--border-hairline)]">
      <CardContent className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              CSV Import
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Upserts companies and founders without overwriting existing filled
              values. Semicolon-separated lists supported in tech_stack,
              experience, and education.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadTemplate}
          >
            Download Template CSV
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label htmlFor="csv-upload" className="sr-only">
            Upload CSV file
          </label>
          <input
            id="csv-upload"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="block rounded-[12px] border border-[var(--border-hairline)] bg-white p-1.5 text-sm text-[var(--text-muted)] file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-full file:border file:border-[var(--border-hairline)] file:bg-[var(--bg-section)] file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          />
          <Button
            type="button"
            onClick={handlePreview}
            disabled={loading || !csvText}
          >
            {loading ? "Processing..." : "Preview CSV"}
          </Button>
          {fileName && (
            <span className="text-xs text-[var(--text-muted)]">
              Selected: {fileName}
            </span>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        {preview && (
          <div className="mt-4 space-y-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-section)] p-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
              <div>
                <span className="text-[var(--text-muted)]">Total rows:</span>{" "}
                <strong>{preview.totalRows}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">New companies:</span>{" "}
                <strong>{preview.newCompanies}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">
                  Updated companies:
                </span>{" "}
                <strong>{preview.updatedCompanies}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">New people:</span>{" "}
                <strong>{preview.newPeople}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">
                  Updated people:
                </span>{" "}
                <strong>{preview.updatedPeople}</strong>
              </div>
            </div>

            {preview.errors.length > 0 && (
              <div className="rounded-[12px] border border-[var(--danger-border)] bg-white p-3">
                <p className="text-sm font-medium text-[var(--danger)]">
                  Validation Errors ({preview.errors.length})
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[var(--danger)]">
                  {preview.errors.map((err, idx) => (
                    <li key={`${err.rowNumber}-${err.field}-${idx}`}>
                      Row {err.rowNumber} ({err.field}): {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.duplicates.length > 0 && (
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-white p-3">
                <p className="text-sm font-medium text-[var(--warning-text)]">
                  Duplicate Rows Skipped ({preview.duplicates.length})
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[var(--warning-text)]">
                  {preview.duplicates.map((dup, idx) => (
                    <li key={`${dup.rowNumber}-${dup.field}-${idx}`}>
                      Row {dup.rowNumber} ({dup.field}): {dup.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={handleCommit}
                disabled={
                  loading ||
                  preview.errors.length > 0 ||
                  preview.validRows.length === 0
                }
              >
                Confirm Import ({preview.validRows.length} valid rows)
              </Button>
            </div>
          </div>
        )}

        {result && (
          <div className="mt-4 rounded-[12px] border border-[var(--accent)]/20 bg-[var(--accent-tint)] p-3 text-sm text-[var(--accent-tint-text)]">
            Imported successfully: {result.insertedCompanies} new companies,{" "}
            {result.updatedCompanies} updated companies, {result.insertedPeople}{" "}
            new people, {result.updatedPeople} updated people,{" "}
            {result.upsertedEmails} emails upserted.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
