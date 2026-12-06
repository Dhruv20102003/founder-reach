"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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

function emailStatusVariant(
  status: string | null
): "success" | "accent" | "warning" | "neutral" {
  const s = (status ?? "").toLowerCase();
  if (s === "verified" || s === "valid") return "success";
  if (s === "likely" || s === "mx_ok") return "accent";
  if (s === "unverified" || s === "unknown") return "warning";
  return "neutral";
}

export function RankedPeopleView({ initialData }: RankedPeopleViewProps) {
  const [data, setData] = useState<MatchesResponse>(initialData);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [sector, setSector] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Section 6: do not replay row reveal animation when filters/pagination change
  const [hasFiltered, setHasFiltered] = useState(false);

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
    setHasFiltered(true);
    setSearch("");
    setCity("");
    setSector("");
    setPage(1);
    setData(initialData);
    setError(null);
    setLoading(false);
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Step 2 of 4
              </p>
              <h1 className="font-display text-3xl font-normal tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Ranked Founders
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-muted)]">
                Ranked deterministically from your confirmed background facts
                and stored startup directory data.
              </p>
            </div>
            <Link
              href="/"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Edit Background
            </Link>
          </div>
          <Progress value={50} label="Step 2 of 4 progress" className="mt-4" />
        </CardHeader>

        {!data.hasConfirmedFacts && (
          <CardContent className="pt-0">
            <div className="rounded-[12px] border border-[var(--accent)]/20 bg-[var(--accent-tint)]/60 p-4 text-sm text-[var(--text-primary)]">
              You do not have confirmed background facts yet.{" "}
              <Link
                href="/"
                className="font-semibold text-[var(--accent)] underline underline-offset-4"
              >
                Go to Step 1
              </Link>{" "}
              to upload your CV, answer the 4 questions, or try the sample
              profile to rank founders by overlap.
            </div>
          </CardContent>
        )}
      </Card>

      {/* Slim single filter bar */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-6">
              <label
                htmlFor="people-search"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Search
              </label>
              <Input
                id="people-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setHasFiltered(true);
                  setLoading(true);
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Founder, company, role, tech stack..."
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="people-city"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                City
              </label>
              <Select
                id="people-city"
                value={city}
                onChange={(e) => {
                  setHasFiltered(true);
                  setLoading(true);
                  setCity(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All cities</option>
                {data.availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="people-sector"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Sector
              </label>
              <Select
                id="people-sector"
                value={sector}
                onChange={(e) => {
                  setHasFiltered(true);
                  setLoading(true);
                  setSector(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All sectors</option>
                {data.availableSectors.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {(search || city || sector) && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="cursor-pointer text-xs font-medium text-[var(--accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 rounded"
              >
                Clear filters
              </button>
            </div>
          )}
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

      {loading ? (
        <Card role="status" aria-live="polite">
          <CardContent className="space-y-4 p-6">
            <span className="sr-only">Ranking founders...</span>
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4 last:border-b-0 last:pb-0"
              >
                <div className="flex-1 space-y-2">
                  <div className="fr-skeleton h-5 w-48 rounded-lg" />
                  <div className="fr-skeleton h-4 w-72 rounded-lg" />
                </div>
                <div className="fr-skeleton h-8 w-20 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : data.items.length === 0 ? (
        <Card className="border border-dashed border-[var(--border-hairline)] shadow-none">
          <CardContent className="p-10 text-center text-sm text-[var(--text-muted)]">
            No founders match these filters yet. If the directory is empty,
            import a CSV from{" "}
            <Link
              href="/admin"
              className="font-semibold text-[var(--accent)] underline underline-offset-4"
            >
              Admin
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        /* Single-column list of rows inside one calm white card */
        <Card>
          <div className="divide-y divide-[var(--border-hairline)]">
            {data.items.map((person, index) => {
              const rank = (data.page - 1) * data.pageSize + index + 1;
              const topReason = person.reasons[0]?.reason;
              return (
                <Reveal
                  key={person.personId}
                  delayMs={index < 6 ? index * 60 : 0}
                  disabled={hasFiltered}
                >
                  <article className="fr-hover-lift flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-section)] text-xs font-semibold text-[var(--text-muted)]"
                      >
                        {String(rank).padStart(2, "0")}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base font-semibold text-[var(--text-primary)]">
                            {person.personName}
                          </h2>
                          <span className="text-sm text-[var(--text-muted)]">
                            {person.personRole ?? NOT_ADDED} at{" "}
                            <strong className="font-semibold text-[var(--text-primary)]">
                              {person.companyName}
                            </strong>
                          </span>
                        </div>

                        <p className="text-sm text-[var(--text-muted)]">
                          {topReason
                            ? topReason
                            : person.companyOneLineProduct
                              ? `${person.companyOneLineProduct} (no direct overlap yet)`
                              : "No direct overlap with confirmed facts yet."}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[var(--text-muted)]">
                          <span>{person.companyCity ?? NOT_ADDED}</span>
                          <span aria-hidden="true">·</span>
                          <span>{person.companySector ?? NOT_ADDED}</span>
                          {person.maskedEmail && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px]">
                                {person.maskedEmail}
                              </span>
                            </>
                          )}
                          {person.emailStatus && (
                            <Badge variant={emailStatusVariant(person.emailStatus)}>
                              Email: {person.emailStatus}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <Badge
                        variant={person.score > 0 ? "accent" : "neutral"}
                      >
                        {person.score} pts
                      </Badge>

                      <Link
                        href={`/people/${person.personId}`}
                        className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                      >
                        <span>
                          View<span className="sr-only"> Profile</span>
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none"
                        />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5 text-sm text-[var(--text-muted)]">
        <span>
          Showing page {data.page} of {data.totalPages} ({data.total} total)
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={data.page <= 1 || loading}
            onClick={() => {
              setHasFiltered(true);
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
              setHasFiltered(true);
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
