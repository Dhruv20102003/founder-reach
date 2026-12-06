import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { DraftAndTestSendPanel } from "@/components/outreach/DraftAndTestSendPanel";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getFounderProfileDetail } from "@/modules/matching";
import { getLatestPersonDraft } from "@/modules/outreach";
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

function emailStatusVariant(
  status: string | null
): "success" | "accent" | "warning" | "neutral" {
  const s = (status ?? "").toLowerCase();
  if (s === "verified" || s === "valid") return "success";
  if (s === "likely" || s === "mx_ok") return "accent";
  if (s === "unverified" || s === "unknown") return "warning";
  return "neutral";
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

  const initialDraft = workspaceId
    ? await getLatestPersonDraft(workspaceId, personId)
    : null;

  const experienceItems = splitDisplayList(detail.personExperience);
  const educationItems = splitDisplayList(detail.personEducation);
  const techItems = splitDisplayList(detail.companyTechStack);

  return (
    <div className="fr-container space-y-8 py-8 sm:py-12">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/people"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Back to Ranked People</span>
          </Link>

          <Badge variant={detail.score > 0 ? "solidAccent" : "neutral"}>
            Match Score: {detail.score} pts
          </Badge>
        </div>
        <Progress value={75} label="Step 3 of 4 progress" />
      </div>

      {/* Desktop: 2 columns (profile left, sticky draft panel right); stacked on phones */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Founder &amp; Startup
              </p>
              <h1 className="font-display text-3xl font-normal tracking-tight text-[var(--text-primary)] sm:text-4xl">
                {detail.personName}
              </h1>
              <p className="text-sm text-[var(--text-muted)]">
                {detail.personRole ?? NOT_ADDED} at{" "}
                <strong className="font-semibold text-[var(--text-primary)]">
                  {detail.companyName}
                </strong>
              </p>
            </CardHeader>

            <CardContent className="space-y-6 pt-6 text-sm">
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Founder Background
                </h2>
                <div>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Summary
                  </span>
                  <p className="mt-0.5 text-[var(--text-primary)]">
                    {detail.personBackground ?? NOT_ADDED}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Experience
                  </span>
                  {experienceItems.length === 0 ? (
                    <p className="mt-0.5 text-[var(--text-muted)]">{NOT_ADDED}</p>
                  ) : (
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--text-primary)]">
                      {experienceItems.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Education
                  </span>
                  {educationItems.length === 0 ? (
                    <p className="mt-0.5 text-[var(--text-muted)]">{NOT_ADDED}</p>
                  ) : (
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--text-primary)]">
                      {educationItems.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
                {detail.personSourceUrl && (
                  <div>
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Founder Source
                    </span>
                    <p className="mt-0.5 break-all">
                      <a
                        href={detail.personSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center py-1 text-[var(--accent)] underline underline-offset-4 sm:min-h-0 sm:py-0"
                      >
                        {detail.personSourceUrl}
                      </a>
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Company
                </h2>
                <dl className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        City
                      </dt>
                      <dd className="text-[var(--text-primary)]">
                        {detail.companyCity ?? NOT_ADDED}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Sector
                      </dt>
                      <dd className="text-[var(--text-primary)]">
                        {detail.companySector ?? NOT_ADDED}
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[var(--text-muted)]">
                      Product
                    </dt>
                    <dd className="text-[var(--text-primary)]">
                      {detail.companyOneLineProduct ?? NOT_ADDED}
                    </dd>
                  </div>
                  {detail.companyWhyChosen && (
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Why Chosen
                      </dt>
                      <dd className="text-[var(--text-primary)]">
                        {detail.companyWhyChosen}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs font-medium text-[var(--text-muted)]">
                      Tech Stack
                    </dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {techItems.length === 0 ? (
                        <span className="text-[var(--text-muted)]">
                          {NOT_ADDED}
                        </span>
                      ) : (
                        techItems.map((tech) => (
                          <Badge key={tech} variant="neutral">
                            {tech}
                          </Badge>
                        ))
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[var(--text-muted)]">
                      Website
                    </dt>
                    <dd className="break-all">
                      {detail.companyWebsite ? (
                        <a
                          href={detail.companyWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center py-1 text-[var(--accent)] underline underline-offset-4 sm:min-h-0 sm:py-0"
                        >
                          {detail.companyWebsite}
                        </a>
                      ) : (
                        <span className="text-[var(--text-muted)]">
                          {NOT_ADDED}
                        </span>
                      )}
                    </dd>
                  </div>
                  {detail.companySourceUrl && (
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Company Source
                      </dt>
                      <dd className="break-all">
                        <a
                          href={detail.companySourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center py-1 text-[var(--accent)] underline underline-offset-4 sm:min-h-0 sm:py-0"
                        >
                          {detail.companySourceUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-6">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Shared Points ({detail.score} pts)
              </h2>
              {detail.reasons.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  No direct overlap found with your confirmed facts yet. You can
                  still send a concise, honest outreach note focused on their
                  product.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {detail.reasons.map((r) => (
                    <li
                      key={r.signalId}
                      className="rounded-[12px] bg-[var(--bg-section)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {r.label}
                        </span>
                        <Badge variant="accent">+{r.points} pts</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {r.reason}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-6">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Contact &amp; Email Status
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Emails are masked on public pages for privacy.
                </p>
              </div>
              {detail.emails.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">{NOT_ADDED}</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {detail.emails.map((email, idx) => (
                    <li
                      key={`${email.maskedEmail}-${idx}`}
                      className="rounded-[12px] bg-[var(--bg-section)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[var(--text-primary)]">
                          {email.maskedEmail}
                        </span>
                        <Badge variant={emailStatusVariant(email.status)}>
                          Status: {email.status}
                        </Badge>
                      </div>
                      {(email.mxStatus || email.source) && (
                        <div className="mt-1.5 text-xs text-[var(--text-muted)]">
                          {email.mxStatus ? `MX: ${email.mxStatus}` : ""}
                          {email.mxStatus && email.source ? " · " : ""}
                          {email.source ? `Source: ${email.source}` : ""}
                        </div>
                      )}
                      {email.evidenceUrl && (
                        <a
                          href={email.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex min-h-11 items-center py-1 text-xs text-[var(--accent)] underline underline-offset-4 sm:min-h-0 sm:py-0"
                        >
                          Evidence link
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:sticky lg:top-24 lg:col-span-7">
          <DraftAndTestSendPanel
            personId={detail.personId}
            founderName={detail.personName}
            companyName={detail.companyName}
            initialDraft={initialDraft}
            lowOverlap={detail.reasons.length === 0}
          />
        </div>
      </div>
    </div>
  );
}
