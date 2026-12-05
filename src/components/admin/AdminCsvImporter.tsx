"use client";

import { useState } from "react";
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
    const blob = new Blob([TEMPLATE_HEADER], { type: "text/csv;charset=utf-8;" });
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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">CSV Import</h2>
          <p className="text-sm text-slate-600">
            Upserts companies and founders without overwriting existing filled
            values. Semicolon-separated lists supported in tech_stack,
            experience, and education.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Download Template CSV
        </button>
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
          className="block text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-100"
        />
        <button
          type="button"
          onClick={handlePreview}
          disabled={loading || !csvText}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? "Processing..." : "Preview CSV"}
        </button>
        {fileName && (
          <span className="text-xs text-slate-500">Selected: {fileName}</span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {preview && (
        <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            <div>
              <span className="text-slate-500">Total rows:</span>{" "}
              <strong>{preview.totalRows}</strong>
            </div>
            <div>
              <span className="text-slate-500">New companies:</span>{" "}
              <strong>{preview.newCompanies}</strong>
            </div>
            <div>
              <span className="text-slate-500">Updated companies:</span>{" "}
              <strong>{preview.updatedCompanies}</strong>
            </div>
            <div>
              <span className="text-slate-500">New people:</span>{" "}
              <strong>{preview.newPeople}</strong>
            </div>
            <div>
              <span className="text-slate-500">Updated people:</span>{" "}
              <strong>{preview.updatedPeople}</strong>
            </div>
          </div>

          {preview.errors.length > 0 && (
            <div className="rounded-md border border-red-200 bg-white p-3">
              <p className="text-sm font-medium text-red-700">
                Validation Errors ({preview.errors.length})
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-red-600">
                {preview.errors.map((err, idx) => (
                  <li key={`${err.rowNumber}-${err.field}-${idx}`}>
                    Row {err.rowNumber} ({err.field}): {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.duplicates.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-white p-3">
              <p className="text-sm font-medium text-amber-800">
                Duplicate Rows Skipped ({preview.duplicates.length})
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-amber-700">
                {preview.duplicates.map((dup, idx) => (
                  <li key={`${dup.rowNumber}-${dup.field}-${idx}`}>
                    Row {dup.rowNumber} ({dup.field}): {dup.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCommit}
              disabled={
                loading ||
                preview.errors.length > 0 ||
                preview.validRows.length === 0
              }
              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Confirm Import ({preview.validRows.length} valid rows)
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Imported successfully: {result.insertedCompanies} new companies,{" "}
          {result.updatedCompanies} updated companies, {result.insertedPeople}{" "}
          new people, {result.updatedPeople} updated people,{" "}
          {result.upsertedEmails} emails upserted.
        </div>
      )}
    </section>
  );
}
