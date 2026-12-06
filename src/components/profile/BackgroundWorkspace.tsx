"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  CvExtractionSummary,
  FactType,
  ProfileDto,
  ProfileFactDto,
} from "@/modules/profile";

interface BackgroundWorkspaceProps {
  initialProfile: ProfileDto | null;
  aiConfigured: boolean;
  factTypes: FactType[];
}

const CITY_SUGGESTIONS = ["Bengaluru", "Mumbai", "Delhi NCR", "Pune", "Hyderabad"];
const SECTOR_SUGGESTIONS = [
  "Fintech",
  "SaaS",
  "Healthtech",
  "Edtech",
  "Logistics",
  "Developer Tools",
];

function splitTags(input: string): string[] {
  return input
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function BackgroundWorkspace({
  initialProfile,
  aiConfigured,
  factTypes,
}: BackgroundWorkspaceProps) {
  const [profile, setProfile] = useState<ProfileDto | null>(initialProfile);
  const [senderName, setSenderName] = useState(
    initialProfile?.senderName ?? ""
  );
  const [senderNameConfirmed, setSenderNameConfirmed] = useState(
    initialProfile?.senderNameConfirmed ?? false
  );
  const [targetRole, setTargetRole] = useState(
    initialProfile?.targetRole ?? ""
  );
  const [citiesText, setCitiesText] = useState(
    initialProfile?.preferredCities.join(", ") ?? ""
  );
  const [sectorsText, setSectorsText] = useState(
    initialProfile?.preferredSectors.join(", ") ?? ""
  );
  const [interestsSummary, setInterestsSummary] = useState(
    initialProfile?.interestsSummary ?? ""
  );

  const [newFactType, setNewFactType] = useState<FactType>("skill");
  const [newFactValue, setNewFactValue] = useState("");
  const [editingFactId, setEditingFactId] = useState<string | null>(null);
  const [editingFactValue, setEditingFactValue] = useState("");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [extractionSummary, setExtractionSummary] =
    useState<CvExtractionSummary | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  function syncQuestionsFromProfile(next: ProfileDto | null) {
    setProfile(next);
    setSenderName(next?.senderName ?? "");
    setSenderNameConfirmed(next?.senderNameConfirmed ?? false);
    setTargetRole(next?.targetRole ?? "");
    setCitiesText(next?.preferredCities.join(", ") ?? "");
    setSectorsText(next?.preferredSectors.join(", ") ?? "");
    setInterestsSummary(next?.interestsSummary ?? "");
  }

  async function handleSampleProfile() {
    setBusyAction("sample");
    setErrorMessage(null);
    setStatusMessage(null);
    setExtractionSummary(null);
    try {
      const res = await fetch("/api/profile/sample", { method: "POST" });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to load sample profile.");
        return;
      }
      syncQuestionsFromProfile(json.profile);
      setStatusMessage(
        "Loaded fictional sample profile with confirmed facts. Review below or jump to Ranked People."
      );
    } catch {
      setErrorMessage("Network error while loading sample profile.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteWorkspace() {
    setBusyAction("delete-ws");
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/workspace", { method: "DELETE" });
      if (!res.ok) {
        setErrorMessage("Failed to delete workspace data.");
        return;
      }
      syncQuestionsFromProfile(null);
      setExtractionSummary(null);
      setConfirmDeleteOpen(false);
      setStatusMessage("Your workspace profile and facts have been deleted.");
    } catch {
      setErrorMessage("Network error while deleting your data.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePdfUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusyAction("cv");
    setErrorMessage(null);
    setStatusMessage(null);
    setExtractionSummary(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/profile/cv", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        summary?: CvExtractionSummary;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Could not extract facts from PDF.");
        return;
      }
      syncQuestionsFromProfile(json.profile);
      if (json.summary) {
        setExtractionSummary(json.summary);
      }
      setStatusMessage(
        "CV processed and raw PDF discarded. Please review and confirm each extracted fact below."
      );
    } catch {
      setErrorMessage("Network error while uploading CV.");
    } finally {
      event.target.value = "";
      setBusyAction(null);
    }
  }

  async function handleSaveQuestions(event: React.FormEvent) {
    event.preventDefault();
    setBusyAction("questions");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName,
          senderNameConfirmed: true,
          targetRole,
          preferredCities: splitTags(citiesText),
          preferredSectors: splitTags(sectorsText),
          interestsSummary,
        }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to save preferences.");
        return;
      }
      syncQuestionsFromProfile(json.profile);
      setStatusMessage("Preferences saved and confirmed.");
    } catch {
      setErrorMessage("Network error while saving preferences.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddFact(event: React.FormEvent) {
    event.preventDefault();
    if (!newFactValue.trim()) return;
    setBusyAction("add-fact");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/profile/facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newFactType,
          value: newFactValue,
          confirmed: true,
        }),
      });
      const json = (await res.json()) as {
        fact?: ProfileFactDto;
        error?: string;
      };
      if (!res.ok || !json.fact) {
        setErrorMessage(json.error ?? "Failed to add fact.");
        return;
      }
      const refresh = await fetch("/api/profile");
      const refreshJson = (await refresh.json()) as { profile: ProfileDto | null };
      syncQuestionsFromProfile(refreshJson.profile);
      setNewFactValue("");
      setStatusMessage("Manual fact added.");
    } catch {
      setErrorMessage("Network error while adding fact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleConfirm(fact: ProfileFactDto) {
    setErrorMessage(null);
    const res = await fetch(`/api/profile/facts/${fact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed: !fact.confirmed }),
    });
    const json = (await res.json()) as {
      fact?: ProfileFactDto;
      error?: string;
    };
    if (!res.ok || !json.fact) {
      setErrorMessage(json.error ?? "Failed to update fact.");
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            facts: prev.facts.map((f) => (f.id === fact.id ? json.fact! : f)),
          }
        : prev
    );
  }

  async function handleSaveFactEdit(factId: string) {
    if (!editingFactValue.trim()) return;
    setErrorMessage(null);
    const res = await fetch(`/api/profile/facts/${factId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: editingFactValue, confirmed: true }),
    });
    const json = (await res.json()) as {
      fact?: ProfileFactDto;
      error?: string;
    };
    if (!res.ok || !json.fact) {
      setErrorMessage(json.error ?? "Failed to save fact edit.");
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            facts: prev.facts.map((f) => (f.id === factId ? json.fact! : f)),
          }
        : prev
    );
    setEditingFactId(null);
    setEditingFactValue("");
  }

  async function handleDeleteFact(factId: string) {
    setErrorMessage(null);
    const res = await fetch(`/api/profile/facts/${factId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setErrorMessage(json.error ?? "Failed to delete fact.");
      return;
    }
    setProfile((prev) =>
      prev
        ? { ...prev, facts: prev.facts.filter((f) => f.id !== factId) }
        : prev
    );
  }

  async function handleConfirmAll() {
    setBusyAction("confirm-all");
    setErrorMessage(null);
    try {
      const res = await fetch("/api/profile/facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_all" }),
      });
      if (!res.ok) {
        setErrorMessage("Failed to confirm all facts.");
        return;
      }
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              facts: prev.facts.map((f) => ({ ...f, confirmed: true })),
            }
          : prev
      );
      setStatusMessage("All facts confirmed.");
    } catch {
      setErrorMessage("Network error while confirming facts.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmSenderName() {
    if (!senderName.trim()) {
      setErrorMessage("Please enter your name before confirming.");
      return;
    }
    setBusyAction("sender-name");
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: senderName.trim(),
          confirmed: true,
        }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to confirm your name.");
        return;
      }
      syncQuestionsFromProfile(json.profile);
      setStatusMessage("Sender name confirmed for email sign-offs.");
    } catch {
      setErrorMessage("Network error while confirming sender name.");
    } finally {
      setBusyAction(null);
    }
  }

  const facts = profile?.facts ?? [];
  const confirmedCount = facts.filter((f) => f.confirmed).length;
  const unconfirmedCount = facts.length - confirmedCount;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Step 1 of 4
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Your Background & Preferences
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Upload your CV PDF or enter facts manually, answer 4 quick
              questions, and confirm every fact before we rank Indian startup
              founders by shared background.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleSampleProfile()}
              disabled={busyAction !== null}
              className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busyAction === "sample"
                ? "Loading sample..."
                : "Try with a sample profile"}
            </button>
            {profile && !confirmDeleteOpen && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="rounded-md border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Delete my data
              </button>
            )}
          </div>
        </div>

        {confirmDeleteOpen && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <span>
              Delete your workspace profile, confirmed facts, drafts, and
              tracker history permanently?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleDeleteWorkspace()}
                disabled={busyAction === "delete-ws"}
                className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
              >
                {busyAction === "delete-ws" ? "Deleting..." : "Confirm Delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              1. Upload CV (PDF)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Max 5 MB, text-based PDF. Raw PDF files are discarded immediately
              after extraction and are never stored.
            </p>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Privacy notice before upload:</strong>{" "}
            {aiConfigured
              ? "Extracted CV text is sent to the configured AI provider to pull structured facts (education, companies, skills, projects, interests). Your raw PDF is not saved."
              : "No AI key is configured right now, so extracted CV text is processed locally for common skills without calling an external AI provider. You can add or edit any fact manually below."}
          </div>

          <div>
            <label
              htmlFor="cv-pdf-upload"
              className="block text-sm font-medium text-slate-700"
            >
              Choose CV PDF
            </label>
            <input
              id="cv-pdf-upload"
              type="file"
              accept=".pdf,application/pdf"
              disabled={busyAction !== null}
              onChange={(e) => void handlePdfUpload(e)}
              className="mt-1.5 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-100 disabled:opacity-50"
            />
            {busyAction === "cv" && (
              <p className="mt-2 text-xs text-slate-500">
                Reading PDF and extracting facts...
              </p>
            )}
          </div>

          {extractionSummary && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Extracted <strong>{extractionSummary.extractedCount}</strong>{" "}
              fact(s) ({extractionSummary.usedAi ? "AI extraction" : "local fallback"}
              ).
              {extractionSummary.fallbackReason && (
                <p className="mt-1 text-slate-600">
                  {extractionSummary.fallbackReason}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Your Name & Preferences
          </h2>
          <form onSubmit={handleSaveQuestions} className="mt-3 space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="q-sender-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Your name (used to sign email drafts) *
                </label>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    senderNameConfirmed
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {senderNameConfirmed ? "Confirmed" : "Needs confirmation"}
                </span>
              </div>
              <div className="mt-1 flex gap-2">
                <input
                  id="q-sender-name"
                  required
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    setSenderNameConfirmed(false);
                  }}
                  placeholder="e.g., Kiran Sample"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
                {!senderNameConfirmed && senderName.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleConfirmSenderName()}
                    disabled={busyAction !== null}
                    className="shrink-0 rounded-md border border-emerald-700 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    Confirm Name
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-role"
                className="block text-xs font-medium text-slate-700"
              >
                Target role *
              </label>
              <input
                id="q-role"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Backend / Full-Stack Engineering Intern"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="q-cities"
                className="block text-xs font-medium text-slate-700"
              >
                Preferred cities (comma-separated) *
              </label>
              <input
                id="q-cities"
                required
                value={citiesText}
                onChange={(e) => setCitiesText(e.target.value)}
                placeholder="Bengaluru, Mumbai, Pune"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {CITY_SUGGESTIONS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      const current = splitTags(citiesText);
                      if (
                        !current.some(
                          (c) => c.toLowerCase() === city.toLowerCase()
                        )
                      ) {
                        setCitiesText([...current, city].join(", "));
                      }
                    }}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100"
                  >
                    + {city}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-sectors"
                className="block text-xs font-medium text-slate-700"
              >
                Preferred sectors (comma-separated) *
              </label>
              <input
                id="q-sectors"
                required
                value={sectorsText}
                onChange={(e) => setSectorsText(e.target.value)}
                placeholder="Fintech, SaaS, Edtech"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {SECTOR_SUGGESTIONS.map((sector) => (
                  <button
                    key={sector}
                    type="button"
                    onClick={() => {
                      const current = splitTags(sectorsText);
                      if (
                        !current.some(
                          (s) => s.toLowerCase() === sector.toLowerCase()
                        )
                      ) {
                        setSectorsText([...current, sector].join(", "));
                      }
                    }}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100"
                  >
                    + {sector}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-interests"
                className="block text-xs font-medium text-slate-700"
              >
                Specific interests or themes
              </label>
              <textarea
                id="q-interests"
                rows={2}
                value={interestsSummary}
                onChange={(e) => setInterestsSummary(e.target.value)}
                placeholder="e.g., UPI infrastructure, dev tools, AI workflows"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busyAction !== null}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busyAction === "questions" ? "Saving..." : "Save Preferences"}
            </button>
          </form>
        </section>
      </div>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              3. Confirm or Edit Your Facts ({confirmedCount}/{facts.length}{" "}
              confirmed)
            </h2>
            <p className="text-xs text-slate-600">
              Only confirmed facts are used for founder ranking and email
              drafting.
            </p>
          </div>
          {unconfirmedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleConfirmAll()}
              disabled={busyAction !== null}
              className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Confirm All ({unconfirmedCount})
            </button>
          )}
        </div>

        <form
          onSubmit={handleAddFact}
          className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <div>
            <label
              htmlFor="manual-fact-type"
              className="block text-xs font-medium text-slate-700"
            >
              Fact Type
            </label>
            <select
              id="manual-fact-type"
              value={newFactType}
              onChange={(e) => setNewFactType(e.target.value as FactType)}
              className="mt-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              {factTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-48 flex-1">
            <label
              htmlFor="manual-fact-value"
              className="block text-xs font-medium text-slate-700"
            >
              Add Fact Manually
            </label>
            <input
              id="manual-fact-value"
              value={newFactValue}
              onChange={(e) => setNewFactValue(e.target.value)}
              placeholder="e.g., IIT Delhi, Built Go microservice, PostgreSQL"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busyAction !== null || !newFactValue.trim()}
            className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Add Fact
          </button>
        </form>

        {facts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
            No background facts yet. Upload a PDF CV, add facts manually, or
            click <strong>Try with a sample profile</strong> above.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {facts.map((fact) => (
              <li
                key={fact.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <input
                    id={`confirm-${fact.id}`}
                    type="checkbox"
                    checked={fact.confirmed}
                    onChange={() => void handleToggleConfirm(fact)}
                    aria-label={`Confirm fact ${fact.value}`}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {fact.type}
                  </span>
                  <span className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-500">
                    {fact.source}
                  </span>
                  {editingFactId === fact.id ? (
                    <div className="flex flex-1 gap-2">
                      <input
                        aria-label="Edit fact value"
                        value={editingFactValue}
                        onChange={(e) => setEditingFactValue(e.target.value)}
                        className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveFactEdit(fact.id)}
                        className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFactId(null)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor={`confirm-${fact.id}`}
                      className={`truncate ${
                        fact.confirmed ? "text-slate-900" : "text-slate-600"
                      }`}
                    >
                      {fact.value}
                    </label>
                  )}
                </div>

                {editingFactId !== fact.id && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFactId(fact.id);
                        setEditingFactValue(fact.value);
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFact(fact.id)}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex justify-end border-t border-slate-200 pt-4">
          <Link
            href="/people"
            className="inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Continue to Step 2: Ranked People
          </Link>
        </div>
      </section>
    </div>
  );
}
