"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import type { DraftDto, TestSendResultDto } from "@/modules/outreach";
import { cn } from "@/lib/utils";

interface DraftAndTestSendPanelProps {
  personId: string;
  founderName: string;
  companyName: string;
  initialDraft: DraftDto | null;
  lowOverlap: boolean;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

const PLACEHOLDER_CHECK_RE =
  /\[(?!TEST\])(?:your\s+name|my\s+name|full\s+name|sender\s+name|name|founder\s+name|company(?:\s+name)?|role|date|insert[^\]]*|placeholder[^\]]*)\]|\{\{[^}]{1,60}\}\}|<(?:your\s+name|my\s+name|full\s+name|name)>/i;

export function DraftAndTestSendPanel({
  personId,
  founderName,
  companyName,
  initialDraft,
  lowOverlap,
}: DraftAndTestSendPanelProps) {
  const [draft, setDraft] = useState<DraftDto | null>(initialDraft);
  const [subject, setSubject] = useState(initialDraft?.subject ?? "");
  const [body, setBody] = useState(initialDraft?.body ?? "");
  const [factsOpen, setFactsOpen] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testSendResult, setTestSendResult] =
    useState<TestSendResultDto | null>(null);

  const wordCount = countWords(body);
  const isWordCountInRange = wordCount >= 60 && wordCount <= 100;
  const hasPlaceholder =
    PLACEHOLDER_CHECK_RE.test(subject) || PLACEHOLDER_CHECK_RE.test(body);
  const userFacts = (draft?.factsUsed ?? []).filter((f) => f.side === "user");
  const recipientFacts = (draft?.factsUsed ?? []).filter(
    (f) => f.side === "recipient"
  );

  async function handleGenerate() {
    setBusyAction("generate");
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/outreach/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId }),
      });
      const json = (await res.json()) as { draft?: DraftDto; error?: string };
      if (!res.ok || !json.draft) {
        setError(json.error ?? "Failed to generate draft.");
        return;
      }
      setDraft(json.draft);
      setSubject(json.draft.subject);
      setBody(json.draft.body);
      setStatusMessage(
        json.draft.notice ??
          `Draft generated (${json.draft.generator}). Please review how this email was written below.`
      );
    } catch {
      setError("Network error while generating draft.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setBusyAction("save");
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/outreach/draft", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId,
          draftId: draft.id,
          subject,
          body,
        }),
      });
      const json = (await res.json()) as { draft?: DraftDto; error?: string };
      if (!res.ok || !json.draft) {
        setError(json.error ?? "Failed to save edits.");
        return;
      }
      setDraft(json.draft);
      setSubject(json.draft.subject);
      setBody(json.draft.body);
      setStatusMessage("Draft edits saved.");
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTestSend() {
    setBusyAction("test-send");
    setError(null);
    setStatusMessage(null);
    setTestSendResult(null);
    try {
      const res = await fetch("/api/outreach/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId,
          ...(draft ? { draftId: draft.id } : {}),
          subject,
          body,
        }),
      });
      const json = (await res.json()) as {
        result?: TestSendResultDto;
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to send test email.");
        return;
      }
      setTestSendResult(json.result);
      setStatusMessage(
        `Test copy sent to your allow-listed test inbox (stage: ${json.result.currentStage}). The founder was NOT contacted.`
      );
    } catch {
      setError("Network error while sending test email.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <Card>
      <CardHeader className="border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              Step 3 of 4
            </p>
            <CardTitle className="font-display text-3xl font-normal">
              Draft &amp; Test Send
            </CardTitle>
            <p className="text-xs text-[var(--text-muted)]">
              Grounded in your confirmed facts and {companyName} / {founderName}
              &apos;s stored profile. Target length: 60–100 words with one clear
              ask.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={busyAction !== null}
            withArrow
          >
            {busyAction === "generate"
              ? "Generating..."
              : draft
                ? "Regenerate Draft"
                : "Generate Draft"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-6">
        {lowOverlap && (
          <div className="rounded-[12px] border border-[var(--accent)]/15 bg-[var(--accent-tint)]/55 p-3.5 text-xs leading-relaxed text-[var(--text-primary)]">
            <strong>Low overlap note:</strong> You and {founderName} do not
            have direct matching overlap in your confirmed facts, so the draft
            uses an honest, simpler outreach angle focused on {companyName}.
          </div>
        )}

        {draft?.tooFewFacts && (
          <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--warning-tint)] p-3.5 text-xs leading-relaxed text-[var(--warning-text)]">
            <strong>Short draft notice:</strong> Fewer than 60 words because
            only a small set of confirmed facts is available. Add more confirmed
            facts in Step 1 if you want additional detail (no filler claims are
            added).
          </div>
        )}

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

        {!draft && !subject && !body ? (
          <div className="rounded-[12px] border border-dashed border-[var(--border-hairline)] p-8 text-center text-sm text-[var(--text-muted)]">
            Click <strong>Generate Draft</strong> to create a 60–100 word cold
            email grounded in confirmed facts.
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label
                htmlFor="draft-subject"
                className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
              >
                Subject (single line, no newlines)
              </label>
              <Input
                id="draft-subject"
                value={subject}
                onChange={(e) =>
                  setSubject(e.target.value.replace(/[\r\n]+/g, " "))
                }
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="draft-body"
                  className="text-xs font-medium text-[var(--text-muted)]"
                >
                  Email Body
                </label>
                <Badge variant={isWordCountInRange ? "success" : "warning"}>
                  {wordCount} words (target: 60–100)
                </Badge>
              </div>
              <Textarea
                id="draft-body"
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-section)] p-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
              <strong className="text-[var(--text-primary)]">
                Test send lock:
              </strong>{" "}
              Clicking <em>Send Test Email</em> sends a <code>[TEST]</code> copy
              strictly to the server-configured allow-listed inbox (
              <code>TEST_RECIPIENT_EMAIL</code>) with no CC/BCC. It never emails{" "}
              {founderName} and never marks them as contacted.
            </div>

            {hasPlaceholder && (
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs text-[var(--danger)]"
              >
                Replace placeholders like <code>[Your Name]</code> before saving
                or sending a test email.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {draft && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleSave()}
                  disabled={busyAction !== null || hasPlaceholder}
                >
                  {busyAction === "save" ? "Saving..." : "Save Edits"}
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                onClick={() => void handleTestSend()}
                disabled={
                  busyAction !== null ||
                  hasPlaceholder ||
                  !subject.trim() ||
                  !body.trim()
                }
                withArrow
              >
                {busyAction === "test-send"
                  ? "Sending test..."
                  : "Send Test Email"}
              </Button>
              {testSendResult && (
                <Link
                  href="/tracker"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
                >
                  <span>Open Step 4: Tracker</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              )}
            </div>

            {/* Collapsible "How this email was written" panel */}
            <aside className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-section)]">
              <button
                type="button"
                aria-expanded={factsOpen}
                aria-controls="how-email-written-panel"
                onClick={() => setFactsOpen((open) => !open)}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    How this email was written
                  </span>
                  {draft && (
                    <Badge variant="neutral">Generator: {draft.generator}</Badge>
                  )}
                  {draft?.edited && <Badge variant="accent">Edited</Badge>}
                </div>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 motion-reduce:transition-none",
                    factsOpen && "rotate-180"
                  )}
                />
              </button>

              {factsOpen && (
                <div
                  id="how-email-written-panel"
                  className="space-y-4 border-t border-[var(--border-hairline)] p-4 text-xs"
                >
                  <p className="text-[var(--text-muted)]">
                    Verify every claim in the draft against the cited facts
                    below.
                  </p>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Your Confirmed Facts ({userFacts.length})
                      </h3>
                      {userFacts.length === 0 ? (
                        <p className="mt-1.5 text-[var(--text-muted)]">
                          None cited.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {userFacts.map((fact) => (
                            <li
                              key={fact.id}
                              className="rounded-[12px] border border-[var(--border-hairline)] bg-white p-2.5"
                            >
                              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                                {fact.id}
                              </div>
                              <div className="font-medium text-[var(--text-primary)]">
                                {fact.label}
                              </div>
                              <div className="text-[var(--text-muted)]">
                                {fact.value}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h3 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Stored Recipient Facts ({recipientFacts.length})
                      </h3>
                      {recipientFacts.length === 0 ? (
                        <p className="mt-1.5 text-[var(--text-muted)]">
                          None cited.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {recipientFacts.map((fact) => (
                            <li
                              key={fact.id}
                              className="rounded-[12px] border border-[var(--border-hairline)] bg-white p-2.5"
                            >
                              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                                {fact.id}
                              </div>
                              <div className="font-medium text-[var(--text-primary)]">
                                {fact.label}
                              </div>
                              <div className="text-[var(--text-muted)]">
                                {fact.value}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
