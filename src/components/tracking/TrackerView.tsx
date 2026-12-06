"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type {
  OutreachItemDto,
  OutreachStage,
  TrackerSummaryDto,
} from "@/modules/tracking";

interface TrackerResponse {
  items: OutreachItemDto[];
  summary: TrackerSummaryDto;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface TrackerViewProps {
  initialData: TrackerResponse;
  stages: OutreachStage[];
}

const STAGE_LABELS: Record<OutreachStage, string> = {
  drafted: "Drafted",
  test_sent: "Test Sent (Not Contacted)",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  closed: "Closed",
};

const NOT_ADDED = "Not added";

function formatEventTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function stageBadgeVariant(
  stage: OutreachStage
): "warning" | "neutral" | "accent" | "success" {
  if (stage === "test_sent") return "warning";
  if (stage === "drafted") return "neutral";
  if (stage === "contacted") return "accent";
  if (stage === "replied" || stage === "meeting") return "success";
  return "neutral";
}

export function TrackerView({ initialData, stages }: TrackerViewProps) {
  const [data, setData] = useState<TrackerResponse>(initialData);
  const [stageFilter, setStageFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [edits, setEdits] = useState<
    Record<
      string,
      { currentStage: OutreachStage; notes: string; followUpDate: string }
    >
  >({});

  useEffect(() => {
    let active = true;

    async function load() {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
        ...(stageFilter ? { stage: stageFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      try {
        const res = await fetch(`/api/tracking?${params.toString()}`);
        const json = (await res.json()) as TrackerResponse & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error ?? "Failed to load tracker.");
          return;
        }
        setError(null);
        setData(json);
      } catch {
        if (active) setError("Network error while loading tracker.");
      } finally {
        if (active) setLoading(false);
      }
    }

    if (
      refreshTick === 0 &&
      stageFilter === "" &&
      search === "" &&
      page === 1
    ) {
      return;
    }

    void load();
    return () => {
      active = false;
    };
  }, [page, refreshTick, search, stageFilter]);

  function getRowDraftState(item: OutreachItemDto) {
    return (
      edits[item.id] ?? {
        currentStage: item.currentStage,
        notes: item.notes ?? "",
        followUpDate: item.followUpDate ?? "",
      }
    );
  }

  function updateRowState(
    item: OutreachItemDto,
    patch: Partial<{
      currentStage: OutreachStage;
      notes: string;
      followUpDate: string;
    }>
  ) {
    const current = getRowDraftState(item);
    setEdits((prev) => ({
      ...prev,
      [item.id]: { ...current, ...patch },
    }));
  }

  async function saveItem(
    itemId: string,
    payload: {
      currentStage?: OutreachStage;
      notes?: string | null;
      followUpDate?: string | null;
    }
  ) {
    setSavingId(itemId);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/tracking/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        item?: OutreachItemDto;
        error?: string;
      };
      if (!res.ok || !json.item) {
        setError(json.error ?? "Failed to update outreach status.");
        return;
      }
      setStatusMessage("Tracker entry updated.");
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch {
      setError("Network error while updating outreach status.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Step 4 of 4
              </p>
              <h1 className="font-display text-3xl font-normal tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Outreach Tracker
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-muted)]">
                Track stages, notes, follow-up dates, and history. Sending a
                test email to your own inbox never counts as contacting the
                founder.
              </p>
            </div>
            <a
              href="/api/tracking/export"
              download="founder-reach-tracker.csv"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Export CSV (Masked Emails)
            </a>
          </div>
          <Progress value={100} label="Step 4 of 4 progress" className="mt-4" />
        </CardHeader>

        {/* Stage counters as a row of soft cards */}
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {stages.map((stage) => (
              <div
                key={stage}
                className="rounded-[16px] bg-[var(--bg-section)] p-4"
              >
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  {STAGE_LABELS[stage]}
                </div>
                <div className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)]">
                  {data.summary.byStage[stage]}
                </div>
              </div>
            ))}
            <div className="rounded-[16px] bg-[var(--accent-tint)] p-4">
              <div className="text-xs font-medium text-[var(--accent-tint-text)]">
                Total Contacted
              </div>
              <div className="mt-1.5 text-2xl font-semibold text-[var(--accent-tint-text)]">
                {data.summary.totalContacted}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter bar */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div className="sm:col-span-2">
              <label
                htmlFor="tracker-search"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Search
              </label>
              <Input
                id="tracker-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setLoading(true);
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search founder, company, or notes..."
              />
            </div>
            <div>
              <label
                htmlFor="tracker-stage-filter"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Stage
              </label>
              <Select
                id="tracker-stage-filter"
                value={stageFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStageFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All stages</option>
                {stages.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[12px] border border-[var(--accent)]/20 bg-[var(--accent-tint)] px-4 py-3 text-sm text-[var(--accent-tint-text)]"
        >
          {statusMessage}
        </div>
      )}

      {loading ? (
        <Card role="status" aria-live="polite">
          <CardContent className="space-y-4 p-6">
            <span className="sr-only">Loading outreach tracker...</span>
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="space-y-3 border-b border-[var(--border-hairline)] pb-4 last:border-b-0 last:pb-0"
              >
                <div className="fr-skeleton h-5 w-52 rounded-lg" />
                <div className="fr-skeleton h-12 w-full rounded-[12px]" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : data.items.length === 0 ? (
        <Card className="border border-dashed border-[var(--border-hairline)] shadow-none">
          <CardContent className="p-10 text-center text-sm text-[var(--text-muted)]">
            No outreach entries yet. Open{" "}
            <Link
              href="/people"
              className="font-semibold text-[var(--accent)] underline underline-offset-4"
            >
              Ranked People
            </Link>{" "}
            to generate a draft or send a test email first.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="divide-y divide-[var(--border-hairline)]">
            {data.items.map((item) => {
              const rowState = getRowDraftState(item);
              return (
                <article
                  key={item.id}
                  className="space-y-5 p-5 sm:p-8"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                          {item.personName}
                        </h2>
                        <Badge variant={stageBadgeVariant(item.currentStage)}>
                          {STAGE_LABELS[item.currentStage]}
                        </Badge>
                      </div>
                      <p className="text-sm text-[var(--text-muted)]">
                        {item.personRole ?? NOT_ADDED} at{" "}
                        <strong className="font-semibold text-[var(--text-primary)]">
                          {item.companyName}
                        </strong>{" "}
                        · {item.companyCity ?? NOT_ADDED}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Email: {item.maskedEmail ?? NOT_ADDED}
                        {item.emailStatus ? ` (${item.emailStatus})` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(item.currentStage === "drafted" ||
                        item.currentStage === "test_sent") && (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={savingId === item.id}
                          onClick={() => {
                            updateRowState(item, { currentStage: "contacted" });
                            void saveItem(item.id, {
                              currentStage: "contacted",
                              notes: rowState.notes || null,
                              followUpDate: rowState.followUpDate || null,
                            });
                          }}
                        >
                          Mark Contacted
                        </Button>
                      )}
                      <Link
                        href={`/people/${item.personId}`}
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <span>Open Profile &amp; Draft</span>
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
                    <div>
                      <label
                        htmlFor={`stage-${item.id}`}
                        className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
                      >
                        Stage
                      </label>
                      <Select
                        id={`stage-${item.id}`}
                        value={rowState.currentStage}
                        onChange={(e) =>
                          updateRowState(item, {
                            currentStage: e.target.value as OutreachStage,
                          })
                        }
                      >
                        {stages.map((s) => (
                          <option key={s} value={s}>
                            {STAGE_LABELS[s]}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div>
                      <label
                        htmlFor={`followup-${item.id}`}
                        className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
                      >
                        Follow-up Date
                      </label>
                      <Input
                        id={`followup-${item.id}`}
                        type="date"
                        value={rowState.followUpDate}
                        onChange={(e) =>
                          updateRowState(item, { followUpDate: e.target.value })
                        }
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`notes-${item.id}`}
                        className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
                      >
                        Notes
                      </label>
                      <div className="flex gap-2">
                        <Input
                          id={`notes-${item.id}`}
                          value={rowState.notes}
                          onChange={(e) =>
                            updateRowState(item, { notes: e.target.value })
                          }
                          placeholder="Add outreach notes..."
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={savingId === item.id}
                          onClick={() =>
                            void saveItem(item.id, {
                              currentStage: rowState.currentStage,
                              notes: rowState.notes.trim() || null,
                              followUpDate: rowState.followUpDate || null,
                            })
                          }
                          className="shrink-0"
                        >
                          {savingId === item.id ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[12px] bg-[var(--bg-section)] p-3.5">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      History ({item.events.length})
                    </div>
                    {item.events.length === 0 ? (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        No events recorded yet.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-muted)]">
                        {item.events.slice(0, 6).map((ev) => (
                          <li key={ev.id}>
                            <span className="font-mono text-[11px] opacity-80">
                              {formatEventTimestamp(ev.createdAt)}
                            </span>{" "}
                            —{" "}
                            <strong className="text-[var(--text-primary)]">
                              {ev.eventType}
                            </strong>
                            {ev.fromStage || ev.toStage
                              ? ` (${ev.fromStage ?? "start"} → ${ev.toStage ?? "end"})`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5 text-sm text-[var(--text-muted)]">
        <span>
          Page {data.page} of {data.totalPages} ({data.total} total)
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={data.page <= 1 || loading}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={data.page >= data.totalPages || loading}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.min(data.totalPages, p + 1));
            }}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
