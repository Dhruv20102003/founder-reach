"use client";

import { useCallback, useEffect, useState } from "react";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Directory</h1>
          <p className="text-sm text-slate-600">
            Import CSV data and manage companies, founders, and contact emails.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Sign Out
        </button>
      </div>

      <AdminCsvImporter onImported={() => void loadData()} />

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Directory views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "people"}
            onClick={() => {
              setTab("people");
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "people"
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            People
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "companies"}
            onClick={() => {
              setTab("companies");
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "companies"
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Companies
          </button>
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="admin-search" className="sr-only">
            Search directory
          </label>
          <input
            id="admin-search"
            type="search"
            placeholder="Search name, company, city, stack..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {tab === "companies" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveCompany}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="font-semibold text-slate-900">
              {editingCompanyId ? "Edit Company" : "Add Company"}
            </h3>
            <div>
              <label
                htmlFor="co-name"
                className="block text-xs font-medium text-slate-700"
              >
                Company Name *
              </label>
              <input
                id="co-name"
                required
                value={companyForm.name}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, name: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="co-website"
                className="block text-xs font-medium text-slate-700"
              >
                Website
              </label>
              <input
                id="co-website"
                value={companyForm.website}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, website: e.target.value }))
                }
                placeholder="https://example.com"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="co-city"
                  className="block text-xs font-medium text-slate-700"
                >
                  City
                </label>
                <input
                  id="co-city"
                  value={companyForm.city}
                  onChange={(e) =>
                    setCompanyForm((p) => ({ ...p, city: e.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="co-sector"
                  className="block text-xs font-medium text-slate-700"
                >
                  Sector
                </label>
                <input
                  id="co-sector"
                  value={companyForm.sector}
                  onChange={(e) =>
                    setCompanyForm((p) => ({ ...p, sector: e.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="co-stack"
                className="block text-xs font-medium text-slate-700"
              >
                Tech Stack (;-separated)
              </label>
              <input
                id="co-stack"
                value={companyForm.techStack}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, techStack: e.target.value }))
                }
                placeholder="TypeScript; PostgreSQL; Next.js"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="co-product"
                className="block text-xs font-medium text-slate-700"
              >
                One-line Product
              </label>
              <input
                id="co-product"
                value={companyForm.oneLineProduct}
                onChange={(e) =>
                  setCompanyForm((p) => ({
                    ...p,
                    oneLineProduct: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="co-why"
                className="block text-xs font-medium text-slate-700"
              >
                Why Chosen
              </label>
              <input
                id="co-why"
                value={companyForm.whyChosen}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, whyChosen: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="co-source"
                className="block text-xs font-medium text-slate-700"
              >
                Source URL
              </label>
              <input
                id="co-source"
                value={companyForm.sourceUrl}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, sourceUrl: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
              >
                {editingCompanyId ? "Update" : "Add Company"}
              </button>
              {editingCompanyId && (
                <button
                  type="button"
                  onClick={resetCompanyForm}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {loading ? (
              <p className="text-sm text-slate-500">Loading companies...</p>
            ) : companies.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                No companies found. Import a CSV or add one using the form.
              </div>
            ) : (
              companies.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="space-y-1 text-sm">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-600">
                      Domain: {c.domain ?? NOT_ADDED} • City:{" "}
                      {c.city ?? NOT_ADDED} • Sector: {c.sector ?? NOT_ADDED}
                    </div>
                    <div className="text-xs text-slate-600">
                      Tech Stack: {c.techStack ?? NOT_ADDED}
                    </div>
                    <div className="text-xs text-slate-500">
                      Product: {c.oneLineProduct ?? NOT_ADDED} • People:{" "}
                      {c.peopleCount}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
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
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCompany(c.id, c.name)}
                      className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSavePerson}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="font-semibold text-slate-900">
              {editingPersonId ? "Edit Person" : "Add Person"}
            </h3>
            <div>
              <label
                htmlFor="pe-company"
                className="block text-xs font-medium text-slate-700"
              >
                Company *
              </label>
              <select
                id="pe-company"
                required
                value={personForm.companyId}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, companyId: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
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
              </select>
            </div>
            <div>
              <label
                htmlFor="pe-name"
                className="block text-xs font-medium text-slate-700"
              >
                Founder Name *
              </label>
              <input
                id="pe-name"
                required
                value={personForm.name}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, name: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pe-role"
                className="block text-xs font-medium text-slate-700"
              >
                Role
              </label>
              <input
                id="pe-role"
                value={personForm.role}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, role: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pe-bg"
                className="block text-xs font-medium text-slate-700"
              >
                Background
              </label>
              <textarea
                id="pe-bg"
                rows={2}
                value={personForm.background}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, background: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pe-exp"
                className="block text-xs font-medium text-slate-700"
              >
                Experience (;-separated)
              </label>
              <input
                id="pe-exp"
                value={personForm.experience}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, experience: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pe-edu"
                className="block text-xs font-medium text-slate-700"
              >
                Education (;-separated)
              </label>
              <input
                id="pe-edu"
                value={personForm.education}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, education: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pe-email"
                className="block text-xs font-medium text-slate-700"
              >
                Email (full value, admin only)
              </label>
              <input
                id="pe-email"
                type="email"
                value={personForm.email}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, email: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="pe-status"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Status
                </label>
                <select
                  id="pe-status"
                  value={personForm.emailStatus}
                  onChange={(e) =>
                    setPersonForm((p) => ({
                      ...p,
                      emailStatus: e.target.value as EmailStatus,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                >
                  {emailStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="pe-email-src"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Source
                </label>
                <input
                  id="pe-email-src"
                  value={personForm.emailSource}
                  onChange={(e) =>
                    setPersonForm((p) => ({
                      ...p,
                      emailSource: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="pe-source"
                className="block text-xs font-medium text-slate-700"
              >
                Source URL
              </label>
              <input
                id="pe-source"
                value={personForm.sourceUrl}
                onChange={(e) =>
                  setPersonForm((p) => ({ ...p, sourceUrl: e.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!personForm.companyId}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {editingPersonId ? "Update" : "Add Person"}
              </button>
              {editingPersonId && (
                <button
                  type="button"
                  onClick={resetPersonForm}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {loading ? (
              <p className="text-sm text-slate-500">Loading people...</p>
            ) : people.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                No people found. Import a CSV or add a person using the form.
              </div>
            ) : (
              people.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="space-y-1 text-sm">
                    <div className="font-semibold text-slate-900">
                      {p.name}{" "}
                      <span className="font-normal text-slate-600">
                        — {p.role ?? NOT_ADDED} at {p.companyName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      City: {p.companyCity ?? NOT_ADDED} • Sector:{" "}
                      {p.companySector ?? NOT_ADDED} • Tech:{" "}
                      {p.companyTechStack ?? NOT_ADDED}
                    </div>
                    <div className="text-xs text-slate-600">
                      Experience: {p.experience ?? NOT_ADDED} • Education:{" "}
                      {p.education ?? NOT_ADDED}
                    </div>
                    <div className="text-xs text-slate-600">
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
                    <button
                      type="button"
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
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePerson(p.id, p.name)}
                      className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
        <span>
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-300 px-3 py-1 text-xs font-medium disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border border-slate-300 px-3 py-1 text-xs font-medium disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
