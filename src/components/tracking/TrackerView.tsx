"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Step 4 of 4
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Outreach Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track stages, notes, follow-up dates, and history. Sending a test
              email to your own inbox never counts as contacting the founder.
            </p>
          </div>
          <a
            href="/api/tracking/export"
            download="founder-reach-tracker.csv"
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Export CSV (Masked Emails)
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {stages.map((stage) => (
            <div
              key={stage}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3"
            >
              <div className="text-[11px] font-medium text-slate-600">
                {STAGE_LABELS[stage]}
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {data.summary.byStage[stage]}
              </div>
            </div>
          ))}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-[11px] font-medium text-emerald-800">
              Total Contacted
            </div>
            <div className="mt-1 text-xl font-bold text-emerald-900">
              {data.summary.totalContacted}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="tracker-search"
              className="block text-xs font-medium text-slate-700"
            >
              Search
            </label>
            <input
              id="tracker-search"
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search founder, company, or notes..."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="tracker-stage-filter"
              className="block text-xs font-medium text-slate-700"
            >
              Stage
            </label>
            <select
              id="tracker-stage-filter"
              value={stageFilter}
              onChange={(e) => {
                setLoading(true);
                setStageFilter(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="">All stages</option>
              {stages.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading outreach tracker...
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No outreach entries yet. Open{" "}
          <Link href="/people" className="font-semibold underline">
            Ranked People
          </Link>{" "}
          to generate a draft or send a test email first.
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((item) => {
            const rowState = getRowDraftState(item);
            return (
              <article
                key={item.id}
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {item.personName}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          item.currentStage === "test_sent"
                            ? "bg-amber-100 text-amber-900"
                            : item.currentStage === "drafted"
                              ? "bg-slate-100 text-slate-800"
                              : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {STAGE_LABELS[item.currentStage]}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">
                      {item.personRole ?? NOT_ADDED} at{" "}
                      <strong>{item.companyName}</strong> •{" "}
                      {item.companyCity ?? NOT_ADDED}
                    </p>
                    <p className="text-xs text-slate-500">
                      Email: {item.maskedEmail ?? NOT_ADDED}
                      {item.emailStatus ? ` (${item.emailStatus})` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(item.currentStage === "drafted" ||
                      item.currentStage === "test_sent") && (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => {
                          updateRowState(item, { currentStage: "contacted" });
                          void saveItem(item.id, {
                            currentStage: "contacted",
                            notes: rowState.notes || null,
                            followUpDate: rowState.followUpDate || null,
                          });
                        }}
                        className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Mark Contacted
                      </button>
                    )}
                    <Link
                      href={`/people/${item.personId}`}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open Profile & Draft
                    </Link>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor={`stage-${item.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Stage
                    </label>
                    <select
                      id={`stage-${item.id}`}
                      value={rowState.currentStage}
                      onChange={(e) =>
                        updateRowState(item, {
                          currentStage: e.target.value as OutreachStage,
                        })
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      {stages.map((s) => (
                        <option key={s} value={s}>
                          {STAGE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`followup-${item.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Follow-up Date
                    </label>
                    <input
                      id={`followup-${item.id}`}
                      type="date"
                      value={rowState.followUpDate}
                      onChange={(e) =>
                        updateRowState(item, { followUpDate: e.target.value })
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`notes-${item.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Notes
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id={`notes-${item.id}`}
                        value={rowState.notes}
                        onChange={(e) =>
                          updateRowState(item, { notes: e.target.value })
                        }
                        placeholder="Add outreach notes..."
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() =>
                          void saveItem(item.id, {
                            currentStage: rowState.currentStage,
                            notes: rowState.notes.trim() || null,
                            followUpDate: rowState.followUpDate || null,
                          })
                        }
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        {savingId === item.id ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="text-xs font-semibold text-slate-700">
                    History ({item.events.length})
                  </div>
                  {item.events.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No events recorded yet.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                      {item.events.slice(0, 6).map((ev) => (
                        <li key={ev.id}>
                          <span className="font-mono text-[11px] text-slate-400">
                            {new Date(ev.createdAt).toLocaleString()}
                          </span>{" "}
                          — <strong>{ev.eventType}</strong>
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
      )}

      <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
        <span>
          Page {data.page} of {data.totalPages} ({data.total} total)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={data.page <= 1 || loading}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={data.page >= data.totalPages || loading}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.min(data.totalPages, p + 1));
            }}
            className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
