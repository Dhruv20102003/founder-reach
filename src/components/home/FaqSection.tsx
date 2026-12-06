"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-does-it-do",
    question: "What does Founder Reach do?",
    answer:
      "It ranks Indian startup founders by what you have in common with them, such as skills, sector, city, education and past companies. For each one it drafts a short email that you review and edit.",
  },
  {
    id: "who-is-it-for",
    question: "Who is it for?",
    answer:
      "Students and early-career engineers who want to write directly to founders about internships and first jobs. It is a demonstration project, not a finished commercial product.",
  },
  {
    id: "does-it-send-to-founders",
    question: "Does it send emails to founders?",
    answer:
      "No. In this version the only email it can send is a clearly labelled test message to the address of the site's owner. Nothing is sent to a founder, and a test send never counts as \"contacted\".",
  },
  {
    id: "can-emails-say-untrue-things",
    question: "Can the emails say things that are not true?",
    answer:
      "The email body is assembled from facts you have confirmed and from stored company and founder details. The AI writes only the subject line and a one-sentence closing question. You can see which facts were used, and you should read every draft before using it anywhere. A tool cannot guarantee that a sentence is perfect, so the final check is yours.",
  },
  {
    id: "what-happens-to-cv",
    question: "What happens to my CV?",
    answer:
      "The PDF is read for text and both the file and extracted full text are discarded immediately; neither is stored. When an AI provider is configured, the extracted text is sent to it to pull out facts such as education, companies, skills, projects and interests (otherwise local keyword extraction runs). You confirm or edit each fact, and the \"Delete my data\" button removes your workspace profile, facts, drafts and tracker records.",
  },
  {
    id: "where-founder-details-come-from",
    question: "Where do the founder details come from?",
    answer:
      "The directory is built by hand from public sources and a contact-data export. Every stored email shows a status such as imported_unverified, published, guessed, domain_ok or verified, so you can see how much to trust it (or \"Not added\" when no email is stored). An address marked \"domain_ok\" only means the domain accepts mail, not that the mailbox exists.",
  },
  {
    id: "how-ranking-is-decided",
    question: "How is the ranking decided?",
    answer:
      "Each person gets points for shared skills, sector, city, education, past companies and interests. Every point comes with a visible reason, and a reason appears only when both your profile and the founder's record contain matching data.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="questions"
      aria-labelledby="questions-heading"
      className="bg-[var(--bg-page)] pt-12 pb-14 sm:pt-20 sm:pb-20"
    >
      <div className="fr-container">
        <Reveal>
          <div className="fr-faq-card p-6 sm:p-10 lg:p-14">
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <h2
                  id="questions-heading"
                  className="font-display text-[clamp(2.5rem,5vw,3.5rem)] text-[var(--text-primary)]"
                >
                  Questions
                </h2>
              </div>

              <div className="lg:col-span-8">
                <div className="divide-y divide-[var(--border-hairline)]">
                  {FAQ_ITEMS.map((item, index) => {
                    const isOpen = openIndex === index;
                    const buttonId = `faq-trigger-${item.id}`;
                    const panelId = `faq-panel-${item.id}`;

                    return (
                      <div key={item.id}>
                        <h3>
                          <button
                            id={buttonId}
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() =>
                              setOpenIndex((prev) =>
                                prev === index ? null : index
                              )
                            }
                            className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-base font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:py-5 sm:text-lg"
                          >
                            <span>{item.question}</span>
                            <span
                              aria-hidden="true"
                              className={cn(
                                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white text-[var(--text-primary)] transition-colors duration-200",
                                isOpen &&
                                  "border-[var(--accent)]/30 bg-[var(--accent-tint)] text-[var(--accent)]"
                              )}
                            >
                              <Plus
                                className={cn(
                                  "h-4 w-4 transition-transform duration-300 ease-out motion-reduce:transition-none",
                                  isOpen && "rotate-45"
                                )}
                              />
                            </span>
                          </button>
                        </h3>

                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={buttonId}
                          data-open={isOpen ? "true" : "false"}
                          className="fr-accordion-panel"
                        >
                          <div className="fr-accordion-inner">
                            <p className="max-w-[60ch] pb-5 pr-10 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                              {item.answer}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
