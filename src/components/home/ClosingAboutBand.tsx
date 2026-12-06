import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ClosingAboutBandProps {
  ctaHref?: string;
}

const ABOUT_COLUMNS = [
  {
    title: "What it is",
    body: "Founder Reach helps students and early-career engineers draft honest outreach to Indian startup founders. It ranks people by verifiable background overlap and builds drafts strictly from confirmed facts. It is a demonstration project, not a commercial tool.",
  },
  {
    title: "How it works",
    items: [
      "1. Add your background by uploading a CV PDF or confirming facts directly.",
      "2. Find the right founders ranked by transparent point overlap.",
      "3. Review your email draft, inspect every cited fact, and test-send to yourself.",
      "4. Track outreach stages, notes, and follow-up dates separately from test sends.",
    ],
  },
  {
    title: "What to know",
    items: [
      "Test emails only: test sends go strictly to the site owner's inbox.",
      "Directory emails remain unverified unless explicitly labelled verified.",
      "The directory is small and hand-built from public startup data.",
      "The AI writes only the subject line and a one-sentence closing question.",
    ],
  },
];

export function ClosingAboutBand({
  ctaHref = "/#background-form",
}: ClosingAboutBandProps) {
  const repoUrl = process.env.NEXT_PUBLIC_REPO_URL?.trim() || "";
  const methodologyUrl = process.env.NEXT_PUBLIC_METHODOLOGY_URL?.trim() || "";

  return (
    <footer aria-labelledby="closing-band-heading">
      <div aria-hidden="true" className="fr-closing-fade" />

      <div className="fr-closing-content pt-10 pb-14 sm:pt-14 sm:pb-16">
        <div className="fr-container">
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <h2
                id="closing-band-heading"
                className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] text-white"
              >
                Upload your CV and see who to write to.
              </h2>

              <div className="mt-8 flex justify-center">
                <a
                  href={ctaHref}
                  className={cn(
                    buttonVariants({ variant: "primary", size: "lg" }),
                    "focus-visible:ring-offset-[var(--band-navy)]"
                  )}
                >
                  <span>Get started</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                  />
                </a>
              </div>
            </div>
          </Reveal>

          <div className="mt-20 grid gap-8 md:mt-24 md:grid-cols-3 md:gap-10">
            {ABOUT_COLUMNS.map((column, index) => (
              <Reveal key={column.title} delayMs={index * 75}>
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                    {column.title}
                  </h3>
                  {"body" in column && column.body ? (
                    <p className="text-sm leading-relaxed text-[var(--on-navy-muted)]">
                      {column.body}
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm leading-relaxed text-[var(--on-navy-muted)]">
                      {column.items?.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>
            ))}
          </div>

          <p className="mt-14 text-xs leading-relaxed text-[var(--on-navy-muted)]">
            <strong className="font-medium text-white">Built with:</strong>{" "}
            Next.js, TypeScript, PostgreSQL, Drizzle ORM, Tailwind CSS,
            Nodemailer, unpdf, and an open-weight language model through an
            OpenAI-compatible API.
          </p>

          <div className="mt-10 border-t border-[var(--on-navy-border)] pt-7">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--on-navy-muted)]">
              <span>Founder Reach · demonstration project</span>

              <nav
                aria-label="About and project links"
                className="flex flex-wrap items-center gap-6"
              >
                <Link
                  href="/about"
                  className="inline-flex min-h-11 items-center text-[var(--on-navy-body)] underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--band-navy)] sm:min-h-0"
                >
                  About
                </Link>

                {repoUrl && (
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-[var(--on-navy-body)] underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--band-navy)] sm:min-h-0"
                  >
                    GitHub
                  </a>
                )}

                {methodologyUrl && (
                  <a
                    href={methodologyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-[var(--on-navy-body)] underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--band-navy)] sm:min-h-0"
                  >
                    Methodology
                  </a>
                )}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
