import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getFounderProfileDetail } from "@/modules/matching";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";

export const dynamic = "force-dynamic";

const NOT_ADDED = "Not added";
const uuidSchema = z.string().uuid();

function splitDisplayList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default async function FounderProfilePage({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  const { personId } = await params;
  if (!uuidSchema.safeParse(personId).success) {
    notFound();
  }

  const workspaceId = await findExistingWorkspaceId();
  let detail;
  try {
    detail = await getFounderProfileDetail(workspaceId, personId);
  } catch {
    notFound();
  }

  const experienceItems = splitDisplayList(detail.personExperience);
  const educationItems = splitDisplayList(detail.personEducation);
  const techItems = splitDisplayList(detail.companyTechStack);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/people"
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          ← Back to Ranked People
        </Link>
        <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
          Match Score: {detail.score} pts
        </span>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          {detail.personName}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {detail.personRole ?? NOT_ADDED} at{" "}
          <strong className="font-semibold text-slate-800">
            {detail.companyName}
          </strong>
        </p>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Founder Background</h2>
            <div>
              <span className="text-xs font-medium uppercase text-slate-500">
                Summary
              </span>
              <p className="mt-0.5 text-slate-700">
                {detail.personBackground ?? NOT_ADDED}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium uppercase text-slate-500">
                Experience
              </span>
              {experienceItems.length === 0 ? (
                <p className="mt-0.5 text-slate-500">{NOT_ADDED}</p>
              ) : (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                  {experienceItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <span className="text-xs font-medium uppercase text-slate-500">
                Education
              </span>
              {educationItems.length === 0 ? (
                <p className="mt-0.5 text-slate-500">{NOT_ADDED}</p>
              ) : (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                  {educationItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <span className="text-xs font-medium uppercase text-slate-500">
                Founder Source
              </span>
              {detail.personSourceUrl ? (
                <p className="mt-0.5">
                  <a
                    href={detail.personSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-900 underline"
                  >
                    {detail.personSourceUrl}
                  </a>
                </p>
              ) : (
                <p className="mt-0.5 text-slate-500">{NOT_ADDED}</p>
              )}
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Company</h2>
            <dl className="space-y-2">
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Website
                </dt>
                <dd className="text-slate-700">
                  {detail.companyWebsite ? (
                    <a
                      href={detail.companyWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-900 underline"
                    >
                      {detail.companyWebsite}
                    </a>
                  ) : (
                    NOT_ADDED
                  )}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    City
                  </dt>
                  <dd className="text-slate-700">
                    {detail.companyCity ?? NOT_ADDED}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Sector
                  </dt>
                  <dd className="text-slate-700">
                    {detail.companySector ?? NOT_ADDED}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Tech Stack
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {techItems.length === 0 ? (
                    <span className="text-slate-500">{NOT_ADDED}</span>
                  ) : (
                    techItems.map((tech) => (
                      <span
                        key={tech}
                        className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {tech}
                      </span>
                    ))
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Product
                </dt>
                <dd className="text-slate-700">
                  {detail.companyOneLineProduct ?? NOT_ADDED}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Why Chosen
                </dt>
                <dd className="text-slate-700">
                  {detail.companyWhyChosen ?? NOT_ADDED}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Company Source
                </dt>
                <dd className="text-slate-700">
                  {detail.companySourceUrl ? (
                    <a
                      href={detail.companySourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-900 underline"
                    >
                      {detail.companySourceUrl}
                    </a>
                  ) : (
                    NOT_ADDED
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Shared Points ({detail.score} pts)
          </h2>
          {detail.reasons.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">
              No direct overlap found with your confirmed facts yet. You can
              still send a concise, honest outreach note focused on their
              product.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {detail.reasons.map((r) => (
                <li
                  key={r.signalId}
                  className="rounded-md border border-slate-100 bg-slate-50 p-2.5"
                >
                  <div className="font-medium text-slate-900">
                    +{r.points} pts — {r.label}
                  </div>
                  <div className="text-xs text-slate-600">{r.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Contact & Email Status
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Emails are masked on public pages for privacy.
          </p>
          {detail.emails.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">{NOT_ADDED}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {detail.emails.map((email, idx) => (
                <li
                  key={`${email.maskedEmail}-${idx}`}
                  className="rounded-md border border-slate-100 bg-slate-50 p-2.5"
                >
                  <div className="font-mono text-xs text-slate-900">
                    {email.maskedEmail}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Status: <strong>{email.status}</strong>
                    {email.mxStatus ? ` • MX: ${email.mxStatus}` : ""}
                    {email.source ? ` • Source: ${email.source}` : ""}
                  </div>
                  {email.evidenceUrl && (
                    <a
                      href={email.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-xs text-slate-700 underline"
                    >
                      Evidence link
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Step 3 of 4
        </p>
        <h2 className="mt-1 text-lg font-semibold text-slate-900">
          Draft & Test Send
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Personalised 80–130 word email drafting, fact attribution panel, and
          allow-listed test send will be added in Phase 5.
        </p>
      </section>
    </div>
  );
}
