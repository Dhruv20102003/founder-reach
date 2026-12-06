"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import type {
  AdminCompanyDto,
  AdminDirectoryPersonDto,
  EmailStatus,
} from "@/modules/directory";
import { AdminCsvImporter } from "./AdminCsvImporter";

interface AdminDirectoryManagerProps {
  emailStatuses: EmailStatus[];
  onSignedOut: () => void;
}

const NOT_ADDED = "Not added";

export function AdminDirectoryManager({
  emailStatuses,
  onSignedOut,
}: AdminDirectoryManagerProps) {
  const [tab, setTab] = useState<"people" | "companies">("people");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [companies, setCompanies] = useState<AdminCompanyDto[]>([]);
  const [allCompanies, setAllCompanies] = useState<AdminCompanyDto[]>([]);
  const [companiesTotalPages, setCompaniesTotalPages] = useState(1);

  const [people, setPeople] = useState<AdminDirectoryPersonDto[]>([]);
  const [peopleTotalPages, setPeopleTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: "",
    website: "",
    city: "",
    sector: "",
    techStack: "",
    oneLineProduct: "",
    whyChosen: "",
    sourceUrl: "",
  });

  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [personForm, setPersonForm] = useState({
    companyId: "",
    name: "",
    role: "",
    background: "",
    experience: "",
    education: "",
    sourceUrl: "",
    email: "",
    emailStatus: "imported_unverified" as EmailStatus,
    emailSource: "",
  });

  const [refreshTick, setRefreshTick] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function sync() {
      try {
        const query = new URLSearchParams({
          page: String(page),
          pageSize: "20",
          ...(search.trim() ? { search: search.trim() } : {}),
        });

        const [mainRes, optionsRes] = await Promise.all([
          fetch(
            tab === "companies"
              ? `/api/admin/companies?${query.toString()}`
              : `/api/admin/people?${query.toString()}`
          ),
          fetch("/api/admin/companies?page=1&pageSize=100"),
        ]);

        if (!active) return;

        if (mainRes.status === 401 || optionsRes.status === 401) {
          onSignedOut();
          return;
        }

        const mainJson = (await mainRes.json()) as {
          items?: AdminCompanyDto[] | AdminDirectoryPersonDto[];
          totalPages?: number;
          error?: string;
        };

        if (!mainRes.ok) {
          setError(mainJson.error ?? "Failed to load directory.");
          return;
        }

        if (tab === "companies") {
          setCompanies((mainJson.items ?? []) as AdminCompanyDto[]);
          setCompaniesTotalPages(mainJson.totalPages ?? 1);
        } else {
          setPeople((mainJson.items ?? []) as AdminDirectoryPersonDto[]);
          setPeopleTotalPages(mainJson.totalPages ?? 1);
        }

        if (optionsRes.ok) {
          const optJson = (await optionsRes.json()) as {
            items: AdminCompanyDto[];
          };
          setAllCompanies(optJson.items);
          if (optJson.items[0]) {
            setPersonForm((prev) => ({
              ...prev,
              companyId: prev.companyId || optJson.items[0]!.id,
            }));
          }
        }
      } catch {
        if (active) setError("Network error while loading directory.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void sync();

    return () => {
      active = false;
    };
  }, [onSignedOut, page, refreshTick, search, tab]);

  async function handleSignOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    onSignedOut();
  }

  function resetCompanyForm() {
    setEditingCompanyId(null);
    setCompanyForm({
      name: "",
      website: "",
      city: "",
      sector: "",
      techStack: "",
      oneLineProduct: "",
      whyChosen: "",
      sourceUrl: "",
    });
  }

  function resetPersonForm() {
    setEditingPersonId(null);
    setPersonForm({
      companyId: allCompanies[0]?.id ?? "",
      name: "",
      role: "",
      background: "",
      experience: "",
      education: "",
      sourceUrl: "",
      email: "",
      emailStatus: "imported_unverified",
      emailSource: "",
    });
  }

  async function handleSaveCompany(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setActionMessage(null);
    const url = editingCompanyId
      ? `/api/admin/companies/${editingCompanyId}`
      : "/api/admin/companies";
    const method = editingCompanyId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(companyForm),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to save company.");
      return;
    }
    setActionMessage(
      editingCompanyId ? "Company updated." : "Company created."
    );
    resetCompanyForm();
    await loadData();
  }

  async function handleDeleteCompany(id: string, name: string) {
    setError(null);
    setActionMessage(null);
    const res = await fetch(`/api/admin/companies/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? `Cannot delete ${name}.`);
      return;
    }
    setActionMessage(`Deleted company "${name}".`);
    await loadData();
  }

  async function handleSavePerson(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setActionMessage(null);
    const url = editingPersonId
      ? `/api/admin/people/${editingPersonId}`
      : "/api/admin/people";
    const method = editingPersonId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(personForm),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to save person.");
      return;
    }
    setActionMessage(editingPersonId ? "Person updated." : "Person created.");
    resetPersonForm();
    await loadData();
  }

  async function handleDeletePerson(id: string, name: string) {
    setError(null);
    setActionMessage(null);
    const res = await fetch(`/api/admin/people/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? `Cannot delete ${name}.`);
      return;
    }
    setActionMessage(`Deleted person "${name}".`);
    await loadData();
  }

  const totalPages =
    tab === "companies" ? companiesTotalPages : peopleTotalPages;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[var(--text-primary)] sm:text-4xl">
            Admin Directory
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Import CSV data and manage companies, founders, and contact emails.
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>

      <AdminCsvImporter onImported={() => void loadData()} />

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {actionMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[12px] border border-[var(--accent)]/20 bg-[var(--accent-tint)] px-4 py-3 text-sm text-[var(--accent-tint-text)]"
        >
          {actionMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Directory views">
          <Button
            type="button"
            role="tab"
            aria-selected={tab === "people"}
            variant={tab === "people" ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setTab("people");
              setPage(1);
            }}
          >
            People
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={tab === "companies"}
            variant={tab === "companies" ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setTab("companies");
              setPage(1);
            }}
          >
            Companies
          </Button>
        </div>

        <div className="w-full sm:w-72">
          <label htmlFor="admin-search" className="sr-only">
            Search directory
          </label>
          <Input
            id="admin-search"
            type="search"
            placeholder="Search name, company, city, stack..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {tab === "companies" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border border-[var(--border-hairline)]">
            <CardContent className="p-5">
              <form onSubmit={handleSaveCompany} className="space-y-3">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {editingCompanyId ? "Edit Company" : "Add Company"}
                </h3>
                <div>
                  <label
                    htmlFor="co-name"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Company Name *
                  </label>
                  <Input
                    id="co-name"
                    required
                    value={companyForm.name}
                    onChange={(e) =>
                      setCompanyForm((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="co-website"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Website
                  </label>
                  <Input
                    id="co-website"
                    value={companyForm.website}
                    onChange={(e) =>
                      setCompanyForm((p) => ({ ...p, website: e.target.value }))
                    }
                    placeholder="https://example.com"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="co-city"
                      className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      City
                    </label>
                    <Input
                      id="co-city"
                      value={companyForm.city}
                      onChange={(e) =>
                        setCompanyForm((p) => ({ ...p, city: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-sector"
                      className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      Sector
                    </label>
                    <Input
                      id="co-sector"
                      value={companyForm.sector}
                      onChange={(e) =>
                        setCompanyForm((p) => ({ ...p, sector: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="co-stack"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Tech Stack (;-separated)
                  </label>
                  <Input
                    id="co-stack"
                    value={companyForm.techStack}
                    onChange={(e) =>
                      setCompanyForm((p) => ({ ...p, techStack: e.target.value }))
                    }
                    placeholder="TypeScript; PostgreSQL; Next.js"
                  />
                </div>
                <div>
                  <label
                    htmlFor="co-product"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    One-line Product
                  </label>
                  <Input
                    id="co-product"
                    value={companyForm.oneLineProduct}
                    onChange={(e) =>
                      setCompanyForm((p) => ({
                        ...p,
                        oneLineProduct: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="co-why"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Why Chosen
                  </label>
                  <Input
                    id="co-why"
                    value={companyForm.whyChosen}
                    onChange={(e) =>
                      setCompanyForm((p) => ({ ...p, whyChosen: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="co-source"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Source URL
                  </label>
                  <Input
                    id="co-source"
                    value={companyForm.sourceUrl}
                    onChange={(e) =>
                      setCompanyForm((p) => ({ ...p, sourceUrl: e.target.value }))
                    }
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button type="submit" size="sm">
                    {editingCompanyId ? "Update" : "Add Company"}
                  </Button>
                  {editingCompanyId && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={resetCompanyForm}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3 lg:col-span-2">
            {loading ? (
              <p className="text-sm text-[var(--text-muted)]">
                Loading companies...
              </p>
            ) : companies.length === 0 ? (
              <Card className="border border-[var(--border-hairline)]">
                <CardContent className="p-6 text-sm text-[var(--text-muted)]">
                  No companies found. Import a CSV or add one using the form.
                </CardContent>
              </Card>
            ) : (
              companies.map((c) => (
                <Card
                  key={c.id}
                  className="border border-[var(--border-hairline)]"
                >
                  <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
                    <div className="space-y-1 text-sm">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Domain: {c.domain ?? NOT_ADDED} · City:{" "}
                        {c.city ?? NOT_ADDED} · Sector: {c.sector ?? NOT_ADDED}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Tech Stack: {c.techStack ?? NOT_ADDED}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Product: {c.oneLineProduct ?? NOT_ADDED} · People:{" "}
                        {c.peopleCount}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingCompanyId(c.id);
                          setCompanyForm({
                            name: c.name,
                            website: c.website ?? "",
                            city: c.city ?? "",
                            sector: c.sector ?? "",
                            techStack: c.techStack ?? "",
                            oneLineProduct: c.oneLineProduct ?? "",
                            whyChosen: c.whyChosen ?? "",
                            sourceUrl: c.sourceUrl ?? "",
                          });
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDeleteCompany(c.id, c.name)}
                      >
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border border-[var(--border-hairline)]">
            <CardContent className="p-5">
              <form onSubmit={handleSavePerson} className="space-y-3">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {editingPersonId ? "Edit Person" : "Add Person"}
                </h3>
                <div>
                  <label
                    htmlFor="pe-company"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Company *
                  </label>
                  <Select
                    id="pe-company"
                    required
                    value={personForm.companyId}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, companyId: e.target.value }))
                    }
                  >
                    {allCompanies.length === 0 ? (
                      <option value="">Add a company first</option>
                    ) : (
                      allCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
                <div>
                  <label
                    htmlFor="pe-name"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Founder Name *
                  </label>
                  <Input
                    id="pe-name"
                    required
                    value={personForm.name}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="pe-role"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Role
                  </label>
                  <Input
                    id="pe-role"
                    value={personForm.role}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, role: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="pe-bg"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Background
                  </label>
                  <Textarea
                    id="pe-bg"
                    rows={2}
                    value={personForm.background}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, background: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="pe-exp"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Experience (;-separated)
                  </label>
                  <Input
                    id="pe-exp"
                    value={personForm.experience}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, experience: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="pe-edu"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Education (;-separated)
                  </label>
                  <Input
                    id="pe-edu"
                    value={personForm.education}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, education: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="pe-email"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Email (full value, admin only)
                  </label>
                  <Input
                    id="pe-email"
                    type="email"
                    value={personForm.email}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, email: e.target.value }))
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="pe-status"
                      className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      Email Status
                    </label>
                    <Select
                      id="pe-status"
                      value={personForm.emailStatus}
                      onChange={(e) =>
                        setPersonForm((p) => ({
                          ...p,
                          emailStatus: e.target.value as EmailStatus,
                        }))
                      }
                    >
                      {emailStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label
                      htmlFor="pe-email-src"
                      className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      Email Source
                    </label>
                    <Input
                      id="pe-email-src"
                      value={personForm.emailSource}
                      onChange={(e) =>
                        setPersonForm((p) => ({
                          ...p,
                          emailSource: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="pe-source"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Source URL
                  </label>
                  <Input
                    id="pe-source"
                    value={personForm.sourceUrl}
                    onChange={(e) =>
                      setPersonForm((p) => ({ ...p, sourceUrl: e.target.value }))
                    }
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button type="submit" size="sm" disabled={!personForm.companyId}>
                    {editingPersonId ? "Update" : "Add Person"}
                  </Button>
                  {editingPersonId && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={resetPersonForm}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3 lg:col-span-2">
            {loading ? (
              <p className="text-sm text-[var(--text-muted)]">
                Loading people...
              </p>
            ) : people.length === 0 ? (
              <Card className="border border-[var(--border-hairline)]">
                <CardContent className="p-6 text-sm text-[var(--text-muted)]">
                  No people found. Import a CSV or add a person using the form.
                </CardContent>
              </Card>
            ) : (
              people.map((p) => (
                <Card
                  key={p.id}
                  className="border border-[var(--border-hairline)]"
                >
                  <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
                    <div className="space-y-1 text-sm">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {p.name}{" "}
                        <span className="font-normal text-[var(--text-muted)]">
                          — {p.role ?? NOT_ADDED} at {p.companyName}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        City: {p.companyCity ?? NOT_ADDED} · Sector:{" "}
                        {p.companySector ?? NOT_ADDED} · Tech:{" "}
                        {p.companyTechStack ?? NOT_ADDED}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Experience: {p.experience ?? NOT_ADDED} · Education:{" "}
                        {p.education ?? NOT_ADDED}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Emails:{" "}
                        {p.emails.length === 0
                          ? NOT_ADDED
                          : p.emails
                              .map(
                                (e) =>
                                  `${e.email} (${e.status}${e.mxStatus ? `, mx: ${e.mxStatus}` : ""})`
                              )
                              .join(", ")}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingPersonId(p.id);
                          setPersonForm({
                            companyId: p.companyId,
                            name: p.name,
                            role: p.role ?? "",
                            background: p.background ?? "",
                            experience: p.experience ?? "",
                            education: p.education ?? "",
                            sourceUrl: p.sourceUrl ?? "",
                            email: p.emails[0]?.email ?? "",
                            emailStatus:
                              p.emails[0]?.status ?? "imported_unverified",
                            emailSource: p.emails[0]?.source ?? "",
                          });
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDeletePerson(p.id, p.name)}
                      >
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-5 text-sm text-[var(--text-muted)]">
        <span>
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
