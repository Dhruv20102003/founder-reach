"use client";

import Link from "next/link";
import { useState } from "react";
import type { DraftDto, TestSendResultDto } from "@/modules/outreach";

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
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testSendResult, setTestSendResult] =
    useState<TestSendResultDto | null>(null);

  const wordCount = countWords(body);
  const isWordCountInRange = wordCount >= 80 && wordCount <= 130;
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
          `Draft generated (${json.draft.generator}). Please review the facts used on the right.`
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
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Step 3 of 4
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            Draft, Fact Review & Test Send
          </h2>
          <p className="text-xs text-slate-600">
            Grounded in your confirmed facts and {companyName} / {founderName}
            &apos;s stored profile. Target length: 80–130 words with one clear
            ask.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={busyAction !== null}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busyAction === "generate"
            ? "Generating..."
            : draft
              ? "Regenerate Draft"
              : "Generate Draft"}
        </button>
      </div>

      {lowOverlap && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Low overlap note:</strong> You and {founderName} do not have
          direct matching overlap in your confirmed facts, so the draft uses an
          honest, simpler outreach angle focused on {companyName}.
        </div>
      )}

      {draft?.tooFewFacts && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Short draft notice:</strong> Fewer than 80 words because only
          a small set of confirmed facts is available. Add more confirmed facts
          in Step 1 if you want additional detail (no filler claims are added).
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}

      {!draft && !subject && !body ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
          Click <strong>Generate Draft</strong> to create an 80–130 word cold
          email grounded in confirmed facts.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div>
              <label
                htmlFor="draft-subject"
                className="block text-xs font-medium text-slate-700"
              >
                Subject (single line, no newlines)
              </label>
              <input
                id="draft-subject"
                value={subject}
                onChange={(e) =>
                  setSubject(e.target.value.replace(/[\r\n]+/g, " "))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="draft-body"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Body
                </label>
                <span
                  className={`text-xs font-medium ${
                    isWordCountInRange ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {wordCount} words (target: 80–130)
                </span>
              </div>
              <textarea
                id="draft-body"
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm leading-relaxed"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <strong>Test send lock:</strong> Clicking{" "}
              <em>Send Test Email</em> sends a <code>[TEST]</code> copy strictly
              to the server-configured allow-listed inbox (
              <code>TEST_RECIPIENT_EMAIL</code>) with no CC/BCC. It never emails{" "}
              {founderName} and never marks them as contacted.
            </div>

            {hasPlaceholder && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                Replace placeholders like <code>[Your Name]</code> before saving
                or sending a test email.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {draft && (
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={busyAction !== null || hasPlaceholder}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busyAction === "save" ? "Saving..." : "Save Edits"}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleTestSend()}
                disabled={
                  busyAction !== null ||
                  hasPlaceholder ||
                  !subject.trim() ||
                  !body.trim()
                }
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {busyAction === "test-send"
                  ? "Sending test..."
                  : "Send Test Email"}
              </button>
              {testSendResult && (
                <Link
                  href="/tracker"
                  className="text-sm font-medium text-slate-900 underline"
                >
                  Open Step 4: Tracker →
                </Link>
              )}
            </div>
          </div>

          <aside className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <h3 className="font-semibold text-slate-900">
                Facts Used for Review
              </h3>
              <p className="mt-0.5 text-slate-600">
                Verify every claim in the email against these cited IDs.
              </p>
              {draft && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                    Generator: {draft.generator}
                  </span>
                  {draft.edited && (
                    <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                      Edited
                    </span>
                  )}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold uppercase tracking-wide text-slate-600">
                Your Confirmed Facts ({userFacts.length})
              </h4>
              {userFacts.length === 0 ? (
                <p className="mt-1 text-slate-500">None cited.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {userFacts.map((fact) => (
                    <li
                      key={fact.id}
                      className="rounded bg-white p-2 ring-1 ring-slate-200"
                    >
                      <div className="font-mono text-[10px] text-slate-400">
                        {fact.id}
                      </div>
                      <div className="font-medium text-slate-800">
                        {fact.label}
                      </div>
                      <div className="text-slate-600">{fact.value}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="font-semibold uppercase tracking-wide text-slate-600">
                Stored Recipient Facts ({recipientFacts.length})
              </h4>
              {recipientFacts.length === 0 ? (
                <p className="mt-1 text-slate-500">None cited.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {recipientFacts.map((fact) => (
                    <li
                      key={fact.id}
                      className="rounded bg-white p-2 ring-1 ring-slate-200"
                    >
                      <div className="font-mono text-[10px] text-slate-400">
                        {fact.id}
                      </div>
                      <div className="font-medium text-slate-800">
                        {fact.label}
                      </div>
                      <div className="text-slate-600">{fact.value}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
