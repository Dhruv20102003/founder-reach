"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { RankedPersonDto } from "@/modules/matching";

interface MatchesResponse {
  items: RankedPersonDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasConfirmedFacts: boolean;
  availableCities: string[];
  availableSectors: string[];
}

interface RankedPeopleViewProps {
  initialData: MatchesResponse;
}

const NOT_ADDED = "Not added";

export function RankedPeopleView({ initialData }: RankedPeopleViewProps) {
  const [data, setData] = useState<MatchesResponse>(initialData);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [sector, setSector] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(city ? { city } : {}),
        ...(sector ? { sector } : {}),
      });

      try {
        const res = await fetch(`/api/matches?${params.toString()}`);
        const json = (await res.json()) as MatchesResponse & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error ?? "Failed to load ranked founders.");
          return;
        }
        setError(null);
        setData(json);
      } catch {
        if (active) setError("Network error while loading ranked founders.");
      } finally {
        if (active) setLoading(false);
      }
    }

    if (search === "" && city === "" && sector === "" && page === 1) {
      return;
    }

    void load();
    return () => {
      active = false;
    };
  }, [city, page, search, sector]);

  function handleResetFilters() {
    setSearch("");
    setCity("");
    setSector("");
    setPage(1);
    setData(initialData);
    setError(null);
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Step 2 of 4
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Ranked Founders
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Ranked deterministically from your confirmed background facts and
              stored startup data.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit Background
          </Link>
        </div>

        {!data.hasConfirmedFacts && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            You do not have confirmed background facts yet.{" "}
            <Link href="/" className="font-semibold underline">
              Go to Step 1
            </Link>{" "}
            to upload your CV, answer the 4 questions, or try the sample profile
            to rank founders by overlap.
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="people-search"
              className="block text-xs font-medium text-slate-700"
            >
              Search
            </label>
            <input
              id="people-search"
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Founder, company, role, tech stack..."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="people-city"
              className="block text-xs font-medium text-slate-700"
            >
              City
            </label>
            <select
              id="people-city"
              value={city}
              onChange={(e) => {
                setLoading(true);
                setCity(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="">All cities</option>
              {data.availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="people-sector"
              className="block text-xs font-medium text-slate-700"
            >
              Sector
            </label>
            <select
              id="people-sector"
              value={sector}
              onChange={(e) => {
                setLoading(true);
                setSector(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="">All sectors</option>
              {data.availableSectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(search || city || sector) && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Ranking founders...
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No founders match these filters yet. If the directory is empty, import
          a CSV from{" "}
          <Link href="/admin" className="font-semibold underline">
            Admin
          </Link>
          .
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((person) => (
            <article
              key={person.personId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {person.personName}
                    </h2>
                    <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                      {person.score} pts
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    {person.personRole ?? NOT_ADDED} at{" "}
                    <strong className="font-medium text-slate-800">
                      {person.companyName}
                    </strong>
                  </p>
                </div>

                <Link
                  href={`/people/${person.personId}`}
                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  View Profile
                </Link>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>City: {person.companyCity ?? NOT_ADDED}</span>
                <span>Sector: {person.companySector ?? NOT_ADDED}</span>
                <span>Tech Stack: {person.companyTechStack ?? NOT_ADDED}</span>
                <span>
                  Email: {person.maskedEmail ?? NOT_ADDED}
                  {person.emailStatus ? ` (${person.emailStatus})` : ""}
                </span>
              </div>

              {person.companyOneLineProduct && (
                <p className="mt-2 text-sm text-slate-700">
                  {person.companyOneLineProduct}
                </p>
              )}

              <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                {person.reasons.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No direct overlap with confirmed facts yet.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700">
                    {person.reasons.map((r) => (
                      <li key={r.signalId}>
                        <span className="font-semibold text-emerald-700">
                          +{r.points}
                        </span>{" "}
                        {r.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
        <span>
          Showing page {data.page} of {data.totalPages} ({data.total} total)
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
