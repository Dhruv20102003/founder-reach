"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Badge, Chip } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type {
  CvExtractionSummary,
  FactType,
  ProfileDto,
  ProfileFactDto,
} from "@/modules/profile";

interface BackgroundWorkspaceProps {
  profile: ProfileDto | null;
  onProfileChange: (next: ProfileDto | null) => void;
  aiConfigured: boolean;
  factTypes: FactType[];
  externalStatusMessage?: string | null;
  externalErrorMessage?: string | null;
  onClearExternalMessages?: () => void;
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

function toggleTag(currentInput: string, tag: string): string {
  const items = splitTags(currentInput);
  const exists = items.some((i) => i.toLowerCase() === tag.toLowerCase());
  if (exists) {
    return items.filter((i) => i.toLowerCase() !== tag.toLowerCase()).join(", ");
  }
  return [...items, tag].join(", ");
}

export function BackgroundWorkspace({
  profile,
  onProfileChange,
  aiConfigured,
  factTypes,
  externalStatusMessage,
  externalErrorMessage,
  onClearExternalMessages,
}: BackgroundWorkspaceProps) {
  const [senderName, setSenderName] = useState(profile?.senderName ?? "");
  const [senderNameConfirmed, setSenderNameConfirmed] = useState(
    profile?.senderNameConfirmed ?? false
  );
  const [targetRole, setTargetRole] = useState(profile?.targetRole ?? "");
  const [citiesText, setCitiesText] = useState(
    profile?.preferredCities.join(", ") ?? ""
  );
  const [sectorsText, setSectorsText] = useState(
    profile?.preferredSectors.join(", ") ?? ""
  );
  const [interestsSummary, setInterestsSummary] = useState(
    profile?.interestsSummary ?? ""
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
    onProfileChange(next);
    setSenderName(next?.senderName ?? "");
    setSenderNameConfirmed(next?.senderNameConfirmed ?? false);
    setTargetRole(next?.targetRole ?? "");
    setCitiesText(next?.preferredCities.join(", ") ?? "");
    setSectorsText(next?.preferredSectors.join(", ") ?? "");
    setInterestsSummary(next?.interestsSummary ?? "");
  }

  function resetMessages() {
    setErrorMessage(null);
    setStatusMessage(null);
    onClearExternalMessages?.();
  }

  async function handleDeleteWorkspace() {
    setBusyAction("delete-ws");
    resetMessages();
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
    resetMessages();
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
        setErrorMessage(json.error ?? "Failed to process PDF.");
        return;
      }
      syncQuestionsFromProfile(json.profile);
      setExtractionSummary(json.summary ?? null);
      setStatusMessage(
        "CV processed. Confirm your extracted name and facts below before continuing."
      );
    } catch {
      setErrorMessage("Network error while uploading CV.");
    } finally {
      setBusyAction(null);
      event.target.value = "";
    }
  }

  async function handleSaveQuestions(event: React.FormEvent) {
    event.preventDefault();
    setBusyAction("questions");
    resetMessages();
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: senderName.trim() || undefined,
          confirmSenderName: Boolean(senderName.trim()),
          targetRole,
          preferredCities: splitTags(citiesText),
          preferredSectors: splitTags(sectorsText),
          interestsSummary: interestsSummary.trim() || undefined,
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
      setStatusMessage("Name and preferences saved and confirmed.");
    } catch {
      setErrorMessage("Network error while saving preferences.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmSenderName() {
    if (!senderName.trim()) return;
    setBusyAction("confirm-name");
    resetMessages();
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: senderName.trim(),
          confirmSenderName: true,
        }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to confirm sender name.");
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

  async function handleAddFact(event: React.FormEvent) {
    event.preventDefault();
    if (!newFactValue.trim()) return;
    setBusyAction("add-fact");
    resetMessages();
    try {
      const res = await fetch("/api/profile/facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newFactType,
          value: newFactValue.trim(),
          confirmed: true,
        }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to add fact.");
        return;
      }
      onProfileChange(json.profile);
      setNewFactValue("");
      setStatusMessage("Confirmed fact added.");
    } catch {
      setErrorMessage("Network error while adding fact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleConfirm(fact: ProfileFactDto) {
    setBusyAction(`toggle-${fact.id}`);
    resetMessages();
    try {
      const res = await fetch(`/api/profile/facts/${fact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: !fact.confirmed }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to update fact confirmation.");
        return;
      }
      onProfileChange(json.profile);
    } catch {
      setErrorMessage("Network error while updating fact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveFactEdit(factId: string) {
    if (!editingFactValue.trim()) return;
    setBusyAction(`edit-${factId}`);
    resetMessages();
    try {
      const res = await fetch(`/api/profile/facts/${factId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: editingFactValue.trim(),
          confirmed: true,
        }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to edit fact.");
        return;
      }
      onProfileChange(json.profile);
      setEditingFactId(null);
      setEditingFactValue("");
      setStatusMessage("Fact updated and confirmed.");
    } catch {
      setErrorMessage("Network error while editing fact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteFact(factId: string) {
    setBusyAction(`delete-${factId}`);
    resetMessages();
    try {
      const res = await fetch(`/api/profile/facts/${factId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to delete fact.");
        return;
      }
      onProfileChange(json.profile);
    } catch {
      setErrorMessage("Network error while deleting fact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmAll() {
    setBusyAction("confirm-all");
    resetMessages();
    try {
      const res = await fetch("/api/profile/facts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmAll: true }),
      });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error ?? "Failed to confirm all facts.");
        return;
      }
      onProfileChange(json.profile);
      setStatusMessage("All extracted facts confirmed.");
    } catch {
      setErrorMessage("Network error while confirming all facts.");
    } finally {
      setBusyAction(null);
    }
  }

  const facts = profile?.facts ?? [];
  const confirmedCount = facts.filter((f) => f.confirmed).length;
  const unconfirmedCount = facts.length - confirmedCount;
  const displayedError = errorMessage ?? externalErrorMessage;
  const displayedStatus = statusMessage ?? externalStatusMessage;
  const selectedCities = splitTags(citiesText).map((c) => c.toLowerCase());
  const selectedSectors = splitTags(sectorsText).map((s) => s.toLowerCase());

  return (
    <Card>
      <CardHeader className="border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              Step 1 of 4
            </p>
            <CardTitle className="font-display text-3xl font-normal sm:text-4xl">
              Your Background &amp; Preferences
            </CardTitle>
            <p className="max-w-xl text-sm text-[var(--text-muted)]">
              Upload your CV PDF or add facts directly, set your target role and
              cities, and confirm each fact before ranking founders.
            </p>
          </div>
          {profile && !confirmDeleteOpen && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Delete my data
            </Button>
          )}
        </div>

        <Progress
          value={25}
          label="Step 1 of 4 progress"
          className="mt-4"
        />

        {confirmDeleteOpen && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] p-4 text-sm text-[var(--danger)]">
            <span>
              Delete your workspace profile, confirmed facts, drafts, and
              tracker history permanently?
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => void handleDeleteWorkspace()}
                disabled={busyAction === "delete-ws"}
              >
                {busyAction === "delete-ws" ? "Deleting..." : "Confirm Delete"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDeleteOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-10 pt-6 sm:pt-8">
        {displayedError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-4 py-3 text-sm text-[var(--danger)]"
          >
            {displayedError}
          </div>
        )}

        {displayedStatus && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[12px] border border-[var(--accent)]/20 bg-[var(--accent-tint)] px-4 py-3 text-sm text-[var(--accent-tint-text)]"
          >
            {displayedStatus}
          </div>
        )}

        {/* Section 1: CV Upload */}
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              1. Upload CV (PDF)
            </h3>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Max 5 MB, text-based PDF. Raw PDF files are discarded immediately
              after extraction and are never stored.
            </p>
          </div>

          <div className="rounded-[12px] border border-[var(--accent)]/15 bg-[var(--accent-tint)]/55 p-4 text-xs leading-relaxed text-[var(--text-primary)]">
            <strong>Privacy notice before upload:</strong>{" "}
            {aiConfigured
              ? "Extracted CV text is sent to the configured AI provider to pull structured facts (education, companies, skills, projects, interests). Your raw PDF is not saved."
              : "No AI key is configured right now, so extracted CV text is processed locally for common skills without calling an external AI provider. You can add or edit any fact manually below."}
          </div>

          <div>
            <label
              htmlFor="cv-pdf-upload"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Choose CV PDF
            </label>
            <input
              id="cv-pdf-upload"
              type="file"
              accept=".pdf,application/pdf"
              disabled={busyAction !== null}
              onChange={(e) => void handlePdfUpload(e)}
              className="block w-full rounded-[12px] border border-[var(--border-hairline)] bg-white p-2 text-sm text-[var(--text-muted)] file:mr-4 file:min-h-9 file:cursor-pointer file:rounded-full file:border file:border-[var(--border-hairline)] file:bg-[var(--bg-section)] file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)] hover:file:bg-[var(--accent-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:opacity-50"
            />
            {busyAction === "cv" && (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Reading PDF and extracting facts...
              </p>
            )}
          </div>

          {extractionSummary && (
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-section)] p-4 text-xs text-[var(--text-primary)]">
              Extracted <strong>{extractionSummary.extractedCount}</strong>{" "}
              fact(s) ({extractionSummary.usedAi ? "AI extraction" : "local fallback"}
              ).
              {extractionSummary.fallbackReason && (
                <p className="mt-1 text-[var(--text-muted)]">
                  {extractionSummary.fallbackReason}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Section 2: Name & Preferences */}
        <div className="border-t border-[var(--border-hairline)] pt-8">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            2. Your Name &amp; Preferences
          </h3>
          <form onSubmit={handleSaveQuestions} className="mt-4 space-y-5">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="q-sender-name"
                  className="text-sm font-medium text-[var(--text-primary)]"
                >
                  Your name (used to sign email drafts) *
                </label>
                <Badge variant={senderNameConfirmed ? "success" : "warning"}>
                  {senderNameConfirmed ? "Confirmed" : "Needs confirmation"}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <Input
                  id="q-sender-name"
                  required
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    setSenderNameConfirmed(false);
                  }}
                  placeholder="e.g., Kiran Sample"
                />
                {!senderNameConfirmed && senderName.trim() && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void handleConfirmSenderName()}
                    disabled={busyAction !== null}
                    className="shrink-0"
                  >
                    Confirm Name
                  </Button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-role"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                Target role *
              </label>
              <Input
                id="q-role"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Backend / Full-Stack Engineering Intern"
              />
            </div>

            <div>
              <label
                htmlFor="q-cities"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                Preferred cities (comma-separated) *
              </label>
              <Input
                id="q-cities"
                required
                value={citiesText}
                onChange={(e) => setCitiesText(e.target.value)}
                placeholder="Bengaluru, Mumbai, Pune"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {CITY_SUGGESTIONS.map((city) => (
                  <Chip
                    key={city}
                    selected={selectedCities.includes(city.toLowerCase())}
                    onClick={() => setCitiesText(toggleTag(citiesText, city))}
                  >
                    {city}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-sectors"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                Preferred sectors (comma-separated) *
              </label>
              <Input
                id="q-sectors"
                required
                value={sectorsText}
                onChange={(e) => setSectorsText(e.target.value)}
                placeholder="Fintech, SaaS, Edtech"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SECTOR_SUGGESTIONS.map((sector) => (
                  <Chip
                    key={sector}
                    selected={selectedSectors.includes(sector.toLowerCase())}
                    onClick={() =>
                      setSectorsText(toggleTag(sectorsText, sector))
                    }
                  >
                    {sector}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="q-interests"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                Specific interests or themes
              </label>
              <Textarea
                id="q-interests"
                rows={2}
                value={interestsSummary}
                onChange={(e) => setInterestsSummary(e.target.value)}
                placeholder="e.g., UPI infrastructure, dev tools, AI workflows"
              />
            </div>

            <div>
              <Button
                type="submit"
                disabled={busyAction !== null}
                withArrow
              >
                {busyAction === "questions" ? "Saving..." : "Save Preferences"}
              </Button>
            </div>
          </form>
        </div>

        {/* Section 3: Confirm or Edit Facts */}
        <div className="space-y-5 border-t border-[var(--border-hairline)] pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                3. Confirm or Edit Your Facts ({confirmedCount}/{facts.length}{" "}
                confirmed)
              </h3>
              <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                Only confirmed facts are used for founder ranking and email
                drafting.
              </p>
            </div>
            {unconfirmedCount > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleConfirmAll()}
                disabled={busyAction !== null}
              >
                Confirm All ({unconfirmedCount})
              </Button>
            )}
          </div>

          <form
            onSubmit={handleAddFact}
            className="grid gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-section)] p-4 sm:grid-cols-[150px_1fr_auto] sm:items-end"
          >
            <div>
              <label
                htmlFor="manual-fact-type"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Fact Type
              </label>
              <Select
                id="manual-fact-type"
                value={newFactType}
                onChange={(e) => setNewFactType(e.target.value as FactType)}
              >
                {factTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label
                htmlFor="manual-fact-value"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Add Fact Manually
              </label>
              <Input
                id="manual-fact-value"
                value={newFactValue}
                onChange={(e) => setNewFactValue(e.target.value)}
                placeholder="e.g., IIT Delhi, Built Go microservice, PostgreSQL"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              disabled={busyAction !== null || !newFactValue.trim()}
            >
              Add Fact
            </Button>
          </form>

          {facts.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--border-hairline)] p-8 text-center text-sm text-[var(--text-muted)]">
              No background facts yet. Upload a PDF CV, add facts manually, or
              use the sample profile option in the hero above.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {facts.map((fact) => (
                <li
                  key={fact.id}
                  className="flex flex-col gap-2.5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <input
                      id={`confirm-${fact.id}`}
                      type="checkbox"
                      checked={fact.confirmed}
                      onChange={() => void handleToggleConfirm(fact)}
                      aria-label={`Confirm fact ${fact.value}`}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-[var(--border-hairline)] accent-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:mt-0"
                    />
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <Badge variant="neutral">{fact.type}</Badge>
                      <Badge variant="accent">{fact.source}</Badge>
                      {editingFactId === fact.id ? (
                        <div className="flex w-full flex-wrap gap-2 pt-1 sm:w-auto sm:flex-1 sm:pt-0">
                          <Input
                            aria-label="Edit fact value"
                            value={editingFactValue}
                            onChange={(e) => setEditingFactValue(e.target.value)}
                            className="h-10 min-w-[180px] flex-1"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleSaveFactEdit(fact.id)}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingFactId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <label
                          htmlFor={`confirm-${fact.id}`}
                          className={`min-w-0 basis-full cursor-pointer break-words leading-snug sm:basis-auto sm:flex-1 ${
                            fact.confirmed
                              ? "text-[var(--text-primary)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {fact.value}
                        </label>
                      )}
                    </div>
                  </div>

                  {editingFactId !== fact.id && (
                    <div className="flex shrink-0 gap-2 pl-8 sm:pl-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingFactId(fact.id);
                          setEditingFactValue(fact.value);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDeleteFact(fact.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-end border-t border-[var(--border-hairline)] pt-6">
            <Link
              href="/people"
              className={buttonVariants({ variant: "primary" })}
            >
              <span>Continue to Step 2: Ranked People</span>
              <ArrowRight
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none"
              />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
